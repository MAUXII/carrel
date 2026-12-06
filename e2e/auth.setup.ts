import { expect, test as setup } from "@playwright/test"
import { account } from "./support"

setup("sign in the Phase 03 test account", async ({ page }) => {
  const { email, password } = account()
  await page.goto("/sign-in")
  // Inputs typed before hydration are reset by React: wait for the client bundle.
  await page.waitForLoadState("networkidle")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
  await expect(page).toHaveURL(/\/today/)
  await page.context().storageState({ path: "e2e/.auth/p3.json" })
  // Dev server compiles routes on first visit; warm them so test timeouts measure the app, not the compiler.
  for (const path of ["/inbox", "/inbox/import", "/pipeline", "/pipeline/00000000-0000-4000-8000-000000000000", "/companies", "/contacts", "/settings"]) {
    await page.goto(path)
  }
})
