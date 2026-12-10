import { expect, test } from "../fixtures"
import { expectAccessibleInBothThemes } from "../accessibility"

const sample = "01J6Y8N4Q2R7M9K3T5V0W1X2Z5"

for (const [name, path, heading] of [
  ["sign-in", "/hub/auth/sign-in", "Sign in to Crucible"],
  [
    "grouped data",
    "/hub/data?scenario=populated&view=grouped&groupBy=sample_type",
    "Sample types",
  ],
  [
    "the preview pane",
    `/hub/data?scenario=populated&preview=${sample}`,
    "NiFe oxide catalyst A",
  ],
  [
    "a Manage page",
    `/hub/samples/${sample}/manage?scenario=populated`,
    "Access management",
  ],
] as const) {
  test(`has no accessibility violations on ${name} in either theme`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto(path)
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("heading", { name: heading })).toBeVisible()
    await expectAccessibleInBothThemes(page)
  })
}

test("has no accessibility violations in Administration in either theme", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/hub/?scenario=populated")
  await page.waitForLoadState("networkidle")
  await page.getByRole("switch", { name: "Administrator view" }).click()
  await expect(
    page.getByRole("switch", { name: "Administrator view" })
  ).toBeChecked()
  await page.goto("/hub/admin/users")
  await page.waitForLoadState("networkidle")
  await expect(
    page.getByRole("heading", { level: 1, name: "Users" })
  ).toBeVisible()
  await expectAccessibleInBothThemes(page)
})
