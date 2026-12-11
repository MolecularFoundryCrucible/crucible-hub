import { flushSync } from "react-dom"

import { prefersReducedMotion } from "@/lib/motion"

/**
 * Runs an in-page update as a view transition, or plainly where the API is
 * missing or motion is reduced. `scope` carries `data-view-transition` while
 * it runs, for CSS that names the elements taking part.
 */
const activeTransitions = new WeakMap<HTMLElement, ViewTransition>()

export function withViewTransition(
  scope: HTMLElement | null,
  update: () => void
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
  const transition = document.startViewTransition(() => flushSync(update))
  activeTransitions.set(scope, transition)
  const settle = () => {
    if (activeTransitions.get(scope) !== transition) return
    activeTransitions.delete(scope)
    scope.removeAttribute("data-view-transition")
  }
  transition.ready.catch(() => {})
  void transition.finished.then(settle, settle)
}
