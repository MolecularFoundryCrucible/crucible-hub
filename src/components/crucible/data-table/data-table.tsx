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
import type { SortDirection } from "@/data/crucible/collection-query"
import { cn } from "@/lib/utils"

import {
  cellKind,
  columnThresholds,
  fitStyles,
  isResizable,
  tableScope,
} from "./columns"
import type { DataTableColumn } from "./columns"
import { MAX_COLUMN_WIDTH, MIN_COLUMN_WIDTH, moveColumn } from "./layout"
import type { ResolvedColumn } from "./layout"
import { DataTableColumnMenu } from "./column-menu"
import { DataTableColgroup, tableWidthCss } from "./markup"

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
    update: (current: TableLayout<TData>) => TableLayout<TData> | null
  ) => void
  data: readonly TData[]
  getRowId: (row: TData) => string
  customized?: boolean
  hiddenColumns?: readonly string[]
  primaryMinWidth: number
  rowClassName?: (row: TData) => string | undefined
  before?: ReactNode
  className?: string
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
  data,
  getRowId,
  customized = false,
  hiddenColumns,
  primaryMinWidth,
  rowClassName,
  before,
  className,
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
    primaryMinWidth,
  })
  const css = customized
    ? widthCss
    : [
        fitStyles(scope, columnThresholds(visible, primaryMinWidth)),
        widthCss,
      ].join("\n")

  function clearInlineWidths() {
    const element = tableRef.current
    if (!element) return
    for (const name of Array.from(element.style)) {
      if (name.startsWith("--col-")) element.style.removeProperty(name)
    }
    element.style.removeProperty("min-width")
  }

  useLayoutEffect(clearInlineWidths, [widthCss])

  const menuChange = visible.some((column) => column.kind === "action")
    ? onLayoutChange
    : undefined
  const primary = visible.find((column) => column.primary)

  function freezeWidths(): FrozenWidths | undefined {
    const element = tableRef.current
    if (!element || !primary || primary.width !== undefined) return undefined
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const widths: Record<string, number> = {}
    const unfitted: string[] = []
    let total = 0
    for (const column of visible) {
      if (!isResizable(column)) {
        element.style.setProperty(`--col-${column.id}`, "auto")
        const actionPx = element
          .querySelector(`th[data-column="${column.id}"]`)
          ?.getBoundingClientRect().width
        total += (actionPx ?? 0) / rem
        continue
      }
      const px = element
        .querySelector(`th[data-column="${column.id}"]`)
        ?.getBoundingClientRect().width
      if (!px) {
        unfitted.push(column.id)
        continue
      }
      const width = Math.floor((px / rem) * 100 + 1e-6) / 100
      widths[column.id] = width
      total += width
      element.style.setProperty(`--col-${column.id}`, `${width}rem`)
    }
    if (!customized)
      element.style.minWidth = `${Math.round(total * 100) / 100}rem`
    return { unfitted, widths }
  }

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
      data-table-scope={scope}
      ref={tableRef}
    >
      <DataTableColgroup columns={visible} />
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
                      freeze: freezeWidths,
                      onCancel: clearInlineWidths,
                      onSave: (rem, frozen) =>
                        onLayoutChange((current) =>
                          current.map((item) => {
                            if (frozen?.unfitted.includes(item.id))
                              return { ...item, hidden: true }
                            const width =
                              item.id === column.id
                                ? rem
                                : frozen?.widths[item.id]
                            if (item.id !== column.id && width === undefined)
                              return item
                            return {
                              ...item,
                              width:
                                width === undefined
                                  ? undefined
                                  : Math.min(
                                      MAX_COLUMN_WIDTH,
                                      Math.max(MIN_COLUMN_WIDTH, width)
                                    ),
                            }
                          })
                        ),
                      primaryMinWidth,
                      scope,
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

type FrozenWidths = { unfitted: string[]; widths: Record<string, number> }

type ResizeProps = {
  freeze: () => FrozenWidths | undefined
  onCancel: () => void
  onSave: (rem: number | undefined, frozen: FrozenWidths | undefined) => void
  primaryMinWidth: number
  scope: string
  table: RefObject<HTMLTableElement | null>
}

type DropSide = "before" | "after"

type DragProps = {
  ids: readonly string[]
  onMove: (id: string, targetId: string, side: DropSide) => void
}

const DRAG_THRESHOLD = 4

