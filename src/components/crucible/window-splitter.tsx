import { useEffect, useEffectEvent, useRef, useState } from "react"

import { motionDuration } from "@/lib/motion"
import { cn } from "@/lib/utils"

type SplitterMeasure = {
  /** Whether the pointer has moved far enough to count as a drag. */
  moved: boolean
  /** With `onSnap`, whether the pane is snapped closed. */
  snapped: boolean
  startX: number
  /** The pane's fixed edge, read before any pull moves it. */
  edge: number
  /** How far past the pane's moving edge the pointer took hold. */
  grab: number
  maxPx: number
  minPx: number
  pane: HTMLElement
  rem: number
  sizePx: number
  startSize: string
  target: HTMLElement
}

export type HideDrag = { end: () => void; restore: () => void }

const toRem = (px: number, rem: number) => Math.round((px / rem) * 100) / 100

function endDrag(measure: SplitterMeasure) {
  measure.target.removeAttribute("data-splitter-dragging")
  measure.target.removeAttribute("data-splitter-collapsing")
  measure.target.style.removeProperty("--splitter-pull")
}

/**
 * A WAI-ARIA window splitter for a pane whose width is the CSS custom property
 * `variable` on `target`. Drags write the width straight to `target` and
 * commit it on release; `target` carries `data-splitter-dragging={name}`
 * meanwhile. With `onHide`, dragging below the minimum pulls the pane away
 * (`--splitter-pull`, 0 to 1, and `data-splitter-collapsing={name}` past half
 * the minimum, both on `target`), and releasing there or pressing Enter
 * hides it; a double-click restores the default width.
 */
