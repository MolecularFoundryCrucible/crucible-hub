import type { Page } from "@playwright/test"

import { expect, test } from "../fixtures"

const dataUrl = "/hub/data?scenario=populated&kind=datasets"

test.describe.configure({ mode: "serial" })

function watchSaves(page: Page) {
  const saves: string[] = []
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      request.url().includes("/hub/_serverFn/")
    ) {
      saves.push(request.url())
    }
  })
  return saves
}

async function openData(page: Page) {
  await page.setViewportSize({ height: 900, width: 1440 })
  await page.goto(dataUrl)
  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: "Hide preview panel" }).click()
}

async function drag(page: Page, name: string, dx: number) {
  const separator = page.getByRole("separator", { name })
  let previous = -1
  await expect
    .poll(async () => {
      const x = (await separator.boundingBox())!.x
      const settled = x === previous
      previous = x
      return settled
    })
    .toBe(true)
  const box = (await separator.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y, { steps: 8 })
  await page.mouse.up()
}

test.afterEach(async ({ page }) => {
  await page.setViewportSize({ height: 900, width: 1440 })
  await page.goto(dataUrl)
  await page.waitForLoadState("networkidle")
  const reset = page.getByRole("button", { name: "Reset columns" })
  await page.getByRole("button", { name: "Choose columns" }).click()
  const saved = page.waitForRequest(
    (request) =>
      request.method() === "POST" && request.url().includes("/hub/_serverFn/")
  )
  await reset.click()
  await saved
  await page.waitForLoadState("networkidle")
})

test("saves a resized column once after release and never overflows the table", async ({
  page,
}) => {
  await openData(page)
  const saves = watchSaves(page)
  const container = page.locator('main [data-slot="table-container"]')
  const overflow = () =>
    container.evaluate((element) => element.scrollWidth - element.clientWidth)

  await drag(page, "Resize Owner column", -80)
  await expect.poll(() => saves.length).toBe(1)
  await page.waitForLoadState("networkidle")
  expect(saves).toHaveLength(1)
  expect(await overflow()).toBeLessThanOrEqual(0)

  await drag(page, "Resize Owner column", 2000)
  await page.waitForLoadState("networkidle")
  expect(await overflow()).toBeLessThanOrEqual(0)
  await drag(page, "Resize Owner column", -2000)
  await page.waitForLoadState("networkidle")
  expect(await overflow()).toBeLessThanOrEqual(0)
})

test("keeps a column visible after dragging it to its maximum width", async ({
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1443 })
  await page.goto(dataUrl)
  await page.waitForLoadState("networkidle")
  await drag(page, "Resize Project column", -2000)
  await page.waitForLoadState("networkidle")
  await expect(
    page.getByRole("main").locator('th[data-column="project"]')
  ).toBeVisible()
})

test("saves nothing when the window width changes", async ({ page }) => {
  await openData(page)
  const saves = watchSaves(page)
  await page.setViewportSize({ height: 900, width: 900 })
  await page.setViewportSize({ height: 900, width: 1440 })
  await page.waitForLoadState("networkidle")
  await page.waitForTimeout(500)
  expect(saves).toEqual([])
})

test("renders the saved columns on the server after a menu change", async ({
  page,
}) => {
  await openData(page)
  const saves = watchSaves(page)
  await page.getByRole("button", { name: "Choose columns" }).focus()
  await page.keyboard.press("Enter")
  for (const name of ["Owner", "Size"]) {
    const checkbox = page.getByRole("checkbox", { name })
    for (let step = 0; step < 20; step++) {
      if (
        await checkbox.evaluate((element) => element === document.activeElement)
      )
        break
      await page.keyboard.press("Tab")
    }
    await expect(checkbox).toBeFocused()
    await page.keyboard.press("Space")
  }
  await expect.poll(() => saves.length).toBe(2)
  await page.waitForLoadState("networkidle")

  const html = await (await page.request.get(dataUrl)).text()
  const head = /<thead[\s\S]*?<\/thead>/.exec(html)?.[0] ?? ""
  expect(head).toMatch(/>Size</)
  expect(head).not.toMatch(/>Owner</)

  await page.reload()
  await page.waitForLoadState("networkidle")
  const table = page.getByRole("main").getByRole("table")
  await expect(table.locator('th[data-column="size"]')).toHaveCount(1)
  await expect(table.locator('th[data-column="owner"]')).toHaveCount(0)
})
