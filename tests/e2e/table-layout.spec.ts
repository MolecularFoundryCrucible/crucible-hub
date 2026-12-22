import type { Locator, Page } from "@playwright/test"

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

function visibleColumns(headers: Locator) {
  return headers.evaluateAll((elements) =>
    elements
      .filter((element) => element.getBoundingClientRect().width > 0)
      .map((element) => element.getAttribute("data-column"))
  )
}

async function settle(locator: Locator) {
  let previous = -1
  await expect
    .poll(async () => {
      const x = (await locator.boundingBox())!.x
      const settled = x === previous
      previous = x
      return settled
    })
    .toBe(true)
}

async function drag(
  page: Page,
  name: string,
  dx: number,
  whileHeld?: () => Promise<void>
) {
  const separator = page.getByRole("separator", { name })
  await settle(separator)
  const box = (await separator.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y, { steps: 8 })
  await whileHeld?.()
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

test("resizing a column compacts the columns after it, then scrolls the table sideways", async ({
  page,
}) => {
  await openData(page)
  const saves = watchSaves(page)
  const container = page.locator('main [data-slot="table-container"]')
  const headers = page.locator("main thead th[data-column]")
  const name = page.locator('main th[data-column="name"]')
  const project = page.locator('main th[data-column="project"]')
  await settle(project)
  const columns = await visibleColumns(headers)
  const before = {
    name: (await name.boundingBox())!,
    project: (await project.boundingBox())!,
  }

  const open = page.locator('main th[data-column="open"]')
  const overflow = () =>
    container.evaluate((element) => element.scrollWidth - element.clientWidth)

  await drag(page, "Resize Project column", 80, async () => {
    expect((await open.boundingBox())!.width).toBeGreaterThan(40)
    expect(await overflow()).toBe(0)
  })
  await expect.poll(() => saves.length).toBe(1)
  await page.waitForLoadState("networkidle")
  expect(saves).toHaveLength(1)
  const after = {
    name: (await name.boundingBox())!,
    project: (await project.boundingBox())!,
  }
  expect(Math.abs(after.name.width - before.name.width)).toBeLessThanOrEqual(2)
  expect(Math.abs(after.project.x - before.project.x)).toBeLessThanOrEqual(2)
  expect(
    Math.abs(after.project.width - before.project.width - 80)
  ).toBeLessThanOrEqual(2)
  expect(await overflow()).toBe(0)

  for (const width of [1240, 1700]) {
    await page.setViewportSize({ height: 900, width })
    await settle(open)
    expect(await overflow()).toBe(0)
    expect((await open.boundingBox())!.width).toBeLessThan(56)
  }
  await page.setViewportSize({ height: 900, width: 1440 })

  await drag(page, "Resize Project column", 2000)
  await page.waitForLoadState("networkidle")
  expect(await overflow()).toBeGreaterThan(0)
  expect(await visibleColumns(headers)).toEqual(expect.arrayContaining(columns))

  await container.evaluate((element) => {
    element.scrollLeft = element.scrollWidth
  })
  const edge = (await container.boundingBox())!.x
  await expect
    .poll(async () => Math.abs((await name.boundingBox())!.x - edge))
    .toBeLessThanOrEqual(2)
})

test("double-clicking a divider fits the column to its content", async ({
  page,
}) => {
  await openData(page)
  const name = page.locator('main th[data-column="name"]')
  const project = page.locator('main th[data-column="project"]')
  const cut = () =>
    page
      .locator('main td[data-column="project"] *')
      .evaluateAll((elements) =>
        elements.some(
          (element) => element.scrollWidth > element.clientWidth + 1
        )
      )
  await settle(project)
  await drag(page, "Resize Project column", -160)
  await page.waitForLoadState("networkidle")
  expect(await cut()).toBe(true)
  const before = (await name.boundingBox())!.width

  await page
    .getByRole("separator", { name: "Resize Project column" })
    .dblclick()
  await expect.poll(cut).toBe(false)
  expect((await project.boundingBox())!.width).toBeLessThan(256)
  expect(Math.abs((await name.boundingBox())!.width - before)).toBeLessThan(2)
})

test("shows a column turned on in the menu next to the default columns", async ({
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1920 })
  await page.goto(dataUrl)
  await page.waitForLoadState("networkidle")
  const headers = page.locator("main thead th[data-column]")
  const columns = () => visibleColumns(headers)
  const defaults = await columns()

  await page.getByRole("button", { name: "Choose columns" }).click()
  await page.getByRole("checkbox", { name: "Instrument" }).click()
  await page.waitForLoadState("networkidle")
  await page.keyboard.press("Escape")

  const instrument = page.locator('main th[data-column="instrument"]')
  await instrument.scrollIntoViewIfNeeded()
  await expect(instrument).toBeVisible()
  expect(await columns()).toEqual(expect.arrayContaining(defaults))
})

