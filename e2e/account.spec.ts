import { expect, test } from "@playwright/test"
import { axe } from "./support"

// The real delete runs in pgTAP (supabase/tests/rls_phase06.test.sql): deleting the shared
// test account here would break every other spec. This checks the guard rails in the UI.
test("Settings: Delete account asks for the exact phrase and can be cancelled", async ({ page }) => {
  await page.goto("/settings")
  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: "Delete account" }).click()
  const dialog = page.getByRole("dialog", { name: "Delete your account?" })
  await expect(dialog).toBeVisible()
  const confirm = dialog.getByRole("button", { name: "Delete account" })
  await expect(confirm).toBeDisabled()
  const input = dialog.getByLabel("Type “delete my account” to confirm")
  await input.fill("delete my acc")
  await expect(confirm).toBeDisabled()
  await input.fill("delete my account")
  await expect(confirm).toBeEnabled()
  expect(await axe(page)).toEqual([])
  await dialog.getByRole("button", { name: "Cancel" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("button", { name: "Delete account" })).toBeFocused()
})

test("Account deleted page is public", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const page = await context.newPage()
  await page.goto("/account-deleted")
  await expect(page.getByRole("heading", { name: "Your account is deleted" })).toBeVisible()
  expect(await axe(page)).toEqual([])
  await context.close()
})
