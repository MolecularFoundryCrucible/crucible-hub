import type { CSSProperties } from "react"

import { readableWidth } from "./layout"
import type { ResolvedColumn } from "./layout"
import { CARD_BREAKPOINT, tableScope } from "./columns"
import type { DataTableColumnLayout } from "./columns"

type LayoutColumn = ResolvedColumn<DataTableColumnLayout>

/** The largest share of the pane, in percent, a customized table's pinned
    primary column takes when the table scrolls. */
export const PINNED_PRIMARY_SHARE = 40

function visibleColumns<TColumn extends Pick<LayoutColumn, "hidden">>(
  columns: readonly TColumn[]
) {
  return columns.filter((column) => !column.hidden)
}

const round = (value: number) => Math.round(value * 10_000) / 10_000

/**
 * A customized table's column widths. In a pane narrower than the one they
 * were chosen in, the columns give way together down to their readable widths,
 * those the person sized last; in a wider one, the primary column takes the
 * extra room.
 */
function customizedWidths(
  columns: readonly LayoutColumn[],
  primaryMinWidth: number,
  overflow: number
) {
  const sized = columns.map((column) => {
    const width = column.width ?? (column.primary ? primaryMinWidth : 0)
    const flex =
      column.kind === "action"
        ? 0
        : width - readableWidth({ ...column, width }, primaryMinWidth)
    return { column, flex, width }
  })
  const total = sized.reduce((sum, { width }) => sum + width, 0)
  const flexOf = (items: typeof sized) =>
    [false, true].map((chosen) =>
      items
        .filter(({ column }) => column.sized === chosen)
        .reduce((sum, item) => sum + item.flex, 0)
    )
  const flex = flexOf(sized)
  let needed = total - Math.max(overflow, 0)
  const squeezes = flex.map((most) => {
    const squeeze = `clamp(0rem, ${round(needed)}rem - 100cqi, ${round(most)}rem)`
    needed -= most
    return squeeze
  })
  const fitted = (items: typeof sized) => {
    const width = items.reduce((sum, item) => sum + item.width, 0)
    return flexOf(items).reduce(
      (css, part, index) =>
        part > 0
          ? `${css} - ${squeezes[index]} * ${round(part / (flex[index] ?? part))}`
          : css,
      `${round(width)}rem`
    )
  }
  return sized
    .filter(({ column }) => column.width !== undefined)
    .map((item) => {
      const { column } = item
      const own = fitted([item])
      if (!column.primary) return `--col-${column.id}: calc(${own});`
      const spare = `max(0rem, 100cqi - ${round(total - Math.min(overflow, 0))}rem)`
      const others = fitted(sized.filter((other) => other !== item))
      return `--col-${column.id}: min(${own} + ${spare}, max(${primaryMinWidth}rem, ${PINNED_PRIMARY_SHARE}cqi, 100cqi - (${others})));`
    })
}

export function tableWidthCss(
  scope: string,
  columns: readonly LayoutColumn[],
  {
    customized = false,
    overflow = 0,
    primaryMinWidth = 0,
  }: {
    customized?: boolean
    overflow?: number | undefined
    primaryMinWidth?: number
  } = {}
): string {
  const selector = `[data-table-scope="${tableScope(scope)}"]`
  const visible = visibleColumns(columns)
  const rules: string[] = []
  const declarations = customized
    ? customizedWidths(visible, primaryMinWidth, overflow)
    : visible
        .filter((column) => column.width !== undefined)
        .map((column) => `--col-${column.id}: ${column.width}rem;`)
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
