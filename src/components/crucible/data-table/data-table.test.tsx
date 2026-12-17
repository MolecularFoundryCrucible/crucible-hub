import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { MockInstance } from "vitest"

import { TooltipProvider } from "@/components/ui/tooltip"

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

describe("DataTable header drag", () => {
  const boxes: Record<string, number> = {
    name: 0,
    type: 200,
    created: 300,
    owner: 400,
    updated: 500,
    open: 600,
  }

  function setup(extra: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) {
    const onLayoutChange = vi.fn()
    const onSort = vi.fn()
    const layout = resolveLayout(columns, undefined)
    renderTable({
      layout,
      onLayoutChange,
      sort: { active: "name", direction: "asc", onChange: onSort },
      ...extra,
    })
    const header = (id: string) =>
      document.querySelector(`th[data-column="${id}"]`) as HTMLElement
    return { header, layout, onLayoutChange, onSort }
  }

  function drag(header: HTMLElement, from: number, to: number) {
    fireEvent.pointerDown(header, { button: 0, clientX: from, pointerId: 1 })
    fireEvent.pointerMove(header, { clientX: to, pointerId: 1 })
  }

  let rect: MockInstance
  const original = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "setPointerCapture"
  )

  beforeEach(() => {
    rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        if (this.tagName === "TR") {
          return { left: 0, right: 700, width: 700 } as DOMRect
        }
        const left = boxes[this.getAttribute("data-column") ?? ""] ?? 0
        return { left, right: left + 100, width: 100 } as DOMRect
      })
    Object.defineProperty(HTMLElement.prototype, "setPointerCapture", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    })
  })
  afterEach(async () => {
    rect.mockRestore()
    if (original)
      Object.defineProperty(
        HTMLElement.prototype,
        "setPointerCapture",
        original
      )
    else Reflect.deleteProperty(HTMLElement.prototype, "setPointerCapture")
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

  it("reorders when released past another header's midpoint", () => {
    const { header, layout, onLayoutChange } = setup()
    drag(header("owner"), 450, 340)
    expect(header("owner").hasAttribute("data-column-dragging")).toBe(true)
    expect(header("owner").style.transform).toBe("translateX(-110px)")
    expect(header("created").getAttribute("data-drop")).toBe("before")
    fireEvent.pointerUp(header("owner"), { pointerId: 1 })
    expect(onLayoutChange).toHaveBeenCalledTimes(1)
    const next = onLayoutChange.mock.calls[0]?.[0](layout)
    expect(next.map((column: { id: string }) => column.id)).toEqual([
      "name",
      "type",
      "owner",
      "created",
      "updated",
      "open",
    ])
    expect(header("owner").hasAttribute("data-column-dragging")).toBe(false)
    expect(header("created").hasAttribute("data-drop")).toBe(false)
  })

  it("moves a dropped header through a view transition", () => {
    const startViewTransition = vi.fn((callback: () => void) => {
      callback()
      return {
        finished: Promise.resolve(),
        ready: Promise.resolve(),
        skipTransition: vi.fn(),
      }
    })
    vi.stubGlobal("matchMedia", () => ({ matches: false }))
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: startViewTransition,
    })
    try {
      const { header, onLayoutChange } = setup()
      drag(header("owner"), 450, 340)
      fireEvent.pointerUp(header("owner"), { pointerId: 1 })
      expect(startViewTransition).toHaveBeenCalledTimes(1)
      expect(onLayoutChange).toHaveBeenCalledTimes(1)
    } finally {
      Reflect.deleteProperty(document, "startViewTransition")
      vi.unstubAllGlobals()
      vi.stubGlobal(
        "ResizeObserver",
        class {
          observe() {}
          disconnect() {}
        }
      )
    }
  })

  it("ignores columns the fit rules hide when bounding and targeting a drag", () => {
    rect.mockImplementation(function (this: HTMLElement) {
      if (this.tagName === "TR") {
        return { left: 0, right: 700, width: 700 } as DOMRect
      }
      const id = this.getAttribute("data-column") ?? ""
      if (id === "type" || id === "updated") {
        return { left: 0, right: 0, width: 0 } as DOMRect
      }
      const left = boxes[id] ?? 0
      return { left, right: left + 100, width: 100 } as DOMRect
    })
    const { header } = setup()
    drag(header("owner"), 450, 10)
    expect(header("owner").style.transform).toBe("translateX(-100px)")
    fireEvent.pointerUp(header("owner"), { pointerId: 1 })
    drag(header("created"), 350, 650)
    expect(header("owner").getAttribute("data-drop")).toBe("after")
    expect(header("updated").hasAttribute("data-drop")).toBe(false)
    fireEvent.pointerUp(header("created"), { pointerId: 1 })
  })

  it("treats a short movement as a click on the sort button", () => {
    const { header, onLayoutChange, onSort } = setup()
    drag(header("name"), 450, 452)
    fireEvent.pointerUp(header("name"), { pointerId: 1 })
    fireEvent.click(within(header("name")).getByRole("button"))
    expect(onLayoutChange).not.toHaveBeenCalled()
    expect(onSort).toHaveBeenCalledWith("name", "desc")
  })

  it("starts no drag from the pinned Name and Open headers", () => {
    const { header, onLayoutChange } = setup()
    drag(header("name"), 50, 450)
    fireEvent.pointerUp(header("name"), { pointerId: 1 })
    drag(header("open"), 650, 250)
    fireEvent.pointerUp(header("open"), { pointerId: 1 })
    expect(header("name").hasAttribute("data-column-dragging")).toBe(false)
    expect(header("open").hasAttribute("data-column-dragging")).toBe(false)
    expect(onLayoutChange).not.toHaveBeenCalled()
  })

  it("swallows the click after a real drag", () => {
    const { header, onSort } = setup()
    drag(header("owner"), 450, 340)
    fireEvent.pointerUp(header("owner"), { pointerId: 1 })
    fireEvent.click(within(header("name")).getByRole("button"))
    expect(onSort).not.toHaveBeenCalled()
  })

  it("cancels on Escape", () => {
    const { header, onLayoutChange } = setup()
    drag(header("owner"), 450, 340)
    fireEvent.keyDown(window, { key: "Escape" })
    expect(header("owner").hasAttribute("data-column-dragging")).toBe(false)
    fireEvent.pointerUp(header("owner"), { pointerId: 1 })
    expect(onLayoutChange).not.toHaveBeenCalled()
  })

  it("saves nothing when released outside the header row", () => {
    const { header, onLayoutChange } = setup()
    drag(header("owner"), 450, 340)
    fireEvent.pointerMove(header("owner"), { clientX: -50, pointerId: 1 })
    expect(header("created").hasAttribute("data-drop")).toBe(false)
    fireEvent.pointerUp(header("owner"), { pointerId: 1 })
    expect(onLayoutChange).not.toHaveBeenCalled()
  })

  it("starts no drag where hover is unavailable", () => {
    const { header, onLayoutChange } = setup()
    const media = vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
    } as MediaQueryList)
    drag(header("owner"), 450, 340)
    fireEvent.pointerUp(header("owner"), { pointerId: 1 })
    media.mockRestore()
    expect(header("owner").hasAttribute("data-column-dragging")).toBe(false)
    expect(onLayoutChange).not.toHaveBeenCalled()
  })

  it("keeps the Escape that cancels a drag from reaching other listeners", () => {
    const { header } = setup()
    const other = vi.fn()
    document.addEventListener("keydown", other)
    drag(header("owner"), 450, 340)
    fireEvent.keyDown(window, { key: "Escape" })
    document.removeEventListener("keydown", other)
    expect(other).not.toHaveBeenCalled()
  })

  it("ignores the resize handle and touch pointers", () => {
    const { header, onLayoutChange } = setup()
    const splitter = within(header("owner")).getByRole("separator")
    fireEvent.pointerDown(splitter, { button: 0, clientX: 450, pointerId: 1 })
    fireEvent.pointerMove(splitter, { clientX: 340, pointerId: 1 })
    fireEvent.pointerUp(splitter, { pointerId: 1 })
    fireEvent.pointerDown(header("owner"), {
      button: 0,
      clientX: 450,
      pointerId: 2,
      pointerType: "touch",
    })
    fireEvent.pointerMove(header("owner"), { clientX: 340, pointerId: 2 })
    fireEvent.pointerUp(header("owner"), { pointerId: 2 })
    expect(onLayoutChange).not.toHaveBeenCalled()
  })
})

