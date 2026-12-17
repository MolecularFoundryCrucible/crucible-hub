import type { PointerEvent as ReactPointerEvent } from "react"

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
  const row = th.parentElement?.getBoundingClientRect()
  let active = false
  let cancelled = false
  let done = false
  let target: { id: string; side: DropSide } | undefined

  function mark(next: typeof target) {
    if (next?.id === target?.id && next?.side === target?.side) return
    if (target) header(target.id)?.removeAttribute("data-drop")
    target = next
    if (next) header(next.id)?.setAttribute("data-drop", next.side)
  }

  function clearVisuals() {
    mark(undefined)
    th.removeAttribute("data-column-dragging")
    th.style.removeProperty("transform")
  }

  function locate(x: number): typeof target {
    if (row && (x < row.left || x > row.right)) return undefined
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
      th.setAttribute("data-column-dragging", "")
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
    th.style.transform = `translateX(${shift}px)`
    mark(locate(moved.clientX))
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
    clearVisuals()
    if (!active) return
    window.addEventListener("click", swallowClick, true)
    setTimeout(() => window.removeEventListener("click", swallowClick, true), 0)
    if (result) drag.onMove(id, result.id, result.side)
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
