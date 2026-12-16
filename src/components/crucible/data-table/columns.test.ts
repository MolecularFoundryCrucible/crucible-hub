import { describe, expect, it } from "vitest"

import { columnThresholds, fitStyles } from "./columns"
import type { DataTableColumn, DataTableColumnLayout } from "./columns"

const cell = () => null

const columns: DataTableColumn<unknown>[] = [
  { id: "name", header: "Name", kind: "name", cell, primary: true },
  { id: "type", header: "Type", kind: "text", cell, priority: 3 },
  { id: "created", header: "Created", kind: "date", cell, priority: 2 },
  { id: "owner", header: "Owner", kind: "person", cell, priority: 1 },
  { id: "updated", header: "Updated", kind: "date", cell, priority: 0 },
  { id: "open", header: "Open", kind: "action", cell, priority: 0 },
]

describe("columnThresholds", () => {
  it("ranks opted-in columns after the others", () => {
    const size: DataTableColumnLayout = {
      id: "size",
      header: "Size",
      kind: "numeric",
      priority: 0,
    }
    const type: DataTableColumnLayout = {
      id: "type",
      header: "Type",
      kind: "text",
      priority: 4,
    }
    expect(
      columnThresholds(
        [
          { ...size, optIn: true },
          { ...type, optIn: false },
        ],
        12.5
      )
    ).toEqual({ type: 21.5, size: 27.5 })
  })

  it("accumulates widths in priority order, stable for ties", () => {
    expect(columnThresholds(columns, 12.5)).toEqual({
      updated: 23,
      open: 26,
      owner: 36,
      created: 46.5,
      type: 55.5,
    })
  })
})

describe("fitStyles", () => {
  it("hides columns between the card breakpoint and their threshold", () => {
    const css = fitStyles("t1", { open: 26, owner: 36 })
    expect(css).toContain("@container (26rem <= width < 36rem)")
    expect(css).toContain(
      '[data-table-scope="t1"] [data-column="owner"] { display: none }'
    )
    expect(css).not.toContain('data-column="open"')
  })

  it("sanitizes the scope", () => {
    expect(fitStyles("a b.c", { owner: 36 })).toContain(
      'data-table-scope="a-b-c"'
    )
  })
})
