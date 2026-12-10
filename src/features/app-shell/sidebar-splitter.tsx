import { flushSync } from "react-dom"

import { WindowSplitter } from "@/components/crucible/window-splitter"
import { useSidebar } from "@/components/ui/sidebar"
import { motionDuration } from "@/lib/motion"
import {
  sidebarWidthCookie,
  writePresentationCookie,
} from "@/lib/viewer-presentation"

export const sidebarId = "primary-navigation"

const container = () =>
  document.querySelector<HTMLElement>('[data-slot="sidebar-container"]')

function remToken(name: string) {
  const root = getComputedStyle(document.documentElement)
  return parseFloat(root.getPropertyValue(name)) * parseFloat(root.fontSize)
}

/**
 * The sidebar's edge: a window splitter that resizes it and, dragged closed or
 * on Enter, collapses it to the icon rail; from the rail, dragging or Enter
 * expands it again.
 */
export function SidebarSplitter() {
  const { isMobile, setOpen, state } = useSidebar()
  if (isMobile) return null
  return (
    <WindowSplitter
      className="sidebar-splitter"
      controls={sidebarId}
      label="Resize navigation"
      maxPx={() => remToken("--sidebar-width-max")}
      minToken="--sidebar-width-min"
      name="sidebar"
      onHide={(drag) => {
        const focused =
          document.activeElement?.getAttribute("role") === "separator"
        flushSync(() => setOpen(false))
        drag?.end()
        if (drag) setTimeout(drag.restore, motionDuration("--motion-standard"))
        if (focused)
          document.querySelector<HTMLElement>("[data-sidebar-toggle]")?.focus()
      }}
      onSnap={(closed) => flushSync(() => setOpen(!closed))}
      onShow={
        state === "collapsed" ? () => flushSync(() => setOpen(true)) : undefined
      }
      onResize={(rem) => {
        const root = document.documentElement.style
        if (rem === undefined) root.removeProperty("--sidebar-saved")
        else root.setProperty("--sidebar-saved", `${rem}rem`)
        writePresentationCookie(
          sidebarWidthCookie,
          rem === undefined ? "" : String(rem)
        )
      }}
      pane={container}
      side="start"
      target={() => document.documentElement}
      variable="--sidebar-saved"
    />
  )
}
