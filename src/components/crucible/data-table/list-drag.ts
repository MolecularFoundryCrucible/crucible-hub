import type { PointerEvent as ReactPointerEvent } from "react"

import { motionDuration } from "@/lib/motion"
import { layoutCommitTimeoutMs } from "@/lib/timing"

type DropSide = "before" | "after"

const DRAG_THRESHOLD = 4

/**
 * Drags one item of a vertical list by its handle: the item follows the
 * pointer, the items it passes slide aside, and the drop settles it into its
 * gap before `onMove` reorders the list.
 */
export function beginListDrag(
  event: ReactPointerEvent<HTMLElement>,
  item: HTMLElement,
  id: string,
  ids: readonly string[],
  onMove: (id: string, targetId: string, side: DropSide) => void
): () => void {
  const { pointerId, clientY: startY } = event
  const list = item.parentElement
  const handle = event.currentTarget
  const element = (itemId: string) =>
    list?.querySelector<HTMLElement>(`[data-list-item="${itemId}"]`)
  const bounds = new Map<string, { top: number; bottom: number }>()
  let active = false
  let done = false
  let target: { id: string; side: DropSide } | undefined

  function translate(itemId: string, px: number) {
    const node = element(itemId)
    if (!node) return
    if (px === 0) node.style.removeProperty("transform")
    else node.style.transform = `translateY(${px}px)`
  }

  function slot(next: typeof target) {
    const from = ids.indexOf(id)
    const own = bounds.get(id)
    const height = own ? own.bottom - own.top : 0
    const shifts = new Map<string, number>()
    let offset = 0
    if (next) {
      const insertion = ids.indexOf(next.id) + (next.side === "after" ? 1 : 0)
      for (const [index, other] of ids.entries()) {
        const box = bounds.get(other)
        if (!box || other === id) continue
        if (index > from && index < insertion) {
          shifts.set(other, -height)
          offset += box.bottom - box.top
        } else if (index >= insertion && index < from) {
          shifts.set(other, height)
          offset -= box.bottom - box.top
        }
      }
    }
    return { offset, shifts }
  }

  function mark(next: typeof target) {
    if (next?.id === target?.id && next?.side === target?.side) return
    target = next
    const { shifts } = slot(next)
    for (const other of ids)
      if (other !== id) translate(other, shifts.get(other) ?? 0)
  }

  function locate(edge: number, upward: boolean): typeof target {
    const others = ids.filter((other) => other !== id)
    const middle = (other: string) => {
      const box = bounds.get(other)
      return box ? (box.top + box.bottom) / 2 : 0
    }
    const candidate = upward
      ? others.find((other) => middle(other) > edge)
      : [...others].reverse().find((other) => middle(other) < edge)
    if (!candidate) return undefined
    const side = upward ? ("before" as const) : ("after" as const)
    const insertion = ids.indexOf(candidate) + (side === "after" ? 1 : 0)
    const from = ids.indexOf(id)
    return insertion === from || insertion === from + 1
      ? undefined
      : { id: candidate, side }
  }

  function clear() {
    mark(undefined)
    translate(id, 0)
    item.removeAttribute("data-list-dragging")
    list?.removeAttribute("data-list-reordering")
    list?.removeAttribute("data-list-settling")
  }

  function move(moved: PointerEvent) {
    if (moved.pointerId !== pointerId) return
    const delta = moved.clientY - startY
    if (!active) {
      if (Math.abs(delta) < DRAG_THRESHOLD) return
      active = true
      for (const other of ids) {
        const box = element(other)?.getBoundingClientRect()
        if (box) bounds.set(other, { top: box.top, bottom: box.bottom })
      }
      item.setAttribute("data-list-dragging", "")
      list?.setAttribute("data-list-reordering", "")
      handle.setPointerCapture(pointerId)
    }
    const own = bounds.get(id)
    const boxes = [...bounds.values()]
    const shift = own
      ? Math.min(
          Math.max(delta, Math.min(...boxes.map((box) => box.top)) - own.top),
          Math.max(...boxes.map((box) => box.bottom)) - own.bottom
        )
      : delta
    translate(id, shift)
    const upward = shift < 0
    const edge = own ? (upward ? own.top : own.bottom) + shift : moved.clientY
    mark(locate(edge, upward))
  }

  function settle(result: NonNullable<typeof target>) {
    const settled = () => {
      observer.disconnect()
      clearTimeout(timer)
      list?.removeAttribute("data-list-reordering")
      clear()
    }
    const observer = new MutationObserver(settled)
    const timer = setTimeout(settled, layoutCommitTimeoutMs)
    list?.setAttribute("data-list-settling", "")
    translate(id, slot(result).offset)
    setTimeout(() => {
      if (list) observer.observe(list, { childList: true })
      onMove(id, result.id, result.side)
    }, motionDuration("--motion-fast"))
  }

  function finish(commit: boolean) {
    if (done) return
    done = true
    window.removeEventListener("pointermove", move)
    window.removeEventListener("pointerup", up)
    window.removeEventListener("pointercancel", cancel)
    window.removeEventListener("keydown", key, true)
    const result = commit ? target : undefined
    if (result) settle(result)
    else clear()
  }

  function up(released: PointerEvent) {
    if (released.pointerId === pointerId) finish(true)
  }
  function cancel(cancelled: PointerEvent) {
    if (cancelled.pointerId === pointerId) finish(false)
  }
  function key(pressed: KeyboardEvent) {
    if (pressed.key !== "Escape" || !active) return
    pressed.preventDefault()
    pressed.stopPropagation()
    finish(false)
  }

  window.addEventListener("pointermove", move)
  window.addEventListener("pointerup", up)
  window.addEventListener("pointercancel", cancel)
  window.addEventListener("keydown", key, true)
  return () => finish(false)
}