test("resetting columns brings back the default fit", async ({ page }) => {
  await openData(page)
  const container = page.locator('main [data-slot="table-container"]')
  await drag(page, "Resize Project column", 2000)
  await expect(
    page.locator("main table.data-table[data-customized]")
  ).toHaveCount(1)
  await page.waitForLoadState("networkidle")
  expect(
    await container.evaluate(
      (element) => element.scrollWidth - element.clientWidth
    )
  ).toBeGreaterThan(0)

  const saved = page.waitForRequest(
    (request) =>
      request.method() === "POST" && request.url().includes("/hub/_serverFn/")
  )
  await page.getByRole("button", { name: "Choose columns" }).click()
  await page.getByRole("button", { name: "Reset columns" }).click()
  await saved
  await page.waitForLoadState("networkidle")
  await expect
    .poll(() =>
      container.evaluate((element) => element.scrollWidth - element.clientWidth)
    )
    .toBeLessThanOrEqual(0)

  await page.setViewportSize({ height: 900, width: 736 })
  const table = page.getByRole("main").getByRole("table")
  await expect(table.locator('th[data-column="project"]')).toBeVisible()
  await expect(table.locator('th[data-column="owner"]')).toBeHidden()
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

test("keeps the column headers over the empty message", async ({ page }) => {
  await page.setViewportSize({ height: 900, width: 1440 })
  await page.goto(
    "/hub/data?scenario=populated&kind=datasets&createdFrom=2099-01-01"
  )
  await page.waitForLoadState("networkidle")
  const table = page.getByRole("main").getByRole("table")
  await expect(table.locator('th[data-column="name"]')).toBeVisible()
  await expect(table.getByText("No datasets match these filters")).toBeVisible()
})

test("dragging the Owner header before Project reorders the columns and saves once", async ({
  page,
}) => {
  await openData(page)
  const saves = watchSaves(page)
  const headers = page.locator("main thead th[data-column]")
  const owner = page.locator('main th[data-column="owner"]')
  const project = page.locator('main th[data-column="project"]')
  await settle(project)
  await settle(owner)
  const before = await visibleColumns(headers)
  expect(before.indexOf("project")).toBeLessThan(before.indexOf("owner"))

  const from = (await owner.boundingBox())!
  const to = (await project.boundingBox())!
  const y = from.y + from.height / 2
  await page.mouse.move(from.x + from.width / 2, y)
  await page.mouse.down()
  await page.mouse.move(to.x + 8, y, { steps: 12 })
  await page.mouse.up()

  await expect.poll(() => saves.length).toBe(1)
  await page.waitForLoadState("networkidle")
  await expect(page.locator("main [data-view-transition]")).toHaveCount(0)
  const after = await visibleColumns(headers)
  expect(after.indexOf("owner")).toBeLessThan(after.indexOf("project"))
  expect(saves).toHaveLength(1)
})

test("keeps the Choose columns button in view after widening a column past the table", async ({
  page,
}) => {
  await openData(page)
  const container = page.locator('main [data-slot="table-container"]')
  await drag(page, "Resize Project column", 2000)
  await expect(
    page.locator("main table.data-table[data-customized]")
  ).toHaveCount(1)
  await page.waitForLoadState("networkidle")
  await expect(page.locator("main [data-view-transition]")).toHaveCount(0)
  expect(
    await container.evaluate(
      (element) => element.scrollWidth - element.clientWidth
    )
  ).toBeGreaterThan(0)

  const button = page.getByRole("button", { name: "Choose columns" })
  const box = (await button.boundingBox())!
  const bounds = (await container.boundingBox())!
  const viewport = page.viewportSize()!
  expect(box.x).toBeGreaterThanOrEqual(bounds.x - 1)
  expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1)
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
})
