import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { DataTable } from "./data-table"
import type { DataTableColumn } from "./columns"

type Row = { id: string; name: string; owner: string }

const rows: Row[] = [
  { id: "a", name: "Alpha", owner: "Ann" },
  { id: "b", name: "Beta", owner: "Bo" },
]

const columns: DataTableColumn<Row>[] = [
  {
    id: "name",
    header: "Name",
    kind: "name",
    primary: true,
    sortField: "name",
    cell: (row) => row.name,
  },
  {
    id: "type",
    header: "Type",
    kind: "text",
    priority: 3,
    cell: () => "dataset",
  },
  {
    id: "created",
    header: "Created",
    kind: "date",
    priority: 2,
    cell: () => "today",
  },
  {
    id: "owner",
    header: "Owner",
    kind: "person",
    priority: 1,
    cell: (row) => row.owner,
  },
  {
    id: "updated",
    header: "Updated",
    kind: "date",
    priority: 0,
    cell: () => "now",
  },
  {
    id: "open",
    header: "Open",
    kind: "action",
    priority: 0,
    cell: () => "go",
  },
]

function renderTable(
  props: Partial<Parameters<typeof DataTable<Row>>[0]> = {}
) {
  return render(
    <DataTable
      ariaLabel="Things"
      columns={columns}
      data={rows}
      getRowId={(row) => row.id}
      primaryMinWidth={12.5}
      {...props}
    />
  )
}

afterEach(cleanup)

describe("DataTable", () => {
  it("renders headers in column order", () => {
    renderTable()
    const headers = screen.getAllByRole("columnheader")
    expect(headers.map((th) => th.textContent)).toEqual([
      "Name",
      "Type",
      "Created",
      "Owner",
      "Updated",
      "Open",
    ])
  })

  it("omits hidden columns everywhere and computes thresholds without them", () => {
    const { container } = renderTable({ hiddenColumns: ["owner"] })
    expect(container.querySelector('[data-column="owner"]')).toBeNull()
    expect(container.querySelectorAll("col")).toHaveLength(5)
    expect(screen.queryByText("Ann")).toBeNull()
    const css = container.querySelector("style")?.textContent ?? ""
    expect(css).not.toContain('data-column="owner"')
    expect(css).toMatch(/width < 36\.5rem\) \{[^}]*data-column="created"\]/)
  })

  it("does not re-render rows when the parent re-renders with the same inputs", () => {
    const cellCalls = vi.fn()
    const counted: DataTableColumn<Row>[] = [
      {
        id: "name",
        header: "Name",
        kind: "name",
        primary: true,
        cell: (row) => {
          cellCalls()
          return row.name
        },
      },
    ]
    const hidden: string[] = []
    const element = (className: string) => (
      <DataTable
        ariaLabel="Things"
        className={className}
        columns={counted}
        data={rows}
        getRowId={(row) => row.id}
        hiddenColumns={hidden}
        primaryMinWidth={12.5}
      />
    )
    const { rerender } = render(element("a"))
    const initial = cellCalls.mock.calls.length
    rerender(element("b"))
    expect(cellCalls).toHaveBeenCalledTimes(initial)
  })

  it("labels cells and sizes columns", () => {
    const { container } = renderTable()
    const row = screen.getAllByRole("row")[1] as HTMLElement
    const cell = within(row).getByText("Ann")
    expect(cell.getAttribute("data-column")).toBe("owner")
    expect(cell.getAttribute("data-label")).toBe("Owner")
    const cols = container.querySelectorAll("col")
    expect(cols[0]?.getAttribute("style") ?? "").not.toContain("width")
    expect(cols[3]?.style.getPropertyValue("--data-table-column-width")).toBe(
      "var(--col-owner)"
    )
    expect(container.querySelector("style")?.textContent).toContain(
      "--col-owner: 10rem;"
    )
  })

  it("sorts through the header of a sortable column", () => {
    const onChange = vi.fn()
    renderTable({ sort: { active: "name", direction: "asc", onChange } })
    const header = screen.getAllByRole("columnheader")[0] as HTMLElement
    fireEvent.click(within(header).getByRole("button"))
    expect(onChange).toHaveBeenCalledWith("name", "desc")
  })
})