describe("DataTable", () => {
  it("keeps the header over one spanning empty cell when there are no rows", () => {
    renderTable({ data: [], empty: <p>Nothing here</p> })
    expect(screen.getAllByRole("columnheader")).toHaveLength(6)
    const cell = screen.getByText("Nothing here").closest("td")
    expect(cell?.getAttribute("colspan")).toBe("6")
    expect(screen.getAllByRole("row")).toHaveLength(2)
  })

  it("renders no empty row while there are rows", () => {
    renderTable({ empty: <p>Nothing here</p> })
    expect(screen.queryByText("Nothing here")).toBeNull()
  })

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
      "Resize Name column",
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
    expect(cols[0]?.style.getPropertyValue("--data-table-column-width")).toBe(
      "var(--col-name, auto)"
    )
    expect(cols[3]?.style.getPropertyValue("--data-table-column-width")).toBe(
      "var(--col-owner)"
    )
    expect(container.querySelector("style")?.textContent).toContain(
      "--col-owner: 10rem;"
    )
  })

  it("keeps the fit rules by default and replaces them with a min-width when customized", () => {
    const { container, rerender } = renderTable()
    const css = () => container.querySelector("style")?.textContent ?? ""
    expect(css()).toContain("@container (26rem <= width <")
    expect(css()).not.toContain("min-width")
    expect(
      container.querySelector("table")?.hasAttribute("data-customized")
    ).toBe(false)
    rerender(
      <DataTable
        ariaLabel="Things"
        customized
        data={rows}
        getRowId={(row) => row.id}
        layout={resolveLayout(columns, { columns: [{ id: "owner" }] })}
        primaryMinWidth={12.5}
      />
    )
    expect(css()).not.toContain("display: none")
    expect(css()).toContain(
      "min-width: calc(var(--col-name, 12.5rem) + var(--col-type, 9rem) + var(--col-created, 10.5rem) + var(--col-owner, 10rem) + var(--col-updated, 10.5rem) + 3rem)"
    )
    expect(
      container.querySelector("table")?.hasAttribute("data-customized")
    ).toBe(true)
    expect(
      container
        .querySelector("th[data-column='name']")
        ?.hasAttribute("data-primary")
    ).toBe(true)
  })

  it("marks the action header and cells for pinning and no others", () => {
    const { container } = renderTable()
    const marked = [...container.querySelectorAll("[data-action]")]
    expect(marked.length).toBe(rows.length + 1)
    expect(
      marked.every((cell) => cell.getAttribute("data-column") === "open")
    ).toBe(true)
    expect(
      container.querySelectorAll(
        "th[data-column='open'], td[data-column='open']"
      ).length
    ).toBe(marked.length)
  })

  it("lets the action column take the leftover space once the primary column has a width", () => {
    const { container } = renderTable({
      layout: resolveLayout(columns, { columns: [{ id: "name", width: 20 }] }),
    })
    const cols = container.querySelectorAll("col")
    expect(cols[0]?.style.getPropertyValue("--data-table-column-width")).toBe(
      "var(--col-name, auto)"
    )
    expect(cols[5]?.style.getPropertyValue("--data-table-column-width")).toBe(
      "auto"
    )
    expect(container.querySelector("style")?.textContent).toContain(
      "--col-name: 20rem;"
    )
  })

  it("freezes rendered widths and hides fit-dropped columns on the first key press, saving once on key up", () => {
    document.documentElement.style.fontSize = "16px"
    document.documentElement.style.setProperty("--spacing-column-min", "4rem")
    const widths: Record<string, number> = {
      name: 320,
      type: 144,
      created: 168,
      owner: 160,
      updated: 0,
      open: 48,
    }
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        const width = widths[this.getAttribute("data-column") ?? ""] ?? 0
        return { width, left: 0, right: width } as DOMRect
      })
    try {
      const onLayoutChange = vi.fn()
      const layout = resolveLayout(columns, undefined)
      const { container } = renderTable({ layout, onLayoutChange })
      const separator = screen.getByRole("separator", {
        name: "Resize Owner column",
      })
      fireEvent.keyDown(separator, { key: "ArrowRight" })
      const table = container.querySelector("table") as HTMLTableElement
      expect(table.style.getPropertyValue("--col-name")).toBe("20rem")
      expect(table.style.getPropertyValue("--col-owner")).toBe("11rem")
      expect(table.style.getPropertyValue("--col-open")).toBe("auto")
      expect(table.style.minWidth).toBe("52.5rem")
      expect(onLayoutChange).not.toHaveBeenCalled()
      fireEvent.keyUp(separator, { key: "ArrowRight" })
      expect(onLayoutChange).toHaveBeenCalledTimes(1)
      const next = onLayoutChange.mock.calls[0]?.[0](layout)
      expect(
        next.map((column: { id: string; width?: number }) => [
          column.id,
          column.width,
        ])
      ).toEqual([
        ["name", 20],
        ["type", 9],
        ["created", 10.5],
        ["owner", 11],
        ["updated", 10.5],
        ["open", 3],
      ])
      expect(savedLayout(columns, next)).toEqual({
        columns: [
          { id: "name", width: 20 },
          { id: "type" },
          { id: "created" },
          { id: "owner", width: 11 },
          { id: "updated", hidden: true },
          { id: "open" },
        ],
      })
    } finally {
      rect.mockRestore()
    }
  })

  it("clears the frozen widths when a drag ends where it started, even after an earlier save", () => {
    document.documentElement.style.fontSize = "16px"
    document.documentElement.style.setProperty("--spacing-column-min", "4rem")
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        return { width: 160, left: 0, right: 160 } as DOMRect
      })
    try {
      const { container } = renderTable({ onLayoutChange: vi.fn() })
      const table = container.querySelector("table") as HTMLTableElement
      const separator = screen.getByRole("separator", {
        name: "Resize Owner column",
      })
      separator.setPointerCapture = vi.fn()
      fireEvent.doubleClick(separator)
      fireEvent.pointerDown(separator, {
        button: 0,
        clientX: 100,
        pointerId: 1,
      })
      fireEvent.pointerMove(separator, { clientX: 110, pointerId: 1 })
      expect(table.style.getPropertyValue("--col-owner")).not.toBe("")
      fireEvent.pointerMove(separator, { clientX: 100, pointerId: 1 })
      fireEvent.lostPointerCapture(separator, { pointerId: 1 })
      expect(table.style.getPropertyValue("--col-owner")).toBe("")
      expect(table.style.minWidth).toBe("")
    } finally {
      rect.mockRestore()
    }
  })

  it("sorts through the header of a sortable column", () => {
    const onChange = vi.fn()
    renderTable({ sort: { active: "name", direction: "asc", onChange } })
    const header = screen.getAllByRole("columnheader")[0] as HTMLElement
    fireEvent.click(within(header).getByRole("button"))
    expect(onChange).toHaveBeenCalledWith("name", "desc")
  })
})

