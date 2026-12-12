import { expect, test } from "@playwright/test"
import { axe } from "./support"

// Signed-out visitors: the landing page and the demo (D-21) never need an account.
test.use({ storageState: { cookies: [], origins: [] } })

test("Landing: explains Carrel and links to sign-up and the demo", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1, name: "A calm place for your job search." })).toBeVisible()
  await expect(page.getByRole("link", { name: "Create your workspace" })).toHaveAttribute("href", "/sign-up")
  expect(await axe(page)).toEqual([])
  await page.getByRole("link", { name: "Try the demo" }).click()
  await expect(page).toHaveURL(/\/demo$/)
  await expect(page.getByRole("heading", { level: 1, name: "Good morning, Sam" })).toBeVisible()
})

test("Demo: every section renders fictional data and passes axe", async ({ page }) => {
  for (const [path, heading] of [
    ["/demo", "Good morning, Sam"],
    ["/demo/inbox", "Inbox"],
    ["/demo/pipeline", "Pipeline"],
    ["/demo/calendar", "Calendar"],
  ] as const) {
    await page.goto(path)
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible()
    await expect(page.getByText("Demo with fictional people and companies. Nothing here is saved.")).toBeVisible()
    await expect(page.getByRole("navigation", { name: "Demo sections" }).getByRole("link", { name: heading === "Good morning, Sam" ? "Today" : heading })).toHaveAttribute("aria-current", "page")
    expect(await axe(page)).toEqual([])
  }
})

test("Demo Inbox: read a posting, then decide, all without saving", async ({ page }) => {
  await page.goto("/demo/inbox")
  await page.waitForLoadState("networkidle")
  const title = "Staff Product Designer"
  await page.getByRole("button", { name: `Show posting: ${title}` }).click()
  await expect(page.getByRole("region", { name: `Posting text for ${title}` })).toContainText("operator console")
  expect(await axe(page)).toEqual([])
  await page.getByRole("button", { name: `Move to Pipeline: ${title}` }).click()
  await expect(page.getByRole("status")).toHaveText(`Moved to Pipeline: ${title}. In the demo nothing is saved.`)
  await expect(page.getByRole("button", { name: `Move to Pipeline: ${title}` })).toHaveCount(0)
})

test("Security headers: CSP still lets GitHub sign-in leave for GitHub", async ({ page }) => {
  const res = await page.goto("/sign-in")
  const csp = res?.headers()["content-security-policy"] ?? ""
  expect(csp).toContain("frame-ancestors 'none'")
  expect(res?.headers()["x-content-type-options"]).toBe("nosniff")
  const blocked: string[] = []
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text())) blocked.push(m.text())
  })
  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: /GitHub/ }).click()
  await page.waitForURL(/github\.com/, { timeout: 30_000 })
  expect(blocked).toEqual([])
})
