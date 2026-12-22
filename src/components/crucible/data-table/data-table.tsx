import {
  columnOrderingFeature,
  columnVisibilityFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import type { ColumnDef, RowData } from "@tanstack/react-table"
import {
  memo,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import type {
  MouseEventHandler,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  RefObject,
} from "react"

import { SortableTableHead } from "@/components/crucible/sortable-table-head"
import { WindowSplitter } from "@/components/crucible/window-splitter"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { defaultSortDirection } from "@/data/crucible/collection-query"
import type { SortDirection } from "@/data/crucible/collection-query"
import { cn } from "@/lib/utils"
import { layoutCommitTimeoutMs } from "@/lib/timing"
import {
  supportsNestedViewTransitionGroups,
  withViewTransition,
} from "@/lib/view-transitions"

import {
  cellKind,
  columnThresholds,
  fitStyles,
  isResizable,
  tableScope,
} from "./columns"
import type { DataTableColumn } from "./columns"
import {
  MAX_COLUMN_WIDTH,
  MIN_COLUMN_WIDTH,
  moveColumn,
  readableWidth,
  resizeColumns,
} from "./layout"
import type { ResizableWidth, ResolvedColumn } from "./layout"

import { DataTableColumnMenu } from "./column-menu"
import { beginHeaderDrag, canStartHeaderDrag } from "./header-drag"
import type { DragProps } from "./header-drag"
import {
  DataTableColgroup,
  PINNED_PRIMARY_SHARE,
  tableWidthCss,
  viewTransitionCss,
} from "./markup"

export type DataTableSort = {
  active?: string
  direction: SortDirection
  onChange: (field: string, direction: SortDirection) => void
}

type TableLayout<TData> = readonly ResolvedColumn<DataTableColumn<TData>>[]

type DataTableProps<TData> = {
  ariaLabel: string
  layout: TableLayout<TData>
  onLayoutChange?: (
    update: (current: TableLayout<TData>) => TableLayout<TData> | null,
    overflow?: number
  ) => void
  /** Rem by which the columns exceeded the pane when last resized. */
  overflow?: number | undefined
  data: readonly TData[]
  getRowId: (row: TData) => string
  customized?: boolean
  hiddenColumns?: readonly string[]
  primaryMinWidth: number
  rowClassName?: (row: TData) => string | undefined
  before?: ReactNode
  className?: string
  empty?: ReactNode
  sort?: DataTableSort
}

const features = tableFeatures({
  columnOrderingFeature,
  columnVisibilityFeature,
})

export function DataTable<TData extends RowData>({
  ariaLabel,
  layout,
  onLayoutChange,
  overflow,
  data,
  getRowId,
  customized = false,
  hiddenColumns,
  primaryMinWidth,
  rowClassName,
  before,
  className,
  empty,
  sort,
}: DataTableProps<TData>) {
  const scope = tableScope(useId())
  const [menuOpen, setMenuOpen] = useState(false)
  const tableRef = useRef<HTMLTableElement>(null)

  const columnDefs = useMemo<ColumnDef<typeof features, TData>[]>(
    () =>
      layout.map((column) => ({
        id: column.id,
        header: column.header,
      })),
    [layout]
  )

  const columnOrder = useMemo(() => layout.map((column) => column.id), [layout])
  const columnVisibility = useMemo(
    () =>
      Object.fromEntries(
        layout.map((column) => [
          column.id,
          !column.hidden && !hiddenColumns?.includes(column.id),
        ])
      ),
    [layout, hiddenColumns]
  )

  const table = useTable({
    features,
    columns: columnDefs,
    data,
    getRowId,
    state: { columnOrder, columnVisibility },
  })

  const visible = useMemo(
    () => layout.filter((column) => columnVisibility[column.id]),
    [layout, columnVisibility]
  )

  const widthCss = tableWidthCss(scope, visible, {
    customized,
    overflow,
    primaryMinWidth,
  })
  const css = [
    customized
      ? widthCss
      : [
          fitStyles(scope, columnThresholds(visible, primaryMinWidth)),
          widthCss,
        ].join("\n"),
    viewTransitionCss(scope, visible),
  ].join("\n")

  function clearInlineWidths() {
    const element = tableRef.current
    if (!element) return
    for (const name of Array.from(element.style)) {
      if (name.startsWith("--col-")) element.style.removeProperty(name)
    }
    element.style.removeProperty("min-width")
    if (!customized) element.removeAttribute("data-customized")
  }

  useLayoutEffect(clearInlineWidths, [widthCss])

  const commit = useRef<(() => void) | undefined>(undefined)
  const resized = useRef<string>(undefined)
  useLayoutEffect(() => {
    commit.current?.()
    const id = resized.current
    resized.current = undefined
    if (id) revealColumnEnd(tableRef.current, id)
  }, [layout])

  useEffect(() => () => commit.current?.(), [])

  function animateLayoutChange(
    update: (current: TableLayout<TData>) => TableLayout<TData> | null
  ) {
    if (!onLayoutChange) return
    const next = update(layout)
    const unchanged = next
      ? next.length === layout.length &&
        next.every((column, index) => column === layout[index])
      : !customized
    if (unchanged) {
      onLayoutChange(update)
      return
    }
    const container = tableRef.current?.parentElement ?? null
    commit.current?.()
    const committed = new Promise<void>((resolve) => {
      const timer = setTimeout(done, layoutCommitTimeoutMs)
      function done() {
        clearTimeout(timer)
        if (commit.current === done) commit.current = undefined
        resolve()
      }
      commit.current = done
    })
    withViewTransition(container, () => onLayoutChange(update), {
      animate: () =>
        supportsNestedViewTransitionGroups() ||
        !container ||
        container.scrollWidth <= container.clientWidth,
      committed: () => committed,
    })
  }

  const menuChange =
    onLayoutChange && visible.some((column) => column.kind === "action")
      ? animateLayoutChange
      : undefined
  const primary = visible.find((column) => column.primary)

  const width = (columnId: string) =>
    tableRef.current
      ?.querySelector(`th[data-column="${columnId}"]`)
      ?.getBoundingClientRect().width

  function startResize(): ResizeSession | undefined {
    const element = tableRef.current
    if (!element || !primary) return undefined
    const rem = rootFontSize()
    const session: ResizeSession = {
      action: 0,
      columns: [],
      pane: (element.parentElement?.clientWidth ?? 0) / rem,
      unfitted: [],
    }
    for (const column of visible) {
      if (!isResizable(column)) {
        session.action += column.width ?? 0
        element.style.setProperty(`--col-${column.id}`, "auto")
        continue
      }
      const px = width(column.id)
      if (!px) {
        session.unfitted.push(column.id)
        continue
      }
      const size = Math.floor((px / rem) * 100 + 1e-6) / 100
      session.columns.push({
        floor: readableWidth({ ...column, width: size }, primaryMinWidth),
        id: column.id,
        sized: column.sized,
        width: size,
      })
    }
    if (session.columns.length === 0) return undefined
    // Pins the first and last columns from the first drag on.
    element.setAttribute("data-customized", "true")
    return session
  }

  /** The width in rem that shows a column's header and loaded cells in full. */
  function contentWidth(columnId: string) {
    const element = tableRef.current
    const container = element?.parentElement
    if (!element || !container) return undefined
    const { cssText } = element.style
    const { scrollLeft } = container
    for (const column of visible)
      element.style.setProperty(`--col-${column.id}`, "auto")
    element.style.tableLayout = "auto"
    element.style.width = "max-content"
    element.style.minWidth = "0"
    const px = width(columnId)
    element.style.cssText = cssText
    container.scrollLeft = scrollLeft
    return px ? Math.ceil((px / rootFontSize()) * 100) / 100 : undefined
  }

  function applyResize(session: ResizeSession, id: string, rem: number) {
    const min = id === primary?.id ? primaryMinWidth : MIN_COLUMN_WIDTH
    const widths = resizeColumns(
      session.columns,
      id,
      Math.min(MAX_COLUMN_WIDTH, Math.max(min, rem)),
      session.pane - session.action
    )
    let total = session.action
    for (const [columnId, value] of Object.entries(widths)) {
      widths[columnId] = Math.floor(value * 100 + 1e-6) / 100
      total += widths[columnId]
      tableRef.current?.style.setProperty(
        `--col-${columnId}`,
        `${widths[columnId]}rem`
      )
    }
    total = Math.round(total * 100) / 100
    tableRef.current?.style.setProperty("min-width", `${total}rem`)
    // Rounding each width down can leave a sliver of the pane unused.
    const excess = Math.round((total - session.pane) * 100) / 100
    return { overflow: Math.abs(excess) < 0.15 ? 0 : excess, widths }
  }

  function saveResize(
    column: ResolvedColumn<DataTableColumn<TData>>,
    rem: number | undefined,
    started: ResizeSession | undefined
  ) {
    const size =
      rem ??
      Math.min(
        contentWidth(column.id) ?? column.defaultWidth ?? primaryMinWidth,
        column.primary ? primaryMaxRem() : MAX_COLUMN_WIDTH
      )
    const session = started ?? startResize()
    if (!session) {
      clearInlineWidths()
      onLayoutChange?.(
        (current) =>
          current.map((item) =>
            item.id === column.id ? { ...item, sized: true, width: size } : item
          ),
        customized ? 0 : undefined
      )
      return
    }
    const { overflow: nextOverflow, widths } = applyResize(
      session,
      column.id,
      size
    )
    if (!column.primary) resized.current = column.id
    onLayoutChange?.(
      (current) =>
        current.map((item) => {
          if (session.unfitted.includes(item.id))
            return { ...item, hidden: true }
          const next = widths[item.id]
          if (next === undefined) return item
          return {
            ...item,
            sized: item.sized || item.id === column.id,
            width: next,
          }
        }),
      nextOverflow
    )
  }

  function primaryMaxRem() {
    const pane =
      (tableRef.current?.parentElement?.clientWidth ?? 0) / rootFontSize()
    const others = visible
      .filter((column) => !column.primary)
      .reduce(
        (total, column) =>
          total +
          (column.kind === "action"
            ? (column.width ?? 0)
            : readableWidth(column, primaryMinWidth)),
        0
      )
    const container = tableRef.current?.parentElement
    const scrolls = container && container.scrollWidth > container.clientWidth
    return Math.max(
      primaryMinWidth,
      (pane * PINNED_PRIMARY_SHARE) / 100,
      scrolls ? 0 : pane - others
    )
  }

  const showEmpty = data.length === 0 && Boolean(empty)

  const reorderable = visible
    .filter((column) => !column.primary && column.kind !== "action")
    .map((column) => column.id)

  return (
    <Table
      aria-label={ariaLabel}
      before={
        <>
          {before}
          <style>{css}</style>
        </>
      }
      className={cn("data-table table-fixed", className)}
      data-customized={customized || undefined}
      data-empty={showEmpty || undefined}
      data-table-scope={scope}
      ref={tableRef}
    >
      <DataTableColgroup
        columns={visible}
        padding={showEmpty ? visible.length : 0}
      />
      <TableHeader>
        <TableRow>
          {visible.map((column) => (
            <HeaderCell
              key={column.id}
              column={column}
              drag={
                onLayoutChange && reorderable.includes(column.id)
                  ? {
                      ids: reorderable,
                      onMove: (id, targetId, side) =>
                        onLayoutChange((current) =>
                          moveColumn(current, id, targetId, side)
                        ),
                    }
                  : undefined
              }
              resize={
                onLayoutChange && primary && isResizable(column)
                  ? {
                      apply: (session, rem) =>
                        void applyResize(session, column.id, rem),
                      maxRem: column.primary ? primaryMaxRem : undefined,
                      onCancel: clearInlineWidths,
                      onSave: (rem, session) =>
                        saveResize(column, rem, session),
                      primaryMinWidth,
                      scope,
                      start: startResize,
                      table: tableRef,
                    }
                  : undefined
              }
              menu={
                menuChange && column.kind === "action" ? (
                  <DataTableColumnMenu
                    layout={layout}
                    omitted={hiddenColumns}
                    onChange={menuChange}
                    onOpenChange={setMenuOpen}
                    open={menuOpen}
                  />
                ) : undefined
              }
              onContextMenu={
                menuChange
                  ? (event) => {
                      event.preventDefault()
                      setMenuOpen(true)
                    }
                  : undefined
              }
              sort={sort}
            />
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {showEmpty ? (
          <TableRow className="hover:bg-transparent">
            <TableCell
              className="p-0 whitespace-normal"
              colSpan={visible.length}
            >
              <div className="data-table-empty">{empty}</div>
            </TableCell>
          </TableRow>
        ) : null}
        {table.getRowModel().rows.map((row) => (
          <DataTableRow
            key={row.id}
            className={rowClassName?.(row.original)}
            columns={visible}
            row={row.original}
          />
        ))}
      </TableBody>
    </Table>
  )
}

type ResizeSession = {
  action: number
  /** The widths a resize starts from, in rem and display order. */
  columns: ResizableWidth[]
  pane: number
  /** Columns the fit rules had dropped, saved as hidden. */
  unfitted: string[]
}

type ResizeProps = {
  apply: (session: ResizeSession, rem: number) => void
  maxRem?: (() => number) | undefined
  onCancel: () => void
  onSave: (rem: number | undefined, session: ResizeSession | undefined) => void
  primaryMinWidth: number
  scope: string
  start: () => ResizeSession | undefined
  table: RefObject<HTMLTableElement | null>
}

function rootFontSize() {
  return parseFloat(getComputedStyle(document.documentElement).fontSize)
}

/** Scrolls a column widened past the pane back until its handle is in reach. */
function revealColumnEnd(table: HTMLTableElement | null, id: string) {
  const container = table?.parentElement
  const cell = table?.querySelector(`th[data-column="${id}"]`)
  if (!container || !cell) return
  const pinned =
    table.querySelector("th[data-action]")?.getBoundingClientRect().width ?? 0
  const hidden =
    cell.getBoundingClientRect().right -
    (container.getBoundingClientRect().right - pinned)
  if (hidden > 0 && container.scrollWidth > container.clientWidth)
    container.scrollLeft += hidden
}

function HeaderCell<TData extends RowData>({
  column,
  drag,
  menu,
  onContextMenu,
  resize,
  sort,
}: {
  column: DataTableColumn<TData>
  drag?: DragProps | undefined
  menu?: ReactNode
  onContextMenu?: MouseEventHandler<HTMLTableCellElement> | undefined
  resize?: ResizeProps | undefined
  sort?: DataTableSort
}) {
  const cell = useRef<HTMLTableCellElement>(null)
  const stopDrag = useRef<(() => void) | undefined>(undefined)
  useEffect(() => () => stopDrag.current?.(), [])
  const kind = cellKind(column.kind)
  const dataProps = {
    "data-action": column.kind === "action" || undefined,
    "data-column": column.id,
    "data-label": column.header,
    "data-primary": column.primary || undefined,
    id: resize ? `${resize.scope}-${column.id}` : undefined,
    onContextMenu,
    onPointerDown: drag
      ? (event: ReactPointerEvent<HTMLTableCellElement>) => {
          if (!canStartHeaderDrag(event) || !cell.current) return
          stopDrag.current?.()
          stopDrag.current = beginHeaderDrag(
            event,
            cell.current,
            column.id,
            drag
          )
        }
      : undefined,
    ref: cell,
  }
  const handle = resize ? (
    <ColumnResizeHandle cell={cell} column={column} resize={resize} />
  ) : null
  const className = cn(resize && "relative", column.className)
  if (column.sortField && sort) {
    return (
      <SortableTableHead
        active={sort.active === column.sortField}
        className={className}
        direction={sort.direction}
        field={column.sortField}
        kind={kind}
        label={column.header}
        onChange={sort.onChange}
        preferredDirection={defaultSortDirection(column.sortField)}
        {...dataProps}
      >
        {handle}
      </SortableTableHead>
    )
  }
  return (
    <TableHead className={className} kind={kind} {...dataProps}>
      {column.kind === "action" ? (
        <>
          <span className="sr-only">{column.header}</span>
          {menu}
        </>
      ) : (
        column.header
      )}
      {handle}
    </TableHead>
  )
}

function ColumnResizeHandle<TData>({
  cell,
  column,
  resize,
}: {
  cell: RefObject<HTMLTableCellElement | null>
  column: DataTableColumn<TData>
  resize: ResizeProps
}) {
  const variable = `--col-${column.id}`
  const keyboard = useRef(false)
  const committed = useRef(false)
  const session = useRef<ResizeSession>(undefined)
  const pending = useRef<{ rem: number | undefined }>(undefined)

  function save(rem: number | undefined) {
    committed.current = true
    const started = session.current
    session.current = undefined
    resize.onSave(rem, started)
  }

  function flush() {
    keyboard.current = false
    const next = pending.current
    pending.current = undefined
    if (next) save(next.rem)
  }

  return (
    <span
      className="contents"
      onKeyDownCapture={() => {
        keyboard.current = true
      }}
      onLostPointerCapture={() => {
        if (!committed.current) {
          session.current = undefined
          resize.onCancel()
        }
        committed.current = false
      }}
    >
      <WindowSplitter
        className="data-table-splitter"
        controls={`${resize.scope}-${column.id}`}
        label={`Resize ${column.header} column`}
        maxPx={() =>
          Math.min(MAX_COLUMN_WIDTH, resize.maxRem?.() ?? MAX_COLUMN_WIDTH) *
          rootFontSize()
        }
        minRem={column.primary ? resize.primaryMinWidth : undefined}
        minToken="--spacing-column-min"
        name="data-table-column"
        onBlur={flush}
        onDragStart={() => {
          committed.current = false
          session.current = resize.start()
        }}
        onKeyUp={flush}
        onMove={(rem) => {
          if (session.current) resize.apply(session.current, rem)
        }}
        onResize={(rem) => {
          if (!keyboard.current) {
            save(rem)
            return
          }
          session.current ??= resize.start()
          if (session.current && rem !== undefined)
            resize.apply(session.current, rem)
          pending.current = { rem }
        }}
        pane={() => cell.current}
        side="start"
        target={() => resize.table.current}
        variable={variable}
      />
    </span>
  )
}

type RowColumns<TData> = readonly DataTableColumn<TData>[]

function sameColumns<TData>(a: RowColumns<TData>, b: RowColumns<TData>) {
  return (
    a.length === b.length &&
    a.every((column, index) => {
      const other = b[index]
      return (
        other !== undefined &&
        column.id === other.id &&
        column.cell === other.cell &&
        column.className === other.className &&
        column.header === other.header &&
        column.kind === other.kind
      )
    })
  )
}

const DataTableRow = memo(
  function DataTableRowImpl<TData extends RowData>({
    className,
    columns,
    row,
  }: {
    className?: string
    columns: RowColumns<TData>
    row: TData
  }) {
    return (
      <TableRow className={className}>
        {columns.map((column) => (
          <TableCell
            key={column.id}
            className={column.className}
            data-action={column.kind === "action" || undefined}
            data-column={column.id}
            data-label={column.header}
            data-primary={column.primary || undefined}
            kind={cellKind(column.kind)}
          >
            {column.cell(row)}
          </TableCell>
        ))}
      </TableRow>
    )
  },
  (previous, next) =>
    previous.className === next.className &&
    previous.row === next.row &&
    sameColumns(previous.columns, next.columns)
) as <TData extends RowData>(props: {
  className?: string
  columns: RowColumns<TData>
  row: TData
}) => ReactNode
