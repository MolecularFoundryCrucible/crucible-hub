import {
  columnOrderingFeature,
  columnVisibilityFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import type { ColumnDef, RowData } from "@tanstack/react-table"
import { memo, useId, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { MouseEventHandler, ReactNode, RefObject } from "react"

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
  isHideable,
  tableScope,
} from "./columns"
import type { DataTableColumn } from "./columns"
import { MAX_COLUMN_WIDTH, MIN_COLUMN_WIDTH } from "./layout"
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

  const widthCss = tableWidthCss(scope, visible)
  const css = [
    fitStyles(scope, columnThresholds(visible, primaryMinWidth)),
    widthCss,
  ].join("\n")

  useLayoutEffect(() => {
    const element = tableRef.current
    if (!element) return
    for (const name of Array.from(element.style)) {
      if (name.startsWith("--col-")) element.style.removeProperty(name)
    }
  }, [widthCss])

  const menuChange = visible.some((column) => column.kind === "action")
    ? onLayoutChange
    : undefined
  const primaryIndex = visible.findIndex((column) => column.primary)
  const primary = visible[primaryIndex]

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
      data-table-scope={scope}
      ref={tableRef}
    >
      <DataTableColgroup columns={visible} />
      <TableHeader>
        <TableRow>
          {visible.map((column, index) => (
            <HeaderCell
              key={column.id}
              column={column}
              resize={
                onLayoutChange && primary && isHideable(column)
                  ? {
                      edge: index > primaryIndex ? "start" : "end",
                      onSave: (rem) =>
                        onLayoutChange((current) =>
                          current.map((item) =>
                            item.id === column.id
                              ? {
                                  ...item,
                                  width:
                                    rem === undefined
                                      ? undefined
                                      : Math.min(
                                          MAX_COLUMN_WIDTH,
                                          Math.max(MIN_COLUMN_WIDTH, rem)
                                        ),
                                }
                              : item
                          )
                        ),
                      primaryId: primary.id,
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

type ResizeProps = {
  edge: "start" | "end"
  onSave: (rem: number | undefined) => void
  primaryId: string
  primaryMinWidth: number
  scope: string
  table: RefObject<HTMLTableElement | null>
}

function HeaderCell<TData extends RowData>({
  column,
  menu,
  onContextMenu,
  resize,
  sort,
}: {
  column: DataTableColumn<TData>
  menu?: ReactNode
  onContextMenu?: MouseEventHandler<HTMLTableCellElement> | undefined
  resize?: ResizeProps | undefined
  sort?: DataTableSort
}) {
  const cell = useRef<HTMLTableCellElement>(null)
  const kind = cellKind(column.kind)
  const dataProps = {
    "data-column": column.id,
    "data-label": column.header,
    id: resize ? `${resize.scope}-${column.id}` : undefined,
    onContextMenu,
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
  const pending = useRef<{ rem: number | undefined }>(undefined)

  function flush() {
    keyboard.current = false
    const next = pending.current
    pending.current = undefined
    if (next) resize.onSave(next.rem)
  }

  return (
    <span
      className="contents"
      onKeyDownCapture={() => {
        keyboard.current = true
      }}
    >
      <WindowSplitter
        className={cn(
          "data-table-splitter",
          resize.edge === "start"
            ? "data-table-splitter-start"
            : "data-table-splitter-end"
        )}
        controls={`${resize.scope}-${column.id}`}
        label={`Resize ${column.header} column`}
        maxPx={(holder) => {
          const rem = parseFloat(
            getComputedStyle(document.documentElement).fontSize
          )
          const primaryCell = holder.querySelector(
            `th[data-column="${resize.primaryId}"]`
          )
          const room =
            (cell.current?.getBoundingClientRect().width ?? 0) +
            (primaryCell?.getBoundingClientRect().width ?? 0) -
            resize.primaryMinWidth * rem
          return Math.min(
            MAX_COLUMN_WIDTH * rem,
            (Math.floor((room / rem) * 100) / 100) * rem
          )
        }}
        minToken="--spacing-column-min"
        name="data-table-column"
        onBlur={flush}
        onKeyUp={flush}
        onResize={(rem) => {
          if (rem === undefined)
            resize.table.current?.style.removeProperty(variable)
          else resize.table.current?.style.setProperty(variable, `${rem}rem`)
          if (keyboard.current) pending.current = { rem }
          else resize.onSave(rem)
        }}
        pane={() => cell.current}
        side={resize.edge === "start" ? "end" : "start"}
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
