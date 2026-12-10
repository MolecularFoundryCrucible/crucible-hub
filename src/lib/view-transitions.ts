import { flushSync } from "react-dom"

import { prefersReducedMotion } from "@/lib/motion"

const supportsTypes = () =>
  typeof window !== "undefined" &&
  window.CSS.supports("selector(:active-view-transition-type(a))")

/**
 * Route changes animate the page region under the `page` type; search-only
 * changes (filters, previews, chosen groups) do not. Without view transition
 * types the router would animate every search change, so those browsers get
 * none.
 */
export function pageViewTransition() {
  if (!supportsTypes()) return false
  window.addEventListener("unhandledrejection", ignoreSkippedTransition)
  return {
    types: ({ pathChanged }: { pathChanged: boolean }) =>
      pathChanged ? ["page"] : false,
  }
}

// The router leaves a skipped transition's ready promise unhandled
// (TanStack/router issue 8776).
function ignoreSkippedTransition(event: PromiseRejectionEvent) {
  const reason: unknown = event.reason
  if (
    reason instanceof DOMException &&
    (reason.name === "AbortError" || reason.name === "InvalidStateError") &&
    /transition/i.test(reason.message)
  )
    event.preventDefault()
}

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
