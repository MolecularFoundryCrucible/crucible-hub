import type { CSSProperties } from "react"

import type { ResolvedColumn } from "./layout"
import { CARD_BREAKPOINT, tableScope } from "./columns"
import type { DataTableColumnLayout } from "./columns"

type LayoutColumn = ResolvedColumn<DataTableColumnLayout>

/** The largest share of the pane, in percent, a customized table's pinned
    primary column takes, so a narrow pane leaves room to scroll the rest. */
export const PINNED_PRIMARY_SHARE = 40

function visibleColumns<TColumn extends Pick<LayoutColumn, "hidden">>(
  columns: readonly TColumn[]
) {
  return columns.filter((column) => !column.hidden)
}

export function tableWidthCss(
  scope: string,
  columns: readonly LayoutColumn[],
  {
    customized = false,
    primaryMinWidth = 0,
  }: { customized?: boolean; primaryMinWidth?: number } = {}
): string {
  const selector = `[data-table-scope="${tableScope(scope)}"]`
  const visible = visibleColumns(columns)
  const rules: string[] = []
  const declarations = visible
    .filter((column) => column.width !== undefined)
    .map((column) =>
      customized && column.primary
        ? `--col-${column.id}: min(${column.width}rem, max(${primaryMinWidth}rem, ${PINNED_PRIMARY_SHARE}cqi));`
        : `--col-${column.id}: ${column.width}rem;`
    )
  if (declarations.length > 0) {
    rules.push(`${selector} { ${declarations.join(" ")} }`)
  }
  if (customized) {
    const terms = visible.map((column) => {
      if (column.kind === "action") return `${column.width ?? 0}rem`
      const fallback = column.primary ? primaryMinWidth : (column.width ?? 0)
      return `var(--col-${column.id}, ${fallback}rem)`
    })
    rules.push(
      `@container (width >= ${CARD_BREAKPOINT}rem) { ${selector} { min-width: calc(${terms.join(" + ")}) } }`
    )
  }
  return rules.join("\n")
}

export function viewTransitionCss(
  scope: string,
  columns: readonly LayoutColumn[]
): string {
  const safeScope = tableScope(scope)
  const container = `[data-view-transition]:has(> [data-table-scope="${safeScope}"])`
  const headers = visibleColumns(columns).map(
    (column) =>
      `${container} th[data-column="${column.id}"] { view-transition-name: ${safeScope}-${tableScope(column.id)}; view-transition-class: data-table-column; view-transition-group: nearest; }`
  )
  return [
    `${container} { view-transition-name: ${safeScope}-table; view-transition-class: data-table-column; view-transition-group: contain; }`,
    ...headers,
  ].join("\n")
}

export function DataTableColgroup({
  columns,
  padding = 0,
}: {
  columns: readonly LayoutColumn[]
  padding?: number
}) {
  const visible = visibleColumns(columns)
  const primaryFixed = visible.some(
    (column) => column.primary && column.width !== undefined
  )
  const widthOf = (column: LayoutColumn) => {
    if (column.primary) return `var(--col-${column.id}, auto)`
    if (column.kind === "action" && primaryFixed) return "auto"
    return column.width === undefined ? undefined : `var(--col-${column.id})`
  }
  return (
    <colgroup>
      {visible.map((column) => (
        <col
          data-column={column.id}
          key={column.id}
          style={
            { "--data-table-column-width": widthOf(column) } as CSSProperties
          }
        />
      ))}
      {Array.from({ length: padding }, (_, index) => (
        <col
          key={index}
          style={{ "--data-table-column-width": "0px" } as CSSProperties}
        />
      ))}
    </colgroup>
  )
}
