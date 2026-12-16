import type { ReactNode } from "react"

import type { TableColumnKind } from "@/components/ui/table"

export type DataTableColumnKind =
  "name" | "text" | "person" | "date" | "status" | "numeric" | "action"

type DataTableColumnBase = {
  id: string
  header: string
  kind: DataTableColumnKind
  width?: number
  sortField?: string
  className?: string
  defaultHidden?: true
}

export type DataTableColumnLayout = DataTableColumnBase &
  ({ primary: true; priority?: never } | { primary?: never; priority: number })

export type DataTableColumn<TData> = DataTableColumnLayout & {
  cell: (row: TData) => ReactNode
}

export const CARD_BREAKPOINT = 26

export function isResizable(column: DataTableColumnLayout): boolean {
  return column.kind !== "action"
}

export function isHideable(column: DataTableColumnLayout): boolean {
  return !column.primary && column.kind !== "action"
}

export function tableScope(id: string): string {
  return id.replace(/[^A-Za-z0-9_-]/g, "-")
}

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
    .filter(
      (column): column is DataTableColumnLayout & { priority: number } =>
        !column.primary
    )
    .sort((a, b) => a.priority - b.priority)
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
  cardBreakpoint = CARD_BREAKPOINT
): string {
  const safeScope = tableScope(scope)
  return Object.entries(thresholds)
    .filter(([, threshold]) => threshold > cardBreakpoint)
    .map(
      ([id, threshold]) =>
        `@container (${cardBreakpoint}rem <= width < ${threshold}rem) { [data-table-scope="${safeScope}"] [data-column="${id}"] { display: none } }`
    )
    .join("\n")
}
