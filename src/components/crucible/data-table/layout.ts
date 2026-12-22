import { columnWidth, isHideable, isResizable } from "./columns"
import type { DataTableColumnLayout } from "./columns"
import type { TableLayoutPreference } from "@/data/crucible/preferences"

export const MIN_COLUMN_WIDTH = 4
export const MAX_COLUMN_WIDTH = 60
/** Columns give way down to this width before the table scrolls. */
const READABLE_COLUMN_WIDTH = 7
const READABLE_DATE_WIDTH = 7.5

export type ResolvedColumn<TColumn extends DataTableColumnLayout> = TColumn & {
  defaultWidth: number | undefined
  hidden: boolean
  sized: boolean
  width: number | undefined
}

function clampWidth(width: number): number {
  return Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, width))
}

type SizedColumn = {
  kind?: string
  primary?: boolean
  width?: number | undefined
}

export function readableWidth(column: SizedColumn, primaryMinWidth: number) {
  if (column.primary)
    return Math.min(column.width ?? primaryMinWidth, primaryMinWidth)
  return Math.min(
    column.width ?? 0,
    column.kind === "date" ? READABLE_DATE_WIDTH : READABLE_COLUMN_WIDTH
  )
}

export type ResizableWidth = {
  id: string
  floor: number
  sized?: boolean
  width: number
}

/**
 * Widths after resizing one column in `room` rem: the columns after it give
 * way to their floors before the table grows, and take back what it frees.
 * Columns the person sized give way last and grow only when no others can.
 */
export function resizeColumns(
  columns: readonly ResizableWidth[],
  id: string,
  width: number,
  room: number
): Record<string, number> {
  const at = columns.findIndex((column) => column.id === id)
  const change = width - (columns[at]?.width ?? width)
  const after = columns.slice(at + 1)
  const automatic = after.filter((column) => !column.sized)
  const sized = after.filter((column) => column.sized)
  const spare =
    room - columns.reduce((total, column) => total + column.width, 0)
  let taken = Math.max(0, change - Math.max(0, spare))
  const freed = Math.max(0, -change - Math.max(0, -spare))
  const widths = Object.fromEntries(
    columns.map((column) => [column.id, column.width])
  )
  for (const group of [automatic, sized]) {
    const flex = group.reduce((sum, item) => sum + item.width - item.floor, 0)
    const squeeze = Math.min(1, taken / (flex || 1))
    taken = Math.max(0, taken - flex)
    for (const column of group)
      widths[column.id] = column.width - (column.width - column.floor) * squeeze
  }
  if (freed > 0) {
    const growing = automatic.length > 0 ? automatic : sized
    const total = growing.reduce((sum, column) => sum + column.width, 0)
    for (const column of growing)
      widths[column.id] = Math.min(
        MAX_COLUMN_WIDTH,
        column.width + (column.width * freed) / total
      )
  }
  widths[id] = width
  return widths
}

function orderColumns<TColumn extends DataTableColumnLayout>(
  columns: readonly TColumn[],
  saved: TableLayoutPreference | undefined
): TColumn[] {
  const byId = new Map(columns.map((column) => [column.id, column]))
  const ordered: TColumn[] = []
  const placed = new Set<string>()
  for (const entry of saved?.columns ?? []) {
    const column = byId.get(entry.id)
    if (!column || placed.has(entry.id)) continue
    placed.add(entry.id)
    ordered.push(column)
  }
  columns.forEach((column, index) => {
    if (placed.has(column.id)) return
    const predecessor = columns[index - 1]
    const at = predecessor ? ordered.indexOf(predecessor) + 1 : 0
    ordered.splice(at, 0, column)
    placed.add(column.id)
  })
  return [
    ...ordered.filter((column) => column.primary),
    ...ordered.filter((column) => !column.primary && column.kind !== "action"),
    ...ordered.filter((column) => column.kind === "action"),
  ]
}

type Movable = { id: string; kind?: string; primary?: boolean }

export function moveColumn<T extends Movable>(
  layout: readonly T[],
  id: string,
  targetId: string,
  side: "before" | "after"
): T[] {
  const moving = layout.find((column) => column.id === id)
  if (!moving || moving.primary || moving.kind === "action" || id === targetId)
    return [...layout]
  const rest = layout.filter((column) => column.id !== id)
  const target = rest.findIndex((column) => column.id === targetId)
  if (target < 0) return [...layout]
  const first = rest.findIndex((column) => column.primary) + 1
  const action = rest.findIndex((column) => column.kind === "action")
  const last = action < 0 ? rest.length : action
  const at = Math.min(
    last,
    Math.max(first, target + (side === "after" ? 1 : 0))
  )
  return [...rest.slice(0, at), moving, ...rest.slice(at)]
}

export function resolveLayout<TColumn extends DataTableColumnLayout>(
  columns: readonly TColumn[],
  saved: TableLayoutPreference | undefined
): ResolvedColumn<TColumn>[] {
  const entries = new Map<string, TableLayoutPreference["columns"][number]>()
  for (const entry of saved?.columns ?? []) {
    if (!entries.has(entry.id)) entries.set(entry.id, entry)
  }
  return orderColumns(columns, saved).map((column) => {
    const entry = entries.get(column.id)
    const hideable = isHideable(column)
    const hidden = hideable
      ? (entry?.hidden ?? column.defaultHidden === true)
      : false
    const savedWidth =
      isResizable(column) &&
      entry?.width !== undefined &&
      Number.isFinite(entry.width)
        ? clampWidth(entry.width)
        : undefined
    return {
      ...column,
      defaultWidth: columnWidth(column),
      hidden,
      sized: savedWidth !== undefined && entry?.sized === true,
      width: savedWidth ?? columnWidth(column),
    }
  })
}

export function savedLayout<TColumn extends DataTableColumnLayout>(
  columns: readonly TColumn[],
  resolved: readonly ResolvedColumn<TColumn>[],
  overflow?: number
): TableLayoutPreference | null {
  const defaults = resolveLayout(columns, undefined)
  const byId = new Map(defaults.map((column) => [column.id, column]))
  let changed = defaults.some(
    (column, index) => column.id !== resolved[index]?.id
  )
  const entries = resolved.map((column) => {
    const base = byId.get(column.id)
    const entry: TableLayoutPreference["columns"][number] = { id: column.id }
    if (base && column.hidden !== base.hidden) entry.hidden = column.hidden
    if (base && column.width !== base.width && column.width !== undefined) {
      entry.width = column.width
      if (column.sized) entry.sized = true
    }
    if (entry.hidden !== undefined || entry.width !== undefined) changed = true
    return entry
  })
  if (!changed) return null
  return { columns: entries, ...(overflow === undefined ? {} : { overflow }) }
}
