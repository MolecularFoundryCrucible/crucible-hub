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
import { resolveLayout, savedLayout } from "./layout"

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
      data={rows}
      getRowId={(row) => row.id}
      layout={resolveLayout(columns, undefined)}
      primaryMinWidth={12.5}
      {...props}
    />
  )
}

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  }
)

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
      {
        id: "owner",
        header: "Owner",
        kind: "person",
        priority: 1,
        cell: (row) => row.owner,
      },
    ]
    const hidden: string[] = []
    const element = (className: string, width?: number) => (
      <DataTable
        ariaLabel="Things"
        className={className}
        data={rows}
        getRowId={(row) => row.id}
        hiddenColumns={hidden}
        layout={resolveLayout(
          counted,
          width ? { columns: [{ id: "owner", width }] } : undefined
        )}
        primaryMinWidth={12.5}
      />
    )
    const { container, rerender } = render(element("a"))
    const initial = cellCalls.mock.calls.length
    rerender(element("b"))
    expect(cellCalls).toHaveBeenCalledTimes(initial)
    rerender(element("b", 20))
    expect(container.querySelector("style")?.textContent).toContain(
      "--col-owner: 20rem;"
    )
    expect(cellCalls).toHaveBeenCalledTimes(initial)
  })

  it("shows and hides page-omitted columns when only hiddenColumns changes", () => {
    const layout = resolveLayout(columns, undefined)
    const element = (hiddenColumns: string[]) => (
      <DataTable
        ariaLabel="Things"
        data={rows}
        getRowId={(row) => row.id}
        hiddenColumns={hiddenColumns}
        layout={layout}
        primaryMinWidth={12.5}
      />
    )
    const { rerender } = render(element([]))
    expect(screen.getAllByRole("columnheader")).toHaveLength(6)
    rerender(element(["owner"]))
    expect(screen.queryByText("Owner")).toBeNull()
    expect(screen.getAllByRole("columnheader")).toHaveLength(5)
  })

  it("labels a separator on each resizable column and none without onLayoutChange", () => {
    const { rerender } = renderTable()
    expect(screen.queryAllByRole("separator")).toHaveLength(0)
    rerender(
      <DataTable
        ariaLabel="Things"
        data={rows}
        getRowId={(row) => row.id}
        layout={resolveLayout(columns, undefined)}
        onLayoutChange={vi.fn()}
        primaryMinWidth={12.5}
      />
    )
    expect(
      screen
        .getAllByRole("separator")
        .map((el) => el.getAttribute("aria-label"))
    ).toEqual([
      "Resize Type column",
      "Resize Created column",
      "Resize Owner column",
      "Resize Updated column",
    ])
  })

  it("resets a column to its default width on double-click", () => {
    const onLayoutChange = vi.fn()
    const saved = resolveLayout(columns, {
      columns: [{ id: "owner", width: 20 }],
    })
    renderTable({ layout: saved, onLayoutChange })
    fireEvent.doubleClick(
      screen.getByRole("separator", { name: "Resize Owner column" })
    )
    expect(onLayoutChange).toHaveBeenCalledTimes(1)
    const update = onLayoutChange.mock.calls[0]?.[0]
    const next = update(saved)
    expect(savedLayout(columns, next)).toBeNull()
  })

  it("clears the inline width once a new layout commits", () => {
    const { container, rerender } = renderTable({
      onLayoutChange: vi.fn(),
    })
    const table = container.querySelector("table") as HTMLTableElement
    table.style.setProperty("--col-owner", "30rem")
    rerender(
      <DataTable
        ariaLabel="Things"
        data={rows}
        getRowId={(row) => row.id}
        layout={resolveLayout(columns, {
          columns: [{ id: "owner", width: 12 }],
        })}
        onLayoutChange={vi.fn()}
        primaryMinWidth={12.5}
      />
    )
    expect(table.style.getPropertyValue("--col-owner")).toBe("")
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
