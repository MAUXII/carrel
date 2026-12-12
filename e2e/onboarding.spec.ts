import { expect, test } from "@playwright/test"
import { axe, resetAccount } from "./support"

test.beforeAll(async () => {
  await resetAccount()
})
test.afterAll(async () => {
  await resetAccount()
})

test("Onboarding: Get started tracks real steps and can be hidden", async ({ page }) => {
  await page.goto("/today")
  await page.waitForLoadState("networkidle")
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Get started" }) })
  await expect(card).toBeVisible()
  await expect(card.getByText("Save your first job (to do)")).toBeVisible()
  expect(await axe(page)).toEqual([])

  // The step opens Quick Add; saving a job marks it done.
  await card.getByRole("button", { name: "Add a job" }).click()
  const dialog = page.getByRole("dialog", { name: "Add opportunity" })
  await dialog.getByLabel("Job title").fill("Onboarding Analyst")
  await dialog.getByRole("button", { name: "Add to Inbox" }).click()
  await expect(dialog).toBeHidden()
  await page.reload()
  await expect(card.getByText("Save your first job (done)")).toBeVisible()

  await card.getByRole("button", { name: "Hide Get started" }).click()
  await expect(page.getByRole("heading", { name: "Get started" })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Get started" })).toHaveCount(0)
})
