import { expect, test, type Page } from "@playwright/test"
import ICAL from "ical.js"
import { axe, resetAccount, todayKey } from "./support"

test.describe.configure({ mode: "serial" })

test.beforeAll(async () => {
  await resetAccount()
})

test.afterAll(async () => {
  await resetAccount()
})

const ROLE = "Platform Engineer"
const COMPANY = "Northwind Logistics"
const URL = "https://careers.northwind.example/jobs/42?utm_source=newsletter"

async function quickAdd(page: Page, fields: { title: string; company?: string; url?: string; description?: string }) {
  await page.getByRole("button", { name: "Add opportunity" }).first().click()
  const dialog = page.getByRole("dialog", { name: "Add opportunity" })
  await dialog.getByLabel("Job title").fill(fields.title)
  if (fields.company) await dialog.getByLabel("Company").fill(fields.company)
  if (fields.url) await dialog.getByLabel("Link").fill(fields.url)
  if (fields.description) await dialog.getByLabel("Posting text").fill(fields.description)
  await dialog.getByRole("button", { name: "Add to Inbox" }).click()
  return dialog
}

test("J1: capture an opportunity with Quick Add, catch the duplicate, promote it", async ({ page }) => {
  await page.goto("/inbox")
  await expect(page.getByText("Nothing to review")).toBeVisible()

  const dialog = await quickAdd(page, {
    title: ROLE,
    company: COMPANY,
    url: URL,
    description: "Own the deployment platform.\nGo, Kubernetes, Postgres.",
  })
  await expect(dialog).toBeHidden()
  const row = page.getByRole("listitem").filter({ hasText: ROLE })
  await expect(row).toBeVisible()
  await expect(row.getByText("Added by you")).toBeVisible()
  await expect(row.getByText(COMPANY)).toBeVisible()

  // Same link without the tracking parameter: detected as a duplicate, nothing added.
  const dup = await quickAdd(page, { title: "Platform Engineer (again)", url: "careers.northwind.example/jobs/42/" })
  await expect(dup.getByRole("alert")).toContainText("You already saved this link")
  await dup.getByRole("button", { name: "Cancel" }).click()
  await expect(dup).toBeHidden()
  await expect(page.getByRole("listitem").filter({ hasText: "(again)" })).toHaveCount(0)

  // Review the saved posting before deciding.
  await row.getByRole("button", { name: `Show posting: ${ROLE}` }).click()
  await expect(row.getByRole("button", { name: `Hide posting: ${ROLE}` })).toHaveAttribute("aria-expanded", "true")
  await expect(row.getByRole("region", { name: `Posting text for ${ROLE}` })).toContainText("Go, Kubernetes, Postgres.")
  expect(await axe(page)).toEqual([])
  await row.getByRole("button", { name: `Hide posting: ${ROLE}` }).click()
  await expect(row.getByRole("region", { name: `Posting text for ${ROLE}` })).toHaveCount(0)

  await row.getByRole("button", { name: `Move to Pipeline: ${ROLE}` }).click()
  await expect(page.getByText("Nothing to review")).toBeVisible()

  await page.goto("/pipeline")
  const interested = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Interested" }) })
  await expect(interested.getByRole("link", { name: ROLE })).toBeVisible()

  await interested.getByRole("link", { name: ROLE }).click()
  await expect(page.getByRole("heading", { level: 1, name: ROLE })).toBeVisible()
  await expect(page.getByLabel("Posting text")).toContainText("Own the deployment platform.")
  await expect(page.getByRole("combobox", { name: "Stage", exact: true }).locator("option:checked")).toHaveText("Interested")
  expect(await axe(page)).toEqual([])
})

