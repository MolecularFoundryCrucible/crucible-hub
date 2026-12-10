import type { RefObject } from "react"

const tabbable =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/**
 * Base UI's default initial focus, except that a popup whose only tabbable
 * element is its corner Close button focuses itself, so that button's tooltip
 * does not open with the popup.
 */
export function initialFocusPastClose(popup: RefObject<HTMLElement | null>) {
  return () => {
    const node = popup.current
    if (!node) return true
    const hasContentFocus = [
      ...node.querySelectorAll<HTMLElement>(tabbable),
    ].some(
      (element) =>
        !element.closest(
          '[data-slot="dialog-close"], [data-slot="sheet-close"]'
        )
    )
    return hasContentFocus || node
  }
}
