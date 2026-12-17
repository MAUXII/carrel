import { createClient } from "@supabase/supabase-js"
import type { Locator, Page } from "@playwright/test"

export function account() {
  const email = process.env.E2E_P3_EMAIL
  const password = process.env.E2E_P3_PASSWORD
  if (!email || !password) throw new Error("Set E2E_P3_EMAIL and E2E_P3_PASSWORD in .env.test.local")
  return { email, password }
}

/**
 * Deletes every CRM row the test account owns, signed in as that account:
 * RLS limits the deletes to its own data. Stages are reset to the defaults.
 */
export async function resetAccount() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new Error("Supabase env vars missing")
  const db = createClient(url, key, { auth: { persistSession: false } })
  const { email, password } = account()
  const { data, error } = await db.auth.signInWithPassword({ email, password })
  if (error || !data.user) throw new Error(`E2E sign-in failed: ${error?.message}`)
  const uid = data.user.id
  for (let attempt = 0; attempt < 20; attempt++) {
    const listed = await db.storage.from("documents").list(uid, { limit: 100 })
    if (listed.error) throw new Error(`reset storage: ${listed.error.message}`)
    if (!listed.data?.length) break
    const removed = await db.storage.from("documents").remove(listed.data.map((entry) => `${uid}/${entry.name}`))
    if (removed.error) throw new Error(`reset storage: ${removed.error.message}`)
  }
  for (const table of [
    "interview_participants",
    "interviews",
    "application_documents",
    "documents",
    "calendar_feeds",
    "tasks",
    "application_contacts",
    "applications",
    "opportunities",
    "idempotency_keys",
    "rate_limit_buckets",
    "agent_grants",
    "contacts",
    "companies",
    "imports",
  ]) {
    const { error: e } = await db.from(table).delete().eq("user_id", uid)
    if (e) throw new Error(`reset ${table}: ${e.message}`)
  }
  const defaults = [
    ["Interested", "active"],
    ["Applied", "applied"],
    ["Interviewing", "interviewing"],
    ["Offer", "offer"],
    ["Accepted", "closed_won"],
    ["Closed", "closed_lost"],
  ] as const
  const { data: stages } = await db.from("pipeline_stages").select("id, name, kind, position").order("position")
  const extra = (stages ?? []).slice(defaults.length)
  if (extra.length) await db.from("pipeline_stages").delete().in("id", extra.map((s) => s.id))
  const keep = (stages ?? []).slice(0, defaults.length)
  // Park positions out of the way first: (user_id, position) is unique.
  for (const [i, s] of keep.entries()) await db.from("pipeline_stages").update({ position: 100 + i }).eq("id", s.id)
  for (const [i, s] of keep.entries()) {
    await db.from("pipeline_stages").update({ position: i, name: defaults[i][0], kind: defaults[i][1] }).eq("id", s.id)
  }
  for (let i = keep.length; i < defaults.length; i++) {
    await db.from("pipeline_stages").insert({ user_id: uid, position: i, name: defaults[i][0], kind: defaults[i][1] })
  }
  await db.auth.signOut()
}

export async function todayKey(page: Page) {
  return page.evaluate(() => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()))
}

/** Runs axe-core in the page and returns serious and critical violations. */
export async function axe(page: Page) {
  // A control mid-transition (a button leaving its disabled look, a toast fading) reads as low contrast.
  await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))), new Promise((r) => setTimeout(r, 2000))]))
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" })
  return page.evaluate(async () => {
    // @ts-expect-error injected global
    const r = await window.axe.run(document, { resultTypes: ["violations"] })
    return (r.violations as { id: string; impact: string; nodes: { target: string[] }[] }[])
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)
  })
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Opens a Carrel Select (Radix or searchable) and picks the option whose label starts with `label`. */
export async function choose(page: Page, trigger: Locator, label: string) {
  await trigger.click()
  await page.getByRole("option", { name: new RegExp(`^${escapeRegExp(label)}`) }).click()
}

/** Opens a Carrel DatePicker and picks a "YYYY-MM-DD" day, paging months forward if needed. */
export async function pickDate(page: Page, trigger: Locator, key: string) {
  await trigger.click()
  const day = page.locator(`[data-day="${key}"]`)
  for (let i = 0; i < 24 && !(await day.count()); i++) await page.getByRole("button", { name: "Next month" }).click()
  await day.click()
}

/** The text a DatePicker trigger shows for a "YYYY-MM-DD" key, e.g. "Mar 2, 2026". */
export function dateLabel(key: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`))
}
