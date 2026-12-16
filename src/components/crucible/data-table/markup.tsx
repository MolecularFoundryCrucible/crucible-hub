import type { CSSProperties } from "react"

import type { ResolvedColumn } from "./layout"
import { tableScope } from "./columns"
import type { DataTableColumnLayout } from "./columns"

type LayoutColumn = ResolvedColumn<DataTableColumnLayout>

function visibleColumns<TColumn extends Pick<LayoutColumn, "hidden">>(
  columns: readonly TColumn[]
) {
  return columns.filter((column) => !column.hidden)
}

export function tableWidthCss(
  scope: string,
  columns: readonly LayoutColumn[]
): string {
  const declarations = visibleColumns(columns)
    .filter((column) => !column.primary && column.width !== undefined)
    .map((column) => `--col-${column.id}: ${column.width}rem;`)
  if (declarations.length === 0) return ""
  return `[data-table-scope="${tableScope(scope)}"] { ${declarations.join(" ")} }`
}

export function DataTableColgroup({
  columns,
}: {
  columns: readonly LayoutColumn[]
}) {
  return (
    <colgroup>
      {visibleColumns(columns).map((column) => (
        <col
          data-column={column.id}
          key={column.id}
          style={
            {
              "--data-table-column-width":
                column.primary || column.width === undefined
                  ? undefined
                  : `var(--col-${column.id})`,
            } as CSSProperties
          }
        />
      ))}
    </colgroup>
  )
}