describe("DataTable layout motion", () => {
  const startViewTransition = vi.fn((callback: () => void) => {
    callback()
    return {
      finished: Promise.resolve(),
      ready: Promise.resolve(),
      skipTransition: vi.fn(),
    }
  })

  beforeEach(() => {
    startViewTransition.mockClear()
    vi.stubGlobal("matchMedia", () => ({ matches: false }))
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: startViewTransition,
    })
  })
  afterEach(() => {
    Reflect.deleteProperty(document, "startViewTransition")
    vi.unstubAllGlobals()
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      }
    )
  })

  it("moves through a view transition when a column is toggled in the menu", () => {
    const onLayoutChange = vi.fn()
    render(
      <TooltipProvider>
        <DataTable
          ariaLabel="Things"
          data={rows}
          getRowId={(row) => row.id}
          layout={resolveLayout(columns, undefined)}
          onLayoutChange={onLayoutChange}
          primaryMinWidth={12.5}
        />
      </TooltipProvider>
    )
    fireEvent.click(screen.getByRole("button", { name: "Choose columns" }))
    fireEvent.click(screen.getByRole("checkbox", { name: "Type" }))
    expect(startViewTransition).toHaveBeenCalledTimes(1)
    expect(onLayoutChange).toHaveBeenCalledTimes(1)
  })

  it("starts no transition for a change that leaves the layout as it is", () => {
    const layout = resolveLayout(columns, undefined)
    const onLayoutChange = vi.fn()
    render(
      <TooltipProvider>
        <DataTable
          ariaLabel="Things"
          data={rows}
          getRowId={(row) => row.id}
          layout={layout}
          onLayoutChange={onLayoutChange}
          primaryMinWidth={12.5}
        />
      </TooltipProvider>
    )
    fireEvent.click(screen.getByRole("button", { name: "Choose columns" }))
    fireEvent.click(screen.getByRole("button", { name: "Reset columns" }))
    expect(startViewTransition).not.toHaveBeenCalled()
    expect(onLayoutChange).toHaveBeenCalledTimes(1)
  })

  it("saves a resize without a view transition", () => {
    const onLayoutChange = vi.fn()
    const saved = resolveLayout(columns, {
      columns: [{ id: "owner", width: 20 }],
    })
    renderTable({ layout: saved, onLayoutChange })
    fireEvent.doubleClick(
      screen.getByRole("separator", { name: "Resize Owner column" })
    )
    expect(onLayoutChange).toHaveBeenCalledTimes(1)
    expect(startViewTransition).not.toHaveBeenCalled()
  })

  it("names the visible headers for the transition", () => {
    renderTable({ onLayoutChange: vi.fn() })
    const css = document.querySelector("style")?.textContent ?? ""
    expect(css).toContain("view-transition-class: data-table-column")
    expect(css).toMatch(/th\[data-column="owner"\] \{ view-transition-name: /)
    expect(css).toContain("view-transition-group: contain")
    expect(css).toContain("view-transition-group: nearest")
  })
})
