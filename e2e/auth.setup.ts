import { expect, test as setup } from "@playwright/test"
import { account } from "./support"

setup("sign in the Phase 03 test account", async ({ page }) => {
  // Most of this time is the dev server compiling routes on first visit (slow disks take minutes).
  setup.setTimeout(600_000)
  const { email, password } = account()
  await page.goto("/sign-in")
  // A click that toggles the button only lands after hydration. Filling earlier is wiped.
  const reveal = page.locator("#password").locator("xpath=..").getByRole("button")
  await expect(async () => {
    if ((await reveal.getAttribute("aria-pressed")) !== "true") await reveal.click()
    await expect(reveal).toHaveAttribute("aria-pressed", "true", { timeout: 1000 })
  }).toPass()
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
  // A fresh dev server compiles /today on this first redirect, which can take well over 10 s.
  await expect(page).toHaveURL(/\/today/, { timeout: 60_000 })
  await page.context().storageState({ path: "e2e/.auth/p3.json" })
  // Dev server compiles routes on first visit; warm them so test timeouts measure the app, not the compiler.
  for (const path of ["/inbox", "/inbox/import", "/pipeline", "/pipeline/00000000-0000-4000-8000-000000000000", "/companies", "/contacts", "/settings"]) {
    await page.goto(path)
  }
})
