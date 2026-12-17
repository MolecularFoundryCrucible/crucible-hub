import { flushSync } from "react-dom"

import { prefersReducedMotion } from "@/lib/motion"

type TransitionOptions = {
  committed?: () => Promise<void>
  animate?: () => boolean
}

/**
 * Runs an in-page update as a view transition, or plainly where the API is
 * missing or motion is reduced. `scope` carries `data-view-transition` while
 * it runs, for CSS that names the elements taking part. `committed` resolves
 * once an update that reaches the DOM asynchronously has landed; `animate`
 * is asked before and after the update and skips the motion when it is false.
 */
export const supportsNestedViewTransitionGroups = () =>
  typeof CSS !== "undefined" && CSS.supports("view-transition-group", "contain")

const activeTransitions = new WeakMap<HTMLElement, ViewTransition>()

export function withViewTransition(
  scope: HTMLElement | null,
  update: () => void,
  { committed, animate }: TransitionOptions = {}
) {
  if (
    !scope ||
    !("startViewTransition" in document) ||
    prefersReducedMotion()
  ) {
    update()
    return
  }
  scope.setAttribute("data-view-transition", "")
  const transition: ViewTransition = document.startViewTransition(async () => {
    if (animate && !animate()) transition.skipTransition()
    flushSync(update)
    await committed?.()
    if (animate && !animate()) transition.skipTransition()
  })
  activeTransitions.set(scope, transition)
  const settle = () => {
    if (activeTransitions.get(scope) !== transition) return
    activeTransitions.delete(scope)
    scope.removeAttribute("data-view-transition")
  }
  transition.ready.catch(() => {})
  void transition.finished.then(settle, settle)
}
