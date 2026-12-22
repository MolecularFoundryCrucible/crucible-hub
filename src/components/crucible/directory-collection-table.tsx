import { useMemo } from "react"
import type { ReactNode } from "react"

import type {
  DataTableColumn,
  DataTableColumnLayout,
} from "@/components/crucible/data-table/columns"
import { DataTable } from "@/components/crucible/data-table/data-table"
import type { DataTableSort } from "@/components/crucible/data-table/data-table"
import { DIRECTORY_PRIMARY_MIN_WIDTH } from "@/components/crucible/data-table/directory-columns"
import { useTableLayout } from "@/components/crucible/data-table/use-table-layout"
import { TableSortControl } from "@/components/crucible/table-sort-control"
import type { TableSortField } from "@/components/crucible/table-sort-control"
import type { SortDirection } from "@/data/crucible/collection-query"
import { useEnteringClassName } from "@/hooks/use-entering-keys"

export function DirectoryCollectionTable<
  TRow extends { unique_id: string },
  TColumnId extends string,
  TSort extends string,
>({
  ariaLabel,
  cells,
  direction,
  empty,
  items,
  layout,
  onSort,
  sort,
  sortFields,
  tableId,
}: {
  ariaLabel: string
  cells: Record<TColumnId, (row: TRow) => ReactNode>
  direction: SortDirection
  empty: ReactNode
  items: readonly TRow[]
  layout: readonly (DataTableColumnLayout & { id: TColumnId })[]
  onSort: (sort: TSort, direction: SortDirection) => void
  sort?: TSort | undefined
  sortFields: readonly TableSortField<TSort>[]
  tableId: string
}) {
  const enterClassName = useEnteringClassName(
    items.map((item) => item.unique_id)
  )
  const columns = useMemo<DataTableColumn<TRow>[]>(
    () => layout.map((column) => ({ ...column, cell: cells[column.id] })),
    [cells, layout]
  )
  const {
    columns: resolved,
    customized,
    overflow,
    save,
  } = useTableLayout(tableId, columns)
  const tableSort = useMemo<DataTableSort>(
    () => ({
      active: sort,
      direction,
      onChange: (field, nextDirection) => {
        const match = sortFields.find((option) => option.field === field)
        if (match) onSort(match.field, nextDirection)
      },
    }),
    [direction, onSort, sort, sortFields]
  )
  return (
    <DataTable
      ariaLabel={ariaLabel}
      before={
        <TableSortControl
          direction={direction}
          fields={sortFields}
          onChange={onSort}
          sort={sort}
        />
      }
      customized={customized}
      data={items}
      empty={empty}
      getRowId={rowId}
      layout={resolved}
      onLayoutChange={save}
      overflow={overflow}
      primaryMinWidth={DIRECTORY_PRIMARY_MIN_WIDTH}
      rowClassName={(row) => enterClassName(row.unique_id)}
      sort={tableSort}
    />
  )
}

function rowId(row: { unique_id: string }) {
  return row.unique_id
}
