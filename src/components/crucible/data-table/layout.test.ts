import { describe, expect, it } from "vitest"

import { accountPreferencesSchema } from "@/data/crucible/preferences"

import type { DataTableColumnLayout } from "./columns"
import { moveColumn, resolveLayout, savedLayout, resizeColumns } from "./layout"

const name: DataTableColumnLayout = {
  id: "name",
  header: "Name",
  kind: "name",
  primary: true,
}
const type: DataTableColumnLayout = {
  id: "type",
  header: "Type",
  kind: "text",
  priority: 4,
}
const project: DataTableColumnLayout = {
  id: "project",
  header: "Project",
  kind: "text",
  width: 16,
  priority: 1,
}
const size: DataTableColumnLayout = {
  id: "size",
  header: "Size",
  kind: "numeric",
  priority: 5,
  defaultHidden: true,
}
const open: DataTableColumnLayout = {
  id: "open",
  header: "Open",
  kind: "action",
  priority: 0,
}
const def = [name, type, project, size, open]

describe("resolveLayout", () => {
  it("uses definition order and defaults without a saved entry", () => {
    const resolved = resolveLayout(def, undefined)
    expect(resolved.map((c) => c.id)).toEqual([
      "name",
      "type",
      "project",
      "size",
      "open",
    ])
    expect(resolved.map((c) => c.hidden)).toEqual([
      false,
      false,
      false,
      true,
      false,
    ])
    expect(resolved.map((c) => c.width)).toEqual([undefined, 9, 16, 6, 3])
  })

  it("applies saved order, drops unknown and duplicate ids, keeps actions last", () => {
    const resolved = resolveLayout(def, {
      columns: [
        { id: "open" },
        { id: "project", width: 20 },
        { id: "name" },
        { id: "size", hidden: false },
        { id: "ghost" },
        { id: "project" },
      ],
    })
    expect(resolved.map((c) => c.id)).toEqual([
      "name",
      "project",
      "type",
      "size",
      "open",
    ])
    expect(resolved[1]?.width).toBe(20)
    expect(resolved[3]?.hidden).toBe(false)
  })

  it("keeps the primary column first whatever the saved order", () => {
    const resolved = resolveLayout(def, {
      columns: [{ id: "project" }, { id: "name" }, { id: "open" }],
    })
    expect(resolved[0]?.id).toBe("name")
    expect(resolved.at(-1)?.id).toBe("open")
  })

  it("clamps saved widths, lets the primary column have one and never hides it", () => {
    const resolved = resolveLayout(def, {
      columns: [
        { id: "name", hidden: true, width: 30 },
        { id: "type", width: 2 },
        { id: "project", width: 99 },
      ],
    })
    expect(resolved[0]).toMatchObject({ hidden: false, width: 30 })
    expect(resolved[1]?.width).toBe(4)
    expect(resolved[2]?.width).toBe(60)
  })
})

describe("moveColumn", () => {
  const owner: DataTableColumnLayout = {
    id: "owner",
    header: "Owner",
    kind: "person",
    priority: 2,
  }
  const hiddenType = { ...type, hidden: true }
  const layout = [name, hiddenType, project, owner, open]
  const ids = (columns: readonly { id: string }[]) =>
    columns.map((column) => column.id)

  it("moves by id across hidden columns", () => {
    expect(ids(moveColumn(layout, "owner", "project", "before"))).toEqual([
      "name",
      "type",
      "owner",
      "project",
      "open",
    ])
  })

  it("keeps the primary column first and the action column last", () => {
    expect(ids(moveColumn(layout, "owner", "name", "before"))).toEqual([
      "name",
      "owner",
      "type",
      "project",
      "open",
    ])
    expect(ids(moveColumn(layout, "type", "open", "after"))).toEqual([
      "name",
      "project",
      "owner",
      "type",
      "open",
    ])
    expect(ids(moveColumn(layout, "name", "owner", "after"))).toEqual(
      ids(layout)
    )
  })
})

describe("savedLayout", () => {
  it("is null for the default layout and lists every column once changed", () => {
    expect(savedLayout(def, resolveLayout(def, undefined))).toBeNull()
    const resolved = resolveLayout(def, undefined).map((c) =>
      c.id === "type" ? { ...c, hidden: true } : c
    )
    expect(savedLayout(def, resolved)).toEqual({
      columns: [
        { id: "name" },
        { id: "type", hidden: true },
        { id: "project" },
        { id: "size" },
        { id: "open" },
      ],
    })
  })
})

describe("accountPreferencesSchema tables", () => {
  it("drops an invalid table entry without failing hub", () => {
    const parsed = accountPreferencesSchema.parse({
      hub: {
        tables: {
          datasets: { columns: "bad" },
          samples: { columns: [{ id: "name" }] },
        },
        include_public_data: true,
      },
    })
    expect(parsed.hub?.tables?.datasets).toBeUndefined()
    expect(parsed.hub?.tables?.samples).toEqual({ columns: [{ id: "name" }] })
    expect(parsed.hub?.include_public_data).toBe(true)
  })
})

describe("resizeColumns", () => {
  const columns = [
    { id: "name", floor: 12, width: 20 },
    { id: "project", floor: 7, width: 16 },
    { id: "owner", floor: 7, width: 10 },
    { id: "created", floor: 7, width: 13 },
  ]

  it("takes the room from the columns after the resized one, by what each can spare", () => {
    expect(resizeColumns(columns, "project", 19, 59)).toEqual({
      name: 20,
      project: 19,
      owner: 9,
      created: 11,
    })
  })

  it("stops at the readable widths, so a wider column makes the table scroll", () => {
    expect(resizeColumns(columns, "project", 40, 59)).toEqual({
      name: 20,
      project: 40,
      owner: 7,
      created: 7,
    })
  })

  it("shrinks columns the person sized last and grows the others first", () => {
    const chosen = columns.map((column) => ({
      ...column,
      sized: column.id === "owner",
    }))
    expect(resizeColumns(chosen, "project", 20, 59)).toMatchObject({
      owner: 10,
      created: 9,
    })
    expect(resizeColumns(chosen, "project", 24, 59)).toMatchObject({
      owner: 8,
      created: 7,
    })
    expect(resizeColumns(chosen, "project", 14, 59)).toMatchObject({
      owner: 10,
      created: 15,
    })
  })

  it("uses spare room first and gives freed room back only once the table fits", () => {
    expect(resizeColumns(columns, "project", 20, 63)).toMatchObject({
      owner: 10,
      created: 13,
    })
    expect(resizeColumns(columns, "project", 10, 53)).toMatchObject({
      owner: 10,
      created: 13,
    })
    expect(resizeColumns(columns, "project", 11.4, 59)).toMatchObject({
      owner: 12,
      created: 15.6,
    })
  })
})
