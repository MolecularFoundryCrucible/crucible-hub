import {
  columnOrderingFeature,
  columnVisibilityFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import type { ColumnDef, RowData } from "@tanstack/react-table"
import { memo, useId, useMemo } from "react"
import type { CSSProperties, ReactNode } from "react"

import { SortableTableHead } from "@/components/crucible/sortable-table-head"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { TableColumnKind } from "@/components/ui/table"
import type { SortDirection } from "@/data/crucible/collection-query"
import { cn } from "@/lib/utils"

import { columnThresholds, columnWidth, fitStyles } from "./columns"
import type { DataTableColumn, DataTableColumnKind } from "./columns"

export type DataTableSort = {
  active?: string
  direction: SortDirection
  onChange: (field: string, direction: SortDirection) => void
}

type DataTableProps<TData> = {
  ariaLabel: string
  columns: readonly DataTableColumn<TData>[]
  data: readonly TData[]
  getRowId: (row: TData) => string
  hiddenColumns?: readonly string[]
  primaryMinWidth: number
  rowClassName?: (row: TData) => string | undefined
  before?: ReactNode
  className?: string
  sort?: DataTableSort
}

const CELL_KINDS: Record<DataTableColumnKind, TableColumnKind> = {
  name: "text",
  text: "text",
  person: "text",
  status: "text",
  date: "date",
  numeric: "numeric",
  action: "action",
}

const features = tableFeatures({
  columnVisibilityFeature,
  columnOrderingFeature,
  rowSortingFeature,
})

export function DataTable<TData extends RowData>({
  ariaLabel,
  columns,
  data,
  getRowId,
  hiddenColumns,
  primaryMinWidth,
  rowClassName,
  before,
  className,
  sort,
}: DataTableProps<TData>) {
  const scope = useId().replace(/[^A-Za-z0-9_-]/g, "-")

  const columnDefs = useMemo<ColumnDef<typeof features, TData>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        meta: column,
      })),
    [columns]
  )

  const columnVisibility = useMemo(
    () => Object.fromEntries((hiddenColumns ?? []).map((id) => [id, false])),
    [hiddenColumns]
  )

  const table = useTable({
    features,
    columns: columnDefs,
    data,
    getRowId,
    manualSorting: true,
    state: { columnVisibility },
  })

  const visible = useMemo(
    () => columns.filter((column) => columnVisibility[column.id] !== false),
    [columns, columnVisibility]
  )

  const css = fitStyles(scope, columnThresholds(visible, primaryMinWidth))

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
    >
      <colgroup>
        {visible.map((column) => {
          const width = columnWidth(column)
          return (
            <col
              data-column={column.id}
              key={column.id}
              style={
                {
                  "--data-table-column-width":
                    width === undefined ? undefined : `${width}rem`,
                } as CSSProperties
              }
            />
          )
        })}
      </colgroup>
      <TableHeader>
        <TableRow>
          {visible.map((column) => (
            <HeaderCell key={column.id} column={column} sort={sort} />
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

function HeaderCell<TData extends RowData>({
  column,
  sort,
}: {
  column: DataTableColumn<TData>
  sort?: DataTableSort
}) {
  const kind = CELL_KINDS[column.kind]
  const dataProps = { "data-column": column.id, "data-label": column.header }
  if (column.sortField && sort) {
    return (
      <SortableTableHead
        active={sort.active === column.sortField}
        className={column.className}
        direction={sort.direction}
        field={column.sortField}
        kind={kind}
        label={column.header}
        onChange={sort.onChange}
        {...dataProps}
      />
    )
  }
  return (
    <TableHead className={column.className} kind={kind} {...dataProps}>
      {column.kind === "action" ? (
        <span className="sr-only">{column.header}</span>
      ) : (
        column.header
      )}
    </TableHead>
  )
}

const DataTableRow = memo(function DataTableRowImpl<TData extends RowData>({
  className,
  columns,
  row,
}: {
  className?: string
  columns: readonly DataTableColumn<TData>[]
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
          kind={CELL_KINDS[column.kind]}
        >
          {column.cell(row)}
        </TableCell>
      ))}
    </TableRow>
  )
}) as <TData extends RowData>(props: {
  className?: string
  columns: readonly DataTableColumn<TData>[]
  row: TData
}) => ReactNode
