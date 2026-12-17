import type { PointerEvent as ReactPointerEvent } from "react"

import { motionDuration } from "@/lib/motion"
import { layoutCommitTimeoutMs } from "@/lib/timing"

type DropSide = "before" | "after"

export type DragProps = {
  ids: readonly string[]
  onMove: (id: string, targetId: string, side: DropSide) => void
}

const DRAG_THRESHOLD = 4

export function beginHeaderDrag(
  event: ReactPointerEvent<HTMLTableCellElement>,
  th: HTMLTableCellElement,
  id: string,
  drag: DragProps
): () => void {
  const { pointerId, clientX: startX } = event
  const bounds = new Map<string, { left: number; right: number }>()
  const header = (columnId: string) =>
    th.parentElement?.querySelector<HTMLElement>(
      `th[data-column="${columnId}"]`
    )
  const table = th.closest("table")
  const cells = (columnId: string) =>
    Array.from(
      table?.querySelectorAll<HTMLElement>(
        `:is(th, td)[data-column="${columnId}"]`
      ) ?? []
    )
  const shifted = new Set<string>()
  const row = th.parentElement?.getBoundingClientRect()
  let active = false
  let cancelled = false
  let done = false
  let target: { id: string; side: DropSide } | undefined

  function translate(columnId: string, px: number) {
    for (const cell of cells(columnId)) {
      if (px === 0) cell.style.removeProperty("transform")
      else cell.style.transform = `translateX(${px}px)`
    }
  }

  function slot(next: typeof target) {
    const visible = drag.ids.filter((other) => bounds.has(other))
    const from = visible.indexOf(id)
    const own = bounds.get(id)
    const width = own ? own.right - own.left : 0
    const shifts = new Map<string, number>()
    let offset = 0
    if (next) {
      const insertion =
        visible.indexOf(next.id) + (next.side === "after" ? 1 : 0)
      for (const [index, other] of visible.entries()) {
        const box = bounds.get(other)
        if (!box || other === id) continue
        if (index > from && index < insertion) {
          shifts.set(other, -width)
          offset += box.right - box.left
        } else if (index >= insertion && index < from) {
          shifts.set(other, width)
          offset -= box.right - box.left
        }
      }
    }
    return { offset, shifts }
  }

  function mark(next: typeof target) {
    if (next?.id === target?.id && next?.side === target?.side) return
    if (target) header(target.id)?.removeAttribute("data-drop")
    target = next
    if (next) header(next.id)?.setAttribute("data-drop", next.side)
    const { shifts } = slot(next)
    for (const other of shifted) if (!shifts.has(other)) translate(other, 0)
    shifted.clear()
    for (const [other, px] of shifts) {
      translate(other, px)
      shifted.add(other)
    }
  }

  function clearVisuals() {
    mark(undefined)
    for (const cell of cells(id)) cell.removeAttribute("data-column-dragging")
    translate(id, 0)
    table?.removeAttribute("data-reordering")
  }

  function settle(result: NonNullable<typeof target>) {
    const settled = () => {
      observer.disconnect()
      clearTimeout(timer)
      table?.removeAttribute("data-reordering")
      table?.removeAttribute("data-reorder-settling")
      clearVisuals()
    }
    const observer = new MutationObserver(settled)
    const timer = setTimeout(settled, layoutCommitTimeoutMs)
    table?.setAttribute("data-reorder-settling", "")
    translate(id, slot(result).offset)
    setTimeout(() => {
      if (th.parentElement)
        observer.observe(th.parentElement, { childList: true })
      drag.onMove(id, result.id, result.side)
    }, motionDuration("--motion-fast"))
  }

  function locate(pointer: number, x: number): typeof target {
    if (row && (pointer < row.left || pointer > row.right)) return undefined
    const others = drag.ids.filter((other) => other !== id && bounds.has(other))
    const middle = (other: string) => {
      const box = bounds.get(other)
      return box ? (box.left + box.right) / 2 : 0
    }
    const next = others.find((other) => middle(other) > x)
    const last = others.at(-1)
    const candidate = next
      ? { id: next, side: "before" as const }
      : last
        ? { id: last, side: "after" as const }
        : undefined
    if (!candidate) return undefined
    const insertion =
      drag.ids.indexOf(candidate.id) + (candidate.side === "after" ? 1 : 0)
    const from = drag.ids.indexOf(id)
    return insertion === from || insertion === from + 1 ? undefined : candidate
  }

  function move(moved: PointerEvent) {
    if (moved.pointerId !== pointerId || cancelled) return
    const delta = moved.clientX - startX
    if (!active) {
      if (Math.abs(delta) < DRAG_THRESHOLD) return
      active = true
      for (const columnId of drag.ids) {
        const box = header(columnId)?.getBoundingClientRect()
        if (box && box.width > 0)
          bounds.set(columnId, { left: box.left, right: box.right })
      }
      for (const cell of cells(id))
        cell.setAttribute("data-column-dragging", "")
      table?.setAttribute("data-reordering", "")
      th.setPointerCapture(pointerId)
      th.addEventListener("lostpointercapture", lost)
    }
    const own = bounds.get(id)
    const boxes = [...bounds.values()]
    const shift = own
      ? Math.min(
          Math.max(delta, Math.min(...boxes.map((box) => box.left)) - own.left),
          Math.max(...boxes.map((box) => box.right)) - own.right
        )
      : delta
    translate(id, shift)
    const edge = own
      ? (shift < 0 ? own.left : own.right) + shift
      : moved.clientX
    mark(locate(moved.clientX, edge))
  }

  function swallowClick(click: MouseEvent) {
    click.stopPropagation()
    click.preventDefault()
  }

  function finish(commit: boolean) {
    if (done) return
    done = true
    window.removeEventListener("pointermove", move)
    window.removeEventListener("pointerup", up)
    window.removeEventListener("pointercancel", cancel)
    window.removeEventListener("keydown", key, true)
    th.removeEventListener("lostpointercapture", lost)
    const result = commit && !cancelled ? target : undefined
    if (!result) clearVisuals()
    if (!active) return
    window.addEventListener("click", swallowClick, true)
    setTimeout(() => window.removeEventListener("click", swallowClick, true), 0)
    if (result) settle(result)
  }

  function up(released: PointerEvent) {
    if (released.pointerId === pointerId) finish(true)
  }
  function cancel(cancelledEvent: PointerEvent) {
    if (cancelledEvent.pointerId === pointerId) finish(false)
  }
  function lost() {
    finish(false)
  }
  function key(pressed: KeyboardEvent) {
    if (pressed.key !== "Escape") return
    if (!active) finish(false)
    else {
      pressed.preventDefault()
      pressed.stopPropagation()
      cancelled = true
      clearVisuals()
    }
  }

  window.addEventListener("pointermove", move)
  window.addEventListener("pointerup", up)
  window.addEventListener("pointercancel", cancel)
  window.addEventListener("keydown", key, true)
  return () => finish(false)
}

export function canStartHeaderDrag(
  event: ReactPointerEvent<HTMLTableCellElement>
): boolean {
  return (
    event.button === 0 &&
    event.pointerType !== "touch" &&
    !(event.target as Element).closest(".window-splitter") &&
    !window.matchMedia("(hover: none)").matches
  )
}