test("Pipeline: keyboard drag and drop asks for the application date (J2), then plans a follow-up shown in Today", async ({ page }) => {
  await page.goto("/pipeline")
  const handle = page.getByRole("button", { name: `Drag ${ROLE}` })
  await handle.focus()
  await page.keyboard.press("Space")
  await page.waitForTimeout(150)
  await page.keyboard.press("ArrowRight")
  await page.waitForTimeout(150)
  await page.keyboard.press("Space")

  // Entering an applied stage requires an explicit date.
  const confirm = page.getByRole("dialog", { name: "Confirm application" })
  await expect(confirm).toBeVisible()
  await expect(confirm).toContainText("never marks a job as applied on its own")
  const today = await todayKey(page)
  await expect(confirm.getByLabel("Date you applied")).toHaveValue(today)
  await confirm.getByRole("button", { name: "I applied" }).click()

  const followUp = page.getByRole("dialog", { name: "Plan a follow-up?" })
  await expect(followUp).toBeVisible()
  // Default is 7 days later; pick today so it shows in Today now.
  await followUp.getByLabel("Follow up on").fill(today)
  await followUp.getByRole("button", { name: "Add follow-up" }).click()
  await expect(followUp).toBeHidden()

  const applied = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Applied" }) })
  await expect(applied.getByRole("link", { name: ROLE })).toBeVisible()
  await expect(applied.getByText("Applied", { exact: true }).last()).toBeVisible()

  await page.goto("/today")
  await expect(page.getByText(`Follow up: ${ROLE}`)).toBeVisible()
})

test("Pipeline: cancelling the date keeps the card where it was; the Move to menu works by keyboard", async ({ page }) => {
  await page.goto("/inbox")
  await quickAdd(page, { title: "Data Analyst", company: "Quarry" })
  await page.getByRole("button", { name: "Move to Pipeline: Data Analyst" }).click()
  await expect(page.getByText("Nothing to review")).toBeVisible()

  await page.goto("/pipeline")
  const menu = page.getByRole("button", { name: "Move Data Analyst to another stage" })
  await menu.focus()
  await page.keyboard.press("Enter")
  await page.getByRole("menuitem", { name: "Applied" }).focus()
  await page.keyboard.press("Enter")
  const confirm = page.getByRole("dialog", { name: "Confirm application" })
  await expect(confirm).toBeVisible()
  await confirm.getByRole("button", { name: "Cancel" }).click()
  const interested = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Interested" }) })
  await expect(interested.getByRole("link", { name: "Data Analyst" })).toBeVisible()

  // A non-applied stage moves straight away.
  await menu.focus()
  await page.keyboard.press("Enter")
  await page.getByRole("menuitem", { name: "Interviewing" }).focus()
  await page.keyboard.press("Enter")
  const interviewing = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Interviewing" }) })
  await expect(interviewing.getByRole("link", { name: "Data Analyst" })).toBeVisible()
  // Focus returns to the moved card's menu, and the save is confirmed before reloading.
  await expect(menu).toBeFocused()
  await expect(page.getByText("Moved to Interviewing")).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Interviewing" }) }).getByRole("link", { name: "Data Analyst" }),
  ).toBeVisible()
  expect(await axe(page)).toEqual([])
})

const IMPORT_FILE = {
  format: "carrel",
  schema_version: 1,
  companies: [{ name: "Quarry", website: "https://quarry.example" }],
  opportunities: [
    { title: "Backend Engineer", company: { name: "Kestrel", website: "https://kestrel.example" }, url: "https://kestrel.example/jobs/7", deadline_at: "2027-01-15", description: "Build APIs." },
    { title: ROLE, company: COMPANY, url: URL },
    { title: "data analyst", company: "quarry" },
    { title: "" },
  ],
  contacts: [{ full_name: "Grace Hopper", email: "grace@kestrel.example", company: "Kestrel", role: "Recruiter" }],
}

test("Import: preview flags duplicates, commits only new rows, and a second run finds nothing new", async ({ page }) => {
  await page.goto("/inbox/import")
  await page.locator("#import-file").setInputFiles({
    name: "jobs.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(IMPORT_FILE)),
  })
  await page.getByRole("button", { name: "Preview import" }).click()
  await expect(page.getByRole("heading", { name: "Review before importing" })).toBeVisible()

  const opps = page.getByRole("region", { name: "Opportunities" })
  await expect(opps.getByRole("listitem").filter({ hasText: "Backend Engineer" }).getByText("New")).toBeVisible()
  await expect(opps.getByRole("listitem").filter({ hasText: ROLE }).getByText("Duplicate", { exact: true })).toBeVisible()
  await expect(opps.getByRole("listitem").filter({ hasText: "data analyst" }).getByText("Possible duplicate")).toBeVisible()
  await expect(opps.getByRole("listitem").filter({ hasText: "Title is required" })).toBeVisible()
  await expect(page.getByRole("region", { name: "Companies" }).getByText("Duplicate", { exact: true })).toBeVisible()
  expect(await axe(page)).toEqual([])

  // New rows: 1 opportunity + 1 contact (Quarry exists, the analyst stays out unless ticked).
  await page.getByRole("button", { name: "Import 2 rows" }).click()
  await expect(page.getByRole("heading", { name: "Import finished" })).toBeVisible()
  await expect(page.getByText("1 opportunities added to your Inbox (1 with a Job Snapshot)")).toBeVisible()
  await expect(page.getByText("1 contacts added")).toBeVisible()

  await page.getByRole("link", { name: "Review in Inbox" }).click()
  const row = page.getByRole("listitem").filter({ hasText: "Backend Engineer" })
  await expect(row.getByText("Imported")).toBeVisible()
  await expect(row.getByText(/Deadline Jan 15/)).toBeVisible()
  await expect(row.getByRole("button", { name: "Show posting: Backend Engineer" })).toBeVisible()

  // Same file again: everything is a duplicate now.
  await page.goto("/inbox/import")
  await page.locator("#import-file").setInputFiles({
    name: "jobs.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(IMPORT_FILE)),
  })
  await page.getByRole("button", { name: "Preview import" }).click()
  await expect(page.getByRole("button", { name: "Nothing new to import" })).toBeDisabled()
})

