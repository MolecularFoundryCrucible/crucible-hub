import { expect, test } from "../fixtures"

const sequenceButton = /^Change resource sequence/

test("steps through the default sequence and keeps it", async ({ page }) => {
  await page.goto("/hub/samples/01J6Y8N4Q2R7M9K3T5V0W1X2Z5")
  const trigger = page.getByRole("button", { name: sequenceButton })
  await expect(trigger).toContainText("in this project")
  const label = await trigger.textContent()

  await page.keyboard.press("ArrowRight")
  await expect(page).toHaveURL(/samples\/01J6Y8N4Q2R7M9K3T5V0W1X2Z6/)
  await expect(trigger).toHaveText(label!)

  await page.getByRole("button", { name: /^Previous item/ }).click()
  await expect(page).toHaveURL(/samples\/01J6Y8N4Q2R7M9K3T5V0W1X2Z5/)
  await expect(trigger).toHaveText(label!)
})

test("does not carry an open edit over to the next record", async ({
  page,
}) => {
  await page.goto("/hub/samples/01J6Y8N4Q2R7M9K3T5V0W1X2Z5")
  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: "Edit summary" }).click()
  await page.getByRole("textbox", { name: "Name" }).fill("Edited on A")
  await page.getByRole("button", { name: /^Next item/ }).click()
  await page.getByRole("button", { name: /^Discard/ }).click()

  await expect(
    page.getByRole("heading", { level: 1, name: "NiFe oxide catalyst B" })
  ).toBeVisible()
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveCount(0)
})
