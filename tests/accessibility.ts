import AxeBuilder from "@axe-core/playwright"
import { expect } from "@playwright/test"
import type { Page } from "@playwright/test"

/**
 * Runs axe once finite animations and transitions have finished, so colour
 * contrast is measured on content at rest rather than mid fade.
 */
export async function analyzeAccessibility(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== "running" ||
          animation.effect?.getComputedTiming().endTime === Infinity
      )
  )
  return new AxeBuilder({ page }).analyze()
}

/**
 * Runs axe in the light and the dark theme through the system color scheme,
 * which the default theme follows, keeping whatever the page has open.
 */
export async function expectAccessibleInBothThemes(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme })
    await expect(page.locator("html")).toHaveClass(
      new RegExp(`\\b${colorScheme}\\b`)
    )
    const { violations } = await analyzeAccessibility(page)
    expect(violations, `${colorScheme} theme`).toEqual([])
  }
}
