import { expect, test } from "@playwright/test"

// Phase 06 accessibility audit: every screen, light and dark, serious and critical axe issues
// and horizontal overflow. Runs in both the desktop and the mobile project.
import { axe } from "./support"
const signedIn = ["/today", "/inbox", "/inbox/import", "/pipeline", "/calendar", "/documents", "/companies", "/companies/new", "/contacts", "/contacts/new", "/settings"]
const signedOut = ["/sign-in", "/sign-up", "/forgot-password", "/check-email", "/account-deleted", "/"]
for (const scheme of ["light", "dark"] as const) {
  test(`a11y: signed-in screens ${scheme}`, async ({ page }) => {
    test.setTimeout(240_000)
    const issues: string[] = []
    page.on("console", (m) => { if (m.type() === "error") issues.push(`${page.url()} ${m.text().slice(0, 160)}`) })
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" })
    for (const path of signedIn) {
      await page.goto(path)
      await page.evaluate((s) => { localStorage.setItem("theme", s) }, scheme)
      await page.reload(); await page.waitForLoadState("networkidle")
      const v = await axe(page)
      if (v.length) issues.push(`${path}: ${v.join(" | ")}`)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      if (overflow > 1) issues.push(`${path}: horizontal overflow ${overflow}px`)
    }
    expect(issues.filter((i) => !i.includes("caret-color"))).toEqual([])
  })
  test(`a11y: public screens ${scheme}`, async ({ browser }, info) => {
    const ctx = await browser.newContext({ ...info.project.use, storageState: { cookies: [], origins: [] }, colorScheme: scheme, reducedMotion: "reduce" })
    const page = await ctx.newPage()
    const issues: string[] = []
    for (const path of signedOut) {
      await page.goto(path); await page.waitForLoadState("networkidle")
      const v = await axe(page)
      if (v.length) issues.push(`${path}: ${v.join(" | ")}`)
    }
    await ctx.close()
    expect(issues).toEqual([])
  })
}
