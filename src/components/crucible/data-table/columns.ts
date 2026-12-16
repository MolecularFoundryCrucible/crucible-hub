import type { ReactNode } from "react"

import type { TableColumnKind } from "@/components/ui/table"

export type DataTableColumnKind =
  "name" | "text" | "person" | "date" | "status" | "numeric" | "action"

export type DataTableColumn<TData> = {
  id: string
  header: string
  kind: DataTableColumnKind
  cell: (row: TData) => ReactNode
  width?: number
  priority?: number
  primary?: true
  sortField?: string
  className?: string
}

export type DataTableColumnLayout = Omit<DataTableColumn<never>, "cell">

const KIND_WIDTHS: Record<DataTableColumnKind, number> = {
  name: 15,
  text: 9,
  person: 10,
  date: 10.5,
  status: 7,
  numeric: 6,
  action: 3,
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

export function cellKind(kind: DataTableColumnKind): TableColumnKind {
  return CELL_KINDS[kind]
}

export function columnWidth(column: DataTableColumnLayout): number | undefined {
  if (column.primary) return undefined
  return column.width ?? KIND_WIDTHS[column.kind]
}

export function columnThresholds(
  columns: readonly DataTableColumnLayout[],
  primaryMinWidth: number
): Record<string, number> {
  const ranked = columns
    .filter((column) => !column.primary)
    .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
  const thresholds: Record<string, number> = {}
  let total = primaryMinWidth
  for (const column of ranked) {
    total += columnWidth(column) ?? 0
    thresholds[column.id] = total
  }
  return thresholds
}

export function fitStyles(
  scope: string,
  thresholds: Record<string, number>,
  cardBreakpoint = 26
): string {
  const safeScope = scope.replace(/[^A-Za-z0-9_-]/g, "-")
  return Object.entries(thresholds)
    .filter(([, threshold]) => threshold > cardBreakpoint)
    .map(
      ([id, threshold]) =>
        `@container (${cardBreakpoint}rem <= width < ${threshold}rem) { [data-table-scope="${safeScope}"] [data-column="${id}"] { display: none } }`
    )
    .join("\n")
}