test("J5: export JSON and CSV; the JSON round-trips through import", async ({ page }) => {
  await page.goto("/settings")
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download JSON" }).click()])
  expect(download.suggestedFilename()).toMatch(/^carrel-export-\d{4}-\d{2}-\d{2}\.json$/)
  const text = (await (await download.createReadStream()).toArray()).join("")
  const data = JSON.parse(text)
  expect(data).toMatchObject({ format: "carrel", schema_version: 1 })
  const titles = data.opportunities.map((o: { title: string }) => o.title).sort()
  expect(titles).toEqual(["Backend Engineer", "Data Analyst", ROLE].sort())
  expect(data.applications).toHaveLength(2)
  expect(data.tasks.some((t: { title: string }) => t.title === `Follow up: ${ROLE}`)).toBe(true)
  const snap = data.opportunities.find((o: { title: string }) => o.title === ROLE)
  expect(snap.description).toContain("Own the deployment platform.")
  expect(snap.company).toMatchObject({ name: COMPANY })

  const csv = await page.request.get("/export/applications.csv")
  expect(csv.status()).toBe(200)
  expect(csv.headers()["content-disposition"]).toContain("attachment")
  const body = await csv.text()
  expect(body).toContain(`${ROLE},${COMPANY},Applied`)

  // Round trip: importing the export into the same workspace adds nothing.
  await page.goto("/inbox/import")
  await page.getByRole("radio", { name: "Paste JSON" }).click()
  await page.getByLabel("JSON").fill(text)
  await page.getByRole("button", { name: "Preview import" }).click()
  await expect(page.getByRole("heading", { name: "Review before importing" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Nothing new to import" })).toBeDisabled()
  const statuses = await page.getByRole("listitem").filter({ has: page.locator("[data-slot=badge]") }).allInnerTexts()
  expect(statuses.length).toBeGreaterThan(0)
  for (const s of statuses) expect(s).not.toMatch(/\bNew\b|Invalid/)
})

test("Search: the command palette finds jobs, companies and contacts", async ({ page }) => {
  await page.goto("/today")
  await page.waitForLoadState("networkidle") // the shortcut listener attaches on hydration
  await page.keyboard.press("Control+k")
  const palette = page.getByRole("dialog", { name: "Command menu" })
  await palette.getByRole("combobox").fill("kestr")
  await expect(palette.getByRole("option", { name: /Backend Engineer/ })).toBeVisible()
  await expect(palette.getByRole("option", { name: /Grace Hopper/ })).toBeVisible()
  await palette.getByRole("combobox").fill("northw")
  await palette.getByRole("option", { name: new RegExp(ROLE) }).click()
  await expect(page.getByRole("heading", { level: 1, name: ROLE })).toBeVisible()
})

test("Stages: add, rename and delete an empty stage; a stage with cards cannot be deleted", async ({ page }) => {
  await page.goto("/pipeline")
  await page.getByRole("button", { name: "Stages" }).click()
  const dialog = page.getByRole("dialog", { name: "Pipeline stages" })
  await dialog.getByLabel("New stage name").fill("Referral asked")
  await dialog.getByRole("button", { name: "Add stage" }).click()
  await expect(dialog.getByLabel("Name of stage 7")).toHaveValue("Referral asked")

  await dialog.getByLabel("Name of stage 7").fill("Referral requested")
  await dialog.getByLabel("Name of stage 7").press("Enter")
  await expect(page.getByText("Stage renamed")).toBeVisible()

  await dialog.getByRole("button", { name: "Delete Applied" }).click()
  await expect(dialog.getByRole("alert")).toContainText("Move or archive the applications")

  await dialog.getByRole("button", { name: "Move Referral requested up" }).click()
  await expect(dialog.getByLabel("Name of stage 6")).toHaveValue("Referral requested")

  await dialog.getByRole("button", { name: "Delete Referral requested" }).click()
  await expect(dialog.getByLabel("Name of stage 6")).toHaveValue("Closed")
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Interested", "Applied", "Interviewing", "Offer", "Accepted", "Closed"])
})

test("Contacts: create a company and a contact, link the contact to an application", async ({ page }) => {
  await page.goto("/companies/new")
  await page.getByLabel("Name").fill("Lumen Labs")
  await page.getByLabel("Website").fill("https://www.lumen.example/about")
  await page.getByRole("button", { name: "Add company" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Lumen Labs" })).toBeVisible()
  await expect(page.getByText("lumen.example")).toBeVisible()

  await page.goto("/contacts/new")
  await page.getByLabel("Name").fill("Ada Lovelace")
  await page.getByLabel("Company").selectOption({ label: "Lumen Labs" })
  await page.getByLabel("Email").fill("not-an-email")
  await page.getByRole("button", { name: "Add contact" }).click()
  await expect(page.getByText("Enter a valid email address.")).toBeVisible()
  // Typed values survive a validation error.
  await expect(page.getByLabel("Name")).toHaveValue("Ada Lovelace")
  await expect(page.getByLabel("Company").locator("option:checked")).toHaveText("Lumen Labs")
  await page.getByLabel("Email").fill("ADA@lumen.example")
  await page.getByRole("button", { name: "Add contact" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Ada Lovelace" })).toBeVisible()
  await expect(page.getByLabel("Email")).toHaveValue("ada@lumen.example")
  expect(await axe(page)).toEqual([])

  await page.goto("/pipeline?view=list")
  await page.getByRole("link", { name: ROLE }).click()
  await expect(page.getByRole("heading", { level: 1, name: ROLE })).toBeVisible()
  await page.getByRole("combobox", { name: "Contact" }).selectOption({ label: "Ada Lovelace · Lumen Labs" })
  await page.getByPlaceholder("Role (e.g. Recruiter)").fill("Hiring manager")
  await page.getByRole("button", { name: "Link", exact: true }).click()
  const people = page.getByRole("region", { name: "People" })
  await expect(people.getByRole("link", { name: "Ada Lovelace" })).toBeVisible()
  await expect(people.getByText("Hiring manager")).toBeVisible()
})

test("J3: schedule an interview, see it on Today and the calendar, then log notes", async ({ page }) => {
  await page.goto("/documents")
  const link = page.locator("form").filter({ hasText: "Or save a link" })
  await link.getByLabel("Title").fill("Northwind resume")
  await link.getByLabel("URL").fill("https://files.example/resume.pdf")
  await link.getByRole("button", { name: "Save link" }).click()
  await expect(page.getByRole("link", { name: "Northwind resume" })).toBeVisible()

  await page.goto("/pipeline")
  await page.getByRole("link", { name: ROLE }).click()
  await expect(page.getByRole("heading", { level: 1, name: ROLE })).toBeVisible()

  const documents = page.getByRole("region", { name: "Documents" })
  await documents.getByLabel("Document").selectOption({ label: "Northwind resume" })
  await documents.getByRole("button", { name: "Attach" }).click()
  const attached = documents.getByRole("listitem").filter({ hasText: "Northwind resume" })
  await expect(attached).toBeVisible()
  await expect(attached).toContainText("Resume sent")

  const interviews = page.getByRole("region", { name: "Interviews" })
  const zone = await interviews.getByLabel("Time zone").inputValue()
  const tomorrow = await page.evaluate((timeZone) => {
    const key = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date())
    const [year, month, day] = key.split("-").map(Number)
    return new Date(Date.UTC(year!, month! - 1, day! + 1)).toISOString().slice(0, 10)
  }, zone)
  await interviews.getByLabel("Title").fill("Hiring manager screen")
  await interviews.getByLabel("Date").fill(tomorrow)
  await interviews.getByLabel("Meeting link").fill("https://meet.example/room")
  await interviews.getByLabel("Interviewer").selectOption({ label: "Ada Lovelace" })
  await interviews.getByLabel("Prep checklist").fill("Review the job snapshot")
  await interviews.getByRole("button", { name: "Add interview" }).click()
  await expect(interviews.getByText("Hiring manager screen")).toBeVisible()
  await expect(interviews.getByRole("paragraph").filter({ hasText: "Ada Lovelace" })).toBeVisible()

  await page.goto("/calendar")
  await expect(page.getByRole("link", { name: "Hiring manager screen" }).first()).toBeVisible()

  await page.goto("/today")
  const upcoming = page.getByRole("region", { name: "Interviews" })
  await expect(upcoming.getByRole("link", { name: "Hiring manager screen" })).toBeVisible()
  await expect(upcoming.getByText("Review the job snapshot")).toBeVisible()

  await upcoming.getByRole("link", { name: "Hiring manager screen" }).click()
  await page.getByLabel("Interview notes").fill("Asked about the platform team.")
  await page.getByRole("button", { name: "Save interview notes" }).click()
  await expect(page.getByText("Notes saved")).toBeVisible()
  await page.getByRole("button", { name: "Mark done" }).click()
  await expect(page.getByText("completed")).toBeVisible()

  await page.getByRole("combobox", { name: "Stage", exact: true }).selectOption({ label: "Interviewing" })
  await expect(page.getByText("Moved to Interviewing")).toBeVisible()
  // axe reads a fading toast as low contrast; check once the toasts are gone.
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0, { timeout: 15_000 })
  expect(await axe(page)).toEqual([])
})

test("Calendar feed: the ICS parses, week and month show the interview, a revoked token is a 404", async ({ page }) => {
  await page.goto("/settings")
  const zone = await page.getByLabel("Time zone").inputValue()
  const tomorrow = await page.evaluate((timeZone) => {
    const key = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date())
    const [year, month, day] = key.split("-").map(Number)
    return new Date(Date.UTC(year!, month! - 1, day! + 1)).toISOString().slice(0, 10)
  }, zone)

  await page.goto(`/calendar?view=week&date=${tomorrow}`)
  await expect(page.getByRole("link", { name: "Week" })).toHaveAttribute("aria-current", "page")
  const event = page.getByRole("article").filter({ hasText: "Hiring manager screen" }).first()
  await expect(event).toBeVisible()
  const eventHref = await event.getByRole("link", { name: ".ics" }).getAttribute("href")
  await page.goto(`/calendar?view=month&date=${tomorrow}`)
  await expect(page.getByRole("link", { name: "Month" })).toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("link", { name: "Hiring manager screen" }).first()).toBeVisible()
  const signedIn = await page.request.get(eventHref!)
  expect(signedIn.status()).toBe(200)
  expect(signedIn.headers()["content-type"]).toContain("text/calendar")
  expect(await signedIn.text()).toContain("https://meet.example/room")
  const eventUrl = eventHref!.startsWith("http") ? eventHref! : new globalThis.URL(eventHref!, page.url()).toString()
  const blocked = await fetch(eventUrl, { redirect: "manual" })
  expect(blocked.status).toBe(307)
  expect(blocked.headers.get("location")).toContain("/sign-in")

  await page.goto("/pipeline")
  await page.getByRole("link", { name: ROLE }).click()
  await page.getByRole("link", { name: "Interview brief" }).click()
  await expect(page).toHaveURL(/\/brief$/)
  const brief = page.getByRole("article")
  await expect(brief.getByRole("heading", { level: 1, name: ROLE })).toBeVisible()
  await expect(brief.getByRole("heading", { name: "Documents sent" })).toBeVisible()
  await expect(brief.getByText("Asked about the platform team.")).toBeVisible()
  await expect(brief.getByText(/Northwind resume/)).toBeVisible()
  await expect(brief.getByRole("paragraph").filter({ hasText: "Ada Lovelace" })).toBeVisible()
  await expect(brief.getByText("Ada Lovelace · Hiring manager")).toBeVisible()

  await page.goto("/settings")
  const card = page.locator("#calendar-feed")
  await card.getByRole("button", { name: "Create feed" }).click()
  const url = (await card.locator("code").innerText()).trim()
  expect(url).toMatch(/^http:\/\/localhost(:\d+)?\/cal\/[A-Za-z0-9_-]{43}\.ics$/)
  await expect(card.getByRole("button", { name: "Copy feed URL" })).toBeVisible()
  await expect(card.getByRole("link", { name: "Apple Calendar" })).toHaveAttribute("href", /^webcal:\/\//)
  await expect(card.getByRole("link", { name: /Google Calendar/ })).toHaveCount(0)

  const feed = await fetch(url, { redirect: "manual" })
  expect(feed.status).toBe(200)
  expect(feed.headers.get("content-type")).toContain("text/calendar")
  expect(feed.headers.get("cache-control")).toContain("no-store")
  const body = await feed.text()
  expect(body).toContain("BEGIN:VCALENDAR\r\n")
  expect(body).toContain("Hiring manager screen")
  expect(body).not.toContain("meet.example")
  for (const line of body.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75)
  const parsed = new ICAL.Component(ICAL.parse(body))
  expect(parsed.getAllSubcomponents("vevent").length).toBeGreaterThan(0)

  await card.getByRole("button", { name: "Revoke feed" }).click()
  await expect(card.getByText("No feed yet")).toBeVisible()
  expect((await fetch(url, { redirect: "manual" })).status).toBe(404)
  expect((await fetch(`${new globalThis.URL(page.url()).origin}/cal/${"a".repeat(43)}.ics`, { redirect: "manual" })).status).toBe(404)
})

test("Documents: a stored file downloads through a signed link and stays private", async ({ page }) => {
  await page.goto("/documents")
  const fileForm = page.locator("form").filter({ has: page.locator("input[type=file]") })
  await fileForm.locator("input[type=file]").setInputFiles({
    name: "northwind-resume.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Platform engineer resume\n"),
  })
  await fileForm.getByLabel("Title").fill("Stored resume")
  await fileForm.getByRole("button", { name: "Upload" }).click()
  const link = page.getByRole("link", { name: "Stored resume" })
  await expect(link).toBeVisible()

  const href = await link.getAttribute("href")
  const downloaded = await page.request.get(href!)
  expect(downloaded.ok()).toBeTruthy()
  expect(await downloaded.text()).toContain("Platform engineer resume")

  const fileUrl = href!.startsWith("http") ? href! : new globalThis.URL(href!, page.url()).toString()
  const blocked = await fetch(fileUrl, { redirect: "manual" })
  expect(blocked.status).toBe(307)
  expect(blocked.headers.get("location")).toContain("/sign-in")

  await page.getByRole("listitem").filter({ hasText: "Stored resume" }).getByRole("button", { name: "Delete" }).click()
  await expect(link).toHaveCount(0)
})

test("J5: an export imports into an empty workspace with nothing lost", async ({ page }) => {
  const res = await page.request.get("/export/carrel.json")
  expect(res.status()).toBe(200)
  const exported = await res.json()
  const counts = {
    opportunities: exported.opportunities.length,
    companies: exported.companies.length,
    contacts: exported.contacts.length,
  }
  expect(counts.opportunities).toBe(3)

  await resetAccount()
  await page.goto("/inbox/import")
  await page.locator("#import-file").setInputFiles({
    name: "carrel-export.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(exported)),
  })
  await page.getByRole("button", { name: "Preview import" }).click()
  await expect(page.getByRole("heading", { name: "Review before importing" })).toBeVisible()
  await page.getByRole("button", { name: /^Import \d+ rows$/ }).click()
  await expect(page.getByRole("heading", { name: "Import finished" })).toBeVisible()
  await expect(page.getByText(`${counts.opportunities} opportunities added to your Inbox`)).toBeVisible()

  const again = await (await page.request.get("/export/carrel.json")).json()
  type Opp = { title: string; url: string | null; description: string | null; company: { name: string } | null; deadline_at: string | null }
  const pick = (o: Opp) => ({ title: o.title, url: o.url, description: o.description, company: o.company?.name ?? null, deadline_at: o.deadline_at })
  const sort = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title)
  expect(again.opportunities.map(pick).sort(sort)).toEqual(exported.opportunities.map(pick).sort(sort))
  expect(again.contacts.map((c: { email: string | null }) => c.email).sort()).toEqual(exported.contacts.map((c: { email: string | null }) => c.email).sort())
  expect(again.companies.map((c: { name: string }) => c.name).sort()).toEqual(exported.companies.map((c: { name: string }) => c.name).sort())
})
