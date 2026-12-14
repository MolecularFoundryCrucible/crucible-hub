import { expect, test } from "../fixtures"
import { expectAccessibleInBothThemes } from "../accessibility"

test("opens profile management from the account avatar, saves changes, and protects unsaved edits", async ({
  page,
}) => {
  const mutationRequests: string[] = []
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      request.url().includes("/hub/_serverFn/")
    ) {
      mutationRequests.push(request.url())
    }
  })

  await page.goto("/hub/?scenario=populated")
  await page.waitForLoadState("networkidle")
  const accountMenu = page.getByRole("button", { name: /account menu$/ })
  const profileAction = page.getByRole("menuitem", { name: "My profile" })
  await expect(accountMenu).toBeEnabled()
  await expect
    .poll(async () => {
      if (await profileAction.isVisible()) return true
      await accountMenu.click()
      return profileAction.isVisible()
    })
    .toBe(true)
  await profileAction.click()

  await expect(page).toHaveURL(/\/hub\/account\?scenario=populated/)
  await expect(
    page.getByRole("heading", { level: 1, name: "Avery Chen" })
  ).toBeVisible()
  await expect(
    page.getByRole("main").getByText("My profile", { exact: true })
  ).toBeVisible()
  await expect(page.getByLabel("First name")).toHaveCount(0)
  await expect(page.getByText("avery.chen@example.invalid")).toBeVisible()
  await page.getByRole("button", { name: "Edit profile" }).click()
  await expect(page.getByLabel("First name")).toHaveValue("Avery")
  await expect(page.getByLabel("Email")).toHaveValue(
    "avery.chen@example.invalid"
  )

  const nameHint = page.getByText(
    "Add your name so collaborators can recognize you."
  )
  await expect(nameHint).toHaveCount(0)
  await page.getByLabel("First name").fill("")
  await page.getByLabel("Last name").fill("")
  await expect(nameHint).toBeVisible()
  await page.getByLabel("Last name").fill("Chen")
  await expect(nameHint).toHaveCount(0)

  await page.getByLabel("First name").fill("Averie")
  await page.getByLabel("Username").fill("averie_chen")
  await page.getByRole("button", { name: "Save", exact: true }).click()

  await expect(page.getByText("Profile saved")).toBeVisible()
  await expect(
    page.getByRole("heading", { level: 1, name: "Averie Chen" })
  ).toBeVisible()
  await expect(
    page.getByRole("definition").filter({ hasText: /^Averie Chen$/ })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: /account menu$/ })
  ).toContainText("averie_chen")
  expect(mutationRequests).toHaveLength(1)

  await page.setViewportSize({ width: 720, height: 900 })
  await page.getByRole("button", { name: "Edit profile" }).click()
  await page.getByLabel("Username").fill("Invalid username")
  await expect(
    page.getByText(
      "Start with a lowercase letter and use lowercase letters, numbers, hyphens, or underscores."
    )
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Save", exact: true })
  ).toBeDisabled()

  await expectAccessibleInBothThemes(page)

  await page.getByRole("button", { name: "Expand navigation" }).click()
  await page
    .getByRole("dialog", { name: "Navigation" })
    .getByRole("link", { name: "Home", exact: true })
    .click()
  const discardDialog = page.getByRole("alertdialog", {
    name: "Discard unsaved changes?",
  })
  await expect(discardDialog).toBeVisible()
  await discardDialog.getByRole("button", { name: "Discard changes" }).click()
  await expect(page).toHaveURL(/\/hub\/\?scenario=populated/)
})

test("sends an old Security link to the matching profile section", async ({
  page,
}) => {
  await page.goto("/hub/account/security#api-keys")
  await expect(page).toHaveURL(/\/hub\/account\/api-keys$/)
  await expect(
    page
      .getByRole("navigation", { name: "Profile sections" })
      .getByRole("link", { name: "API keys" })
  ).toHaveAttribute("aria-current", "page")
  await expect(
    page.getByRole("heading", { level: 2, name: "API keys" })
  ).toBeVisible()
})

test("keeps a dialog footer at the bottom edge, one gap below the content", async ({
  page,
}) => {
  await page.goto("/hub/account/api-keys")
  await page
    .getByRole("button", { name: "Actions for Analysis workstation" })
    .click()
  await page.getByRole("menuitem", { name: /Revoke/ }).click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog).toBeVisible()
  const box = async (selector: string) =>
    (await dialog.locator(selector).first().boundingBox())!
  const dialogBox = (await dialog.boundingBox())!
  const header = await box('[data-slot="alert-dialog-header"]')
  const footer = await box('[data-slot="alert-dialog-footer"]')
  expect(footer.y - (header.y + header.height)).toBeCloseTo(16, 0)
  expect(
    dialogBox.y + dialogBox.height - (footer.y + footer.height)
  ).toBeCloseTo(0, 0)
})