export function WindowSplitter({
  className,
  controls,
  label,
  maxPx,
  minRem,
  minToken,
  name,
  onBlur,
  onDragStart,
  onHide,
  onKeyUp,
  onMove,
  onResize,
  onShow,
  onSnap,
  pane,
  side,
  target,
  variable,
}: {
  className?: string
  controls: string
  label: string
  /** The largest width in pixels, given the element holding the variable. */
  maxPx: (target: HTMLElement) => number
  /** The smallest width in rem, overriding `minToken`. */
  minRem?: number
  /** The CSS custom property holding the smallest width. */
  minToken: string
  name: string
  onBlur?: (() => void) | undefined
  /** Called once per drag, before the first width is written. */
  onDragStart?: (() => void) | undefined
  /**
   * Hides the pane. After a drag, `drag.end` clears the drag state and
   * `drag.restore` puts back the width the drag started from.
   */
  onHide?: ((drag?: HideDrag) => void) | undefined
  onKeyUp?: (() => void) | undefined
  /** Called with each width a drag writes, in rem. */
  onMove?: ((rem: number) => void) | undefined
  /** Commits a width in rem, or undefined for the default. */
  onResize: (rem: number | undefined) => void
  /**
   * Set while the pane is collapsed: expands it, synchronously, so a drag can
   * go on to size it. Enter and double-click expand it too.
   */
  onShow?: (() => void) | undefined
  /**
   * Snaps the pane closed (true) or open during a drag, past half the minimum,
   * instead of pulling it and hiding it on release. `target` carries
   * `data-splitter-snap={name}` while it moves.
   */
  onSnap?: ((closed: boolean) => void) | undefined
  pane: () => HTMLElement | null
  /** Which side of the splitter the pane is on. */
  side: "end" | "start"
  target: () => HTMLElement | null
  variable: string
}) {
  const drag = useRef<SplitterMeasure>(undefined)
  const snapTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(
    () => () => {
      if (drag.current) endDrag(drag.current)
    },
    []
  )
  const [dragging, setDragging] = useState(false)
  const [position, setPosition] = useState<{
    max: number
    min: number
    now: number
  }>()

  function measure(): SplitterMeasure | undefined {
    const element = pane()
    const holder = target()
    if (!element || !holder) return undefined
    const root = getComputedStyle(document.documentElement)
    const rem = parseFloat(root.fontSize)
    const box = element.getBoundingClientRect()
    return {
      moved: false,
      snapped: Boolean(onShow),
      startX: 0,
      edge: side === "start" ? box.left : box.right,
      grab: 0,
      maxPx: maxPx(holder),
      minPx:
        minRem === undefined
          ? parseFloat(root.getPropertyValue(minToken)) * rem
          : minRem * rem,
      pane: element,
      rem,
      sizePx: box.width,
      startSize: holder.style.getPropertyValue(variable),
      target: holder,
    }
  }

  const observe = useEffectEvent(() => {
    const element = pane()
    const holder = target()
    if (!element || !holder) return undefined
    const observer = new ResizeObserver(() => {
      const current = measure()
      if (!current || current.sizePx === 0) return
      const total = current.target.clientWidth
      setPosition({
        max: Math.round((current.maxPx / total) * 100),
        min: Math.round((current.minPx / total) * 100),
        now: Math.round((current.sizePx / total) * 100),
      })
    })
    observer.observe(element)
    observer.observe(holder)
    return () => observer.disconnect()
  })

  useEffect(() => observe(), [])

  const grow = side === "start" ? "ArrowRight" : "ArrowLeft"
  const shrink = side === "start" ? "ArrowLeft" : "ArrowRight"

  function keySize(key: string, current: SplitterMeasure) {
    if (key === grow) return current.sizePx + current.rem
    if (key === shrink) return current.sizePx - current.rem
    if (key === "Home") return current.minPx
    if (key === "End") return current.maxPx
    return undefined
  }

  return (
    <div
      aria-controls={controls}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemax={position?.max ?? 100}
      aria-valuemin={position?.min ?? 0}
      aria-valuenow={position?.now ?? 0}
      className={cn("window-splitter", className)}
      data-dragging={dragging || undefined}
      onBlur={onBlur}
      onDoubleClick={() => {
        onShow?.()
        onResize(undefined)
      }}
      onKeyUp={onKeyUp}
      onKeyDown={(event) => {
        const current = measure()
        if (!current) return
        if (event.key === "Enter" && onShow) {
          event.preventDefault()
          onShow()
          return
        }
        if (onShow) return
        if (event.key === "Enter" && onHide) {
          event.preventDefault()
          onHide()
          return
        }
        const size = keySize(event.key, current)
        if (size === undefined) return
        event.preventDefault()
        const clamped = Math.min(Math.max(size, current.minPx), current.maxPx)
        onResize(toRem(clamped, current.rem))
      }}
      onLostPointerCapture={() => {
        const current = drag.current
        if (!current) return
        drag.current = undefined
        setDragging(false)
        if (!current.moved) {
          endDrag(current)
          return
        }
        if (onSnap) {
          endDrag(current)
          if (current.snapped) {
            current.target.style.setProperty(variable, current.startSize)
            return
          }
          const size = Math.max(
            current.pane.getBoundingClientRect().width,
            current.minPx
          )
          if (Math.abs(size - current.sizePx) >= 1)
            onResize(toRem(size, current.rem))
          return
        }
        if (current.target.hasAttribute("data-splitter-collapsing") && onHide) {
          onHide({
            end: () => endDrag(current),
            restore: () =>
              current.target.style.setProperty(variable, current.startSize),
          })
          return
        }
        endDrag(current)
        const size = current.pane.getBoundingClientRect().width
        if (Math.abs(size - current.sizePx) >= 1)
          onResize(toRem(size, current.rem))
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        drag.current = measure()
        if (!drag.current) return
        drag.current.startX = event.clientX
        drag.current.grab =
          (side === "start"
            ? event.clientX - drag.current.edge
            : drag.current.edge - event.clientX) - drag.current.sizePx
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current.target.setAttribute("data-splitter-dragging", name)
        setDragging(true)
      }}
      onPointerMove={(event) => {
        const current = drag.current
        if (!current) return
        if (!current.moved && Math.abs(event.clientX - current.startX) < 3)
          return
        const first = !current.moved
        current.moved = true
        if (first) onDragStart?.()
        if (!onSnap) onShow?.()
        const size =
          side === "start"
            ? event.clientX - current.edge - current.grab
            : current.edge - event.clientX - current.grab
        const pull =
          onHide || onSnap
            ? Math.min(
                Math.max((current.minPx - size) / (current.minPx / 2), 0),
                1
              )
            : 0
        current.target.style.setProperty("--splitter-pull", String(pull))
        if (onSnap && current.snapped !== (pull === 1)) {
          current.snapped = pull === 1
          current.target.setAttribute("data-splitter-snap", name)
          clearTimeout(snapTimer.current)
          snapTimer.current = setTimeout(
            () => current.target.removeAttribute("data-splitter-snap"),
            motionDuration("--motion-standard")
          )
          onSnap(current.snapped)
        }
        if (pull === 1)
          current.target.setAttribute("data-splitter-collapsing", name)
        else current.target.removeAttribute("data-splitter-collapsing")
        const width = toRem(Math.min(size, current.maxPx), current.rem)
        current.target.style.setProperty(variable, `${width}rem`)
        onMove?.(width)
      }}
      role="separator"
      tabIndex={0}
    />
  )
}
