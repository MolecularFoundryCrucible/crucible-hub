import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { TooltipProvider } from "@/components/ui/tooltip"

import { DataTableColumnMenu } from "./column-menu"
import { DataTable } from "./data-table"
import type { DataTableColumn } from "./columns"
import { resolveLayout } from "./layout"
import type { ResolvedColumn } from "./layout"

type Row = { id: string }

const columns: DataTableColumn<Row>[] = [
  { id: "name", header: "Name", kind: "name", primary: true, cell: () => "" },
  { id: "type", header: "Type", kind: "text", priority: 3, cell: () => "" },
  {
    id: "project",
    header: "Project",
    kind: "text",
    priority: 2,
    cell: () => "",
  },
  { id: "owner", header: "Owner", kind: "person", priority: 1, cell: () => "" },
  { id: "open", header: "Open", kind: "action", priority: 0, cell: () => "" },
]

const layout = resolveLayout(columns, undefined)
type Layout = readonly ResolvedColumn<DataTableColumn<Row>>[]

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  }
)

afterEach(cleanup)

function isDisabled(element: HTMLElement) {
  return (
    element.hasAttribute("disabled") ||
    element.getAttribute("aria-disabled") === "true"
  )
}

function renderMenu(omitted: string[] = []) {
  const onChange = vi.fn()
  const onOpenChange = vi.fn()
  render(
    <TooltipProvider>
      <DataTableColumnMenu
        layout={layout}
        omitted={omitted}
        onChange={onChange}
        onOpenChange={onOpenChange}
        open
      />
    </TooltipProvider>
  )
  return { onChange, onOpenChange }
}

function applied(onChange: ReturnType<typeof vi.fn>, current: Layout = layout) {
  const update = onChange.mock.calls[0]?.[0] as (c: Layout) => Layout | null
  return update(current)
}

describe("DataTableColumnMenu", () => {
  it("lists non-action, non-omitted columns in layout order", () => {
    renderMenu(["owner"])
    const items = screen.getAllByRole("listitem")
    expect(items.map((item) => item.textContent)).toEqual([
      "Name",
      "Type",
      "Project",
    ])
    expect(isDisabled(screen.getByRole("checkbox", { name: "Name" }))).toBe(
      true
    )
    expect(isDisabled(screen.getByRole("checkbox", { name: "Type" }))).toBe(
      false
    )
    expect(screen.queryByRole("button", { name: "Reorder Name" })).toBeNull()
  })

  it("moves nothing past the ends of the movable columns", () => {
    const { onChange } = renderMenu(["owner"])
    fireEvent.keyDown(screen.getByRole("button", { name: "Reorder Type" }), {
      key: "ArrowUp",
    })
    fireEvent.keyDown(screen.getByRole("button", { name: "Reorder Project" }), {
      key: "ArrowDown",
    })
    expect(onChange).not.toHaveBeenCalled()
  })

  it("hides a column when its checkbox is cleared", () => {
    const { onChange } = renderMenu()
    fireEvent.click(screen.getByRole("checkbox", { name: "Type" }))
    const next = applied(onChange)
    expect(next?.find((column) => column.id === "type")?.hidden).toBe(true)
  })

  it("moves past the next listed column and skips an omitted one", () => {
    const { onChange } = renderMenu(["owner"])
    fireEvent.keyDown(screen.getByRole("button", { name: "Reorder Type" }), {
      key: "ArrowDown",
    })
    expect(applied(onChange)?.map((column) => column.id)).toEqual([
      "name",
      "project",
      "type",
      "owner",
      "open",
    ])

    const skipping = vi.fn()
    cleanup()
    render(
      <TooltipProvider>
        <DataTableColumnMenu
          layout={layout}
          omitted={["project"]}
          onChange={skipping}
          onOpenChange={vi.fn()}
          open
        />
      </TooltipProvider>
    )
    fireEvent.keyDown(screen.getByRole("button", { name: "Reorder Type" }), {
      key: "ArrowDown",
    })
    expect(applied(skipping)?.map((column) => column.id)).toEqual([
      "name",
      "project",
      "owner",
      "type",
      "open",
    ])
  })

  it("resets to the default layout", () => {
    const { onChange } = renderMenu()
    fireEvent.click(screen.getByRole("button", { name: "Reset columns" }))
    expect(applied(onChange)).toBeNull()
  })

  it("closes on Escape", () => {
    const { onOpenChange } = renderMenu()
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
  })
})

describe("DataTable column menu", () => {
  function renderTable(
    onLayoutChange?: () => void,
    tableLayout: Layout = layout
  ) {
    return render(
      <TooltipProvider>
        <DataTable
          ariaLabel="Things"
          data={[]}
          getRowId={(row: Row) => row.id}
          layout={tableLayout}
          onLayoutChange={onLayoutChange}
          primaryMinWidth={12.5}
        />
      </TooltipProvider>
    )
  }

  it("renders the trigger in the action header only when layout is editable", () => {
    renderTable()
    expect(screen.queryByRole("button", { name: "Choose columns" })).toBeNull()
    cleanup()
    renderTable(vi.fn())
    const header = screen.getByRole("columnheader", { name: /Open/ })
    expect(within(header).getByText("Open").className).toContain("sr-only")
    within(header).getByRole("button", { name: "Choose columns" })
  })

  it("opens from a header right-click and suppresses the browser menu", () => {
    renderTable(vi.fn())
    const event = createEvent.contextMenu(
      screen.getByRole("columnheader", { name: /^Type/ })
    )
    fireEvent(screen.getByRole("columnheader", { name: /^Type/ }), event)
    expect(event.defaultPrevented).toBe(true)
    screen.getByRole("checkbox", { name: "Type" })
  })

  it("leaves the browser menu alone when there is no action column", () => {
    renderTable(
      vi.fn(),
      layout.filter((column) => column.kind !== "action")
    )
    const header = screen.getByRole("columnheader", { name: /^Type/ })
    const event = createEvent.contextMenu(header)
    fireEvent(header, event)
    expect(event.defaultPrevented).toBe(false)
  })
})
