import { columnWidth, isHideable, isResizable } from "./columns"
import type { DataTableColumnLayout } from "./columns"
import type { TableLayoutPreference } from "@/data/crucible/preferences"

export const MIN_COLUMN_WIDTH = 4
export const MAX_COLUMN_WIDTH = 60

export type ResolvedColumn<TColumn extends DataTableColumnLayout> = TColumn & {
  hidden: boolean
  width: number | undefined
}

function clampWidth(width: number): number {
  return Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, width))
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
      hidden,
      width: savedWidth ?? columnWidth(column),
    }
  })
}

export function savedLayout<TColumn extends DataTableColumnLayout>(
  columns: readonly TColumn[],
  resolved: readonly ResolvedColumn<TColumn>[]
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
    }
    if (entry.hidden !== undefined || entry.width !== undefined) changed = true
    return entry
  })
  return changed ? { columns: entries } : null
}