function beginHeaderDrag(
  event: ReactPointerEvent<HTMLTableCellElement>,
  th: HTMLTableCellElement,
  id: string,
  drag: DragProps
): () => void {
  const { pointerId, clientX: startX } = event
  const bounds = new Map<string, { left: number; right: number }>()
  const header = (columnId: string) =>
    th.parentElement?.querySelector<HTMLElement>(
      `th[data-column="${columnId}"]`
    )
  let active = false
  let cancelled = false
  let done = false
  let target: { id: string; side: DropSide } | undefined

  function mark(next: typeof target) {
    if (next?.id === target?.id && next?.side === target?.side) return
    if (target) header(target.id)?.removeAttribute("data-drop")
    target = next
    if (next) header(next.id)?.setAttribute("data-drop", next.side)
  }

  function clearVisuals() {
    mark(undefined)
    th.removeAttribute("data-column-dragging")
    th.style.removeProperty("transform")
  }

  function locate(x: number): typeof target {
    const others = drag.ids.filter((other) => other !== id)
    const middle = (other: string) => {
      const box = bounds.get(other)
      return box ? (box.left + box.right) / 2 : 0
    }
    const next = others.find((other) => middle(other) > x)
    const last = others.at(-1)
    const candidate = next
      ? { id: next, side: "before" as const }
      : last
        ? { id: last, side: "after" as const }
        : undefined
    if (!candidate) return undefined
    const insertion =
      drag.ids.indexOf(candidate.id) + (candidate.side === "after" ? 1 : 0)
    const from = drag.ids.indexOf(id)
    return insertion === from || insertion === from + 1 ? undefined : candidate
  }

  function move(moved: PointerEvent) {
    if (moved.pointerId !== pointerId || cancelled) return
    const delta = moved.clientX - startX
    if (!active) {
      if (Math.abs(delta) < DRAG_THRESHOLD) return
      active = true
      for (const columnId of drag.ids) {
        const box = header(columnId)?.getBoundingClientRect()
        if (box) bounds.set(columnId, { left: box.left, right: box.right })
      }
      th.setAttribute("data-column-dragging", "")
      th.setPointerCapture(pointerId)
      th.addEventListener("lostpointercapture", lost)
    }
    const own = bounds.get(id)
    const boxes = [...bounds.values()]
    const shift = own
      ? Math.min(
          Math.max(delta, Math.min(...boxes.map((box) => box.left)) - own.left),
          Math.max(...boxes.map((box) => box.right)) - own.right
        )
      : delta
    th.style.transform = `translateX(${shift}px)`
    mark(locate(moved.clientX))
  }

  function swallowClick(click: MouseEvent) {
    click.stopPropagation()
    click.preventDefault()
  }

  function finish(commit: boolean) {
    if (done) return
    done = true
    window.removeEventListener("pointermove", move)
    window.removeEventListener("pointerup", up)
    window.removeEventListener("pointercancel", cancel)
    window.removeEventListener("keydown", key)
    th.removeEventListener("lostpointercapture", lost)
    const result = commit && !cancelled ? target : undefined
    clearVisuals()
    if (!active) return
    window.addEventListener("click", swallowClick, true)
    setTimeout(() => window.removeEventListener("click", swallowClick, true), 0)
    if (result) drag.onMove(id, result.id, result.side)
  }

  function up(released: PointerEvent) {
    if (released.pointerId === pointerId) finish(true)
  }
  function cancel(cancelledEvent: PointerEvent) {
    if (cancelledEvent.pointerId === pointerId) finish(false)
  }
  function lost() {
    finish(false)
  }
  function key(pressed: KeyboardEvent) {
    if (pressed.key !== "Escape") return
    if (!active) finish(false)
    else {
      cancelled = true
      clearVisuals()
    }
  }

  window.addEventListener("pointermove", move)
  window.addEventListener("pointerup", up)
  window.addEventListener("pointercancel", cancel)
  window.addEventListener("keydown", key)
  return () => finish(false)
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
    "data-column": column.id,
    "data-label": column.header,
    "data-primary": column.primary || undefined,
    id: resize ? `${resize.scope}-${column.id}` : undefined,
    onContextMenu,
    onPointerDown: drag
      ? (event: ReactPointerEvent<HTMLTableCellElement>) => {
          if (
            event.button !== 0 ||
            event.pointerType === "touch" ||
            (event.target as Element).closest(".window-splitter") ||
            !cell.current
          )
            return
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
  const frozen = useRef<FrozenWidths>(undefined)
  const pending = useRef<{ rem: number | undefined }>(undefined)

  function save(rem: number | undefined) {
    committed.current = true
    const widths = frozen.current
    frozen.current = undefined
    resize.onSave(rem, widths)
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
          frozen.current = undefined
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
          MAX_COLUMN_WIDTH *
          parseFloat(getComputedStyle(document.documentElement).fontSize)
        }
        minRem={column.primary ? resize.primaryMinWidth : undefined}
        minToken="--spacing-column-min"
        name="data-table-column"
        onBlur={flush}
        onDragStart={() => {
          committed.current = false
          frozen.current = resize.freeze()
        }}
        onKeyUp={flush}
        onResize={(rem) => {
          if (keyboard.current && frozen.current === undefined) {
            frozen.current = resize.freeze()
          }
          if (rem === undefined)
            resize.table.current?.style.removeProperty(variable)
          else resize.table.current?.style.setProperty(variable, `${rem}rem`)
          if (keyboard.current) pending.current = { rem }
          else save(rem)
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
