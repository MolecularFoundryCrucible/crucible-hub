import { describe, expect, it } from "vitest"

import { accountPreferencesSchema } from "@/data/crucible/preferences"

import type { DataTableColumnLayout } from "./columns"
import { resolveLayout, savedLayout } from "./layout"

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
    expect(resolved.some((c) => c.optIn)).toBe(false)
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
      "project",
      "name",
      "type",
      "size",
      "open",
    ])
    expect(resolved[0]?.width).toBe(20)
    expect(resolved[3]).toMatchObject({ hidden: false, optIn: true })
  })

  it("clamps saved widths and never hides the primary column", () => {
    const resolved = resolveLayout(def, {
      columns: [
        { id: "name", hidden: true, width: 30 },
        { id: "type", width: 2 },
        { id: "project", width: 99 },
      ],
    })
    expect(resolved[0]).toMatchObject({ hidden: false, width: undefined })
    expect(resolved[1]?.width).toBe(4)
    expect(resolved[2]?.width).toBe(60)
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
