import {
  useInspectorPane,
  useRememberedPreviewNavigation,
} from "@/components/crucible/inspector-pane"
import { ResourcePreviewContext } from "@/components/crucible/resource-preview-navigation"
import { WindowSplitter } from "@/components/crucible/window-splitter"
import { motionDuration } from "@/lib/motion"
import { useId, useRef } from "react"
import { flushSync } from "react-dom"

import { useWindowClass } from "@/hooks/use-window-class"

import { ResourceInspector } from "./resource-inspector"

/**
 * The wide-screen preview pane: a fixed column beside the content that keeps
 * the last previewed resource while the current page shows none, with a hint
 * while it is empty.
 */
export function DockedPreviewPane() {
  const pane = useInspectorPane()
  const docked = useWindowClass() === "wide"
  const navigation = useRememberedPreviewNavigation()
  const element = useRef<HTMLDivElement>(null)
  const id = useId()
  if (!pane) return null
  return (
    <>
      <div
        className="docked-preview-pane"
        data-open={pane.open ? "" : undefined}
        id={id}
        ref={element}
      >
        {docked &&
        (pane.open || pane.motion === "hiding") &&
        !pane.hostShowsPreview &&
        !navigation ? (
          <p className="text-supporting text-muted-foreground">
            Preview items show here
          </p>
        ) : null}
      </div>
      {docked && pane.open ? (
        <WindowSplitter
          className="preview-pane-splitter"
          controls={id}
          label="Resize preview panel"
          maxPx={() => window.innerWidth * 0.4}
          minToken="--spacing-inspector-width-min"
          name="preview-pane"
          onHide={(drag) => {
            const focused =
              document.activeElement?.getAttribute("role") === "separator"
            flushSync(() => pane.setOpen(false))
            drag?.end()
            if (drag)
              setTimeout(drag.restore, motionDuration("--motion-standard"))
            if (focused) pane.toggle.current?.focus()
          }}
          onResize={pane.resize}
          pane={() => element.current}
          side="end"
          target={() => document.documentElement}
          variable="--preview-pane-saved"
        />
      ) : null}
      {docked &&
      (pane.open || pane.motion === "hiding") &&
      !pane.hostShowsPreview &&
      navigation ? (
        <ResourcePreviewContext.Provider value={navigation}>
          <ResourceInspector navigation={navigation} />
        </ResourcePreviewContext.Provider>
      ) : null}
    </>
  )
}
