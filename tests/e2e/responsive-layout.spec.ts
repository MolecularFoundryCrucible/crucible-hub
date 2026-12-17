import type { Page } from "@playwright/test"

import { expect, test } from "../fixtures"

const sample = "01J6Y8N4Q2R7M9K3T5V0W1X2Z5"

const sidebarState = (page: Page) =>
  page
    .locator('[data-slot="sidebar"][data-state]')
    .first()
    .getAttribute("data-state")

test("uses the icon rail and a modal inspector only at medium widths", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 800, width: 900 })
  await page.goto(`/hub/data?scenario=populated&preview=${sample}`)
  await page.waitForLoadState("networkidle")
  expect(await sidebarState(page)).toBe("collapsed")
  await expect(page.locator('[data-slot="sheet-overlay"]')).toBeVisible()
  const cookies = await context.cookies()
  expect(
    cookies.find((cookie) => cookie.name === "crucible_hub_window")?.value
  ).toBe("medium")

  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Expand navigation" }).click()
  expect(await sidebarState(page)).toBe("expanded")
  expect(
    (await context.cookies()).find(
      (cookie) => cookie.name === "crucible_hub_sidebar"
    )
  ).toBeUndefined()

  await page.setViewportSize({ height: 800, width: 1180 })
  await page.goto(`/hub/data?scenario=populated&preview=${sample}`)
  await page.waitForLoadState("networkidle")
  expect(await sidebarState(page)).toBe("expanded")
  await expect(page.locator('[data-slot="sheet-content"]')).toBeVisible()
  await expect(page.locator('[data-slot="sheet-overlay"]')).toHaveCount(0)
})

test("hides stacked groups once a group is chosen and shows them again", async ({
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 })
  await page.goto(
    "/hub/data?scenario=populated&kind=datasets&groupBy=session&view=grouped"
  )
  const groups = page.getByRole("navigation", { name: "Sessions groups" })
  await groups.getByRole("button", { name: /post-cycle-mapping/ }).click()
  const show = page.getByRole("button", { name: "Show sessions" })
  await expect(show).toBeFocused()
  await expect(groups).toBeHidden()

  await page.getByRole("button", { name: "Previous session" }).click()
  await expect(
    page.getByRole("combobox", { name: "Session: operando-cycle-04" })
  ).toBeVisible()

  await show.click()
  await expect(
    groups.getByRole("button", { name: /operando-cycle-04/ })
  ).toBeFocused()
})

test("keeps the side-by-side group list in view as a full-height pane", async ({
  page,
}) => {
  await page.setViewportSize({ height: 720, width: 1280 })
  await page.goto(
    "/hub/data?scenario=populated&kind=datasets&groupBy=session&view=grouped"
  )
  await page.waitForLoadState("networkidle")
  await page.addStyleTag({
    content: ".group-directory-results { min-height: 200rem }",
  })
  const pane = page.locator(".group-directory-card")
  const divider = page.getByRole("separator", { name: "Resize sessions list" })
  await page.mouse.move(900, 500)
  await page.mouse.wheel(0, 1500)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000)
  const toolbar = (await page
    .locator('[data-slot="collection-toolbar"]')
    .boundingBox())!
  const box = (await pane.boundingBox())!
  expect(box.y).toBeCloseTo(toolbar.y + toolbar.height, 0)
  expect(box.y + box.height).toBeCloseTo(720, 0)
  expect((await divider.boundingBox())!.height).toBeCloseTo(box.height, 0)

  await page.setViewportSize({ height: 500, width: 1280 })
  await expect.poll(async () => (await pane.boundingBox())!.y).toBeLessThan(0)
})

test("snaps the group list into the toolbar while its divider is dragged closed", async ({
  page,
}) => {
  await page.setViewportSize({ height: 800, width: 1280 })
  await page.goto(
    "/hub/data?scenario=populated&kind=datasets&groupBy=session&view=grouped"
  )
  await page.waitForLoadState("networkidle")
  const groups = page.locator(".group-directory-card")
  const show = page.getByRole("button", { name: "Show sessions" })
  const box = (await page
    .getByRole("separator", { name: "Resize sessions list" })
    .boundingBox())!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width / 2, y)
  await page.mouse.down()
  await page.mouse.move(box.x - 250, y, { steps: 6 })
  await expect(show).toBeVisible()
  await expect(groups).toBeHidden()

  await page.mouse.move(box.x, y, { steps: 6 })
  await expect(groups).toBeVisible()
  await page.mouse.move(box.x - 250, y, { steps: 6 })
  await page.mouse.up()
  await expect(groups).toBeHidden()
  await expect(show).toBeVisible()
})

test("resizes and hides the side-by-side group list from its divider", async ({
  page,
}) => {
  await page.setViewportSize({ height: 800, width: 1280 })
  await page.goto(
    "/hub/data?scenario=populated&kind=datasets&groupBy=session&view=grouped"
  )
  await page.waitForLoadState("networkidle")
  const groups = page.locator(".group-directory-card")
  const divider = page.getByRole("separator", { name: "Resize sessions list" })
  await divider.focus()
  await page.keyboard.press("End")
  await expect(divider).toHaveAttribute("aria-valuenow", "50")

  await page.reload()
  await page.waitForLoadState("networkidle")
  await expect(divider).toHaveAttribute("aria-valuenow", "50")
  await divider.focus()
  await page.keyboard.press("Enter")
  await expect(
    page.getByRole("button", { name: "Show sessions" })
  ).toBeFocused()
  await expect(groups).toBeHidden()
})

test("drops Data columns by priority as the window narrows and stacks them below the card width", async ({
  page,
}) => {
  const response = await page.request.get("/hub/data")
  const html = await response.text()
  const scope = /data-table-scope="([^"]+)"/.exec(html)?.[1]
  expect(scope).toBeTruthy()
  expect(html).toMatch(
    new RegExp(
      `@container \\(26rem <= width < [\\d.]+rem\\) \\{ \\[data-table-scope="${scope}"\\]`
    )
  )

  await page.setViewportSize({ height: 900, width: 1440 })
  await page.goto("/hub/data")
  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: "Hide preview panel" }).click()
  const table = page.getByRole("main").getByRole("table")
  const header = (name: string) => table.getByRole("columnheader", { name })
  for (const name of ["Name", "Project", "Owner", "Created", "Updated"]) {
    await expect(header(name)).toBeVisible()
  }

  const container = page.locator('main [data-slot="table-container"]')
  await container.evaluate((element: HTMLElement) => {
    element.style.width = "46rem"
  })
  await expect(header("Owner")).toBeHidden()
  await expect(header("Project")).toBeVisible()
  await expect(header("Name")).toBeVisible()
  await expect(header("Updated")).toBeVisible()

  await container.evaluate((element: HTMLElement) => {
    element.style.width = "24rem"
  })
  await expect(table.locator("thead")).toBeHidden()
  const row = table.locator("tbody tr").first()
  const label = (column: string) =>
    row
      .locator(`td[data-column="${column}"]`)
      .evaluate((cell) => getComputedStyle(cell, "::before").content)
  await expect(row.locator('td[data-column="owner"]')).toBeVisible()
  expect(await label("owner")).toBe('"Owner: "')
  await expect(row.locator('td[data-column="updated"]')).toBeVisible()
  expect(await label("updated")).toBe('"Updated: "')
})
