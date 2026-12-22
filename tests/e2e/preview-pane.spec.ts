import type { Page } from "@playwright/test"

import { expect, test } from "../fixtures"

test.use({ viewport: { height: 1000, width: 1600 } })

function contentWidth(page: Page) {
  return page.evaluate(() => {
    const inset = document.querySelector('[data-slot="sidebar-inset"]')!
    return Math.round(
      inset.getBoundingClientRect().width -
        parseFloat(getComputedStyle(inset).paddingRight)
    )
  })
}

const pane = (page: Page) => page.locator('[data-slot="sheet-content"]')

test("keeps the preview pane, its Back trail, and the layout steady while navigating", async ({
  page,
}) => {
  await page.goto("/hub/data?scenario=populated")
  await page.waitForLoadState("networkidle")
  const width = await contentWidth(page)

  await page
    .getByRole("link", { name: "Preview NiFe oxide catalyst A" })
    .click()
  await expect(
    pane(page).getByRole("heading", { name: "NiFe oxide catalyst A" })
  ).toBeVisible()
  expect(await contentWidth(page)).toBe(width)

  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Projects", exact: true })
    .first()
    .click()
  await expect(page).toHaveURL(/\/hub\/projects/)
  await expect(
    pane(page).getByRole("heading", { name: "NiFe oxide catalyst A" })
  ).toBeVisible()
  expect(await contentWidth(page)).toBe(width)
  expect(
    await pane(page).evaluate((element) =>
      element.contains(document.activeElement)
    )
  ).toBe(false)

  await pane(page).getByRole("button", { name: "Close" }).click()
  await expect(pane(page)).toHaveCount(0)
  expect(await contentWidth(page)).toBe(width)

  await page.goto("/hub/data?scenario=populated")
  await page.waitForLoadState("networkidle")
  await page
    .getByRole("link", { name: "Preview NiFe oxide catalyst A" })
    .click()
  await pane(page)
    .getByRole("link", { name: "NiFe K-edge operando series" })
    .first()
    .click()
  await expect(
    pane(page).getByRole("heading", { name: "NiFe K-edge operando series" })
  ).toBeVisible()

  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Projects", exact: true })
    .first()
    .click()
  await expect(page).toHaveURL(/\/hub\/projects/)
  await pane(page).getByRole("link", { name: "Back" }).click()
  await expect(
    pane(page).getByRole("heading", { name: "NiFe oxide catalyst A" })
  ).toBeVisible()
})

test("resizes and closes the preview pane from its divider", async ({
  page,
}) => {
  await page.goto("/hub/data?scenario=populated")
  await page.waitForLoadState("networkidle")
  const divider = page.getByRole("separator", { name: "Resize preview panel" })

  await divider.focus()
  await page.keyboard.press("End")
  await expect(divider).toHaveAttribute("aria-valuenow", "40")
  await page.reload()
  await page.waitForLoadState("networkidle")
  await expect(divider).toHaveAttribute("aria-valuenow", "40")

  await divider.focus()
  await page.keyboard.press("Enter")
  await expect(
    page.getByRole("button", { name: "Show preview panel" })
  ).toBeFocused()
  await expect(divider).toHaveCount(0)
})

test("previews a graph record without leaving fullscreen", async ({ page }) => {
  await page.setViewportSize({ height: 900, width: 1440 })
  await page.goto(
    "/hub/samples/01J6Y8N4Q2R7M9K3T5V0W1X2Z5/graph?scenario=populated"
  )
  const graph = page.locator(".resource-graph-surface")
  const legend = page.getByLabel("Graph legend")
  await expect(legend).toBeInViewport({ ratio: 1 })

  await page.getByRole("button", { exact: true, name: "Fullscreen" }).click()
  await expect(
    page.getByRole("button", { name: "Exit fullscreen" })
  ).toBeVisible()
  await graph
    .getByRole("group", { name: /^Dataset: / })
    .first()
    .click()

  await expect(
    page.getByRole("dialog").getByText("Open", { exact: true })
  ).toBeInViewport()
  expect(await page.evaluate(() => Boolean(document.fullscreenElement))).toBe(
    true
  )
  await expect(graph.locator("[data-inspected]")).toBeVisible()
})

test("closes a floating preview from the empty graph canvas, not by panning", async ({
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1100 })
  await page.goto(
    "/hub/samples/01J6Y8N4Q2R7M9K3T5V0W1X2Z5/graph?scenario=populated"
  )
  const graph = page.locator(".resource-graph-surface")
  await graph
    .getByRole("group", { name: /^Dataset: / })
    .first()
    .click()
  await expect(pane(page)).toBeVisible()

  const box = (await graph.boundingBox())!
  const empty = { x: box.x + 12, y: box.y + box.height / 2 }
  await page.mouse.move(empty.x, empty.y)
  await page.mouse.down()
  await page.mouse.move(empty.x + 40, empty.y + 20, { steps: 4 })
  await page.mouse.up()
  await expect(pane(page)).toBeVisible()

  // The pan library swallows a click in the same instant as a pan's end.
  await expect(async () => {
    await page.mouse.click(empty.x, empty.y)
    await expect(pane(page)).toHaveCount(0, { timeout: 1000 })
  }).toPass()
})
