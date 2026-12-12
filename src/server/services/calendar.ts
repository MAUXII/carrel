import "server-only"
import { createHash, randomBytes } from "node:crypto"
import { createClient } from "@/lib/supabase/server"
import { check, missingRelation, one, required } from "./db"

export type CalendarItem = {
  id: string
  source: "interview" | "task" | "deadline"
  title: string
  detail: string | null
  startsAt: string
  endsAt: string
  allDay: boolean
  timezone: string | null
  status: string
  href: string | null
  location: string | null
  url: string | null
}

type Embedded<T> = T | T[] | null

export async function listCalendarItems(start: Date, end: Date, timeZone: string): Promise<CalendarItem[]> {
  const db = await createClient()
  const from = start.toISOString()
  const to = end.toISOString()
  const [interviews, tasks, deadlines] = await Promise.all([
    db
      .from("interviews")
      .select(
        "id, application_id, title, starts_at, ends_at, timezone, location, meeting_url, status, application:applications(opportunity:opportunities(company:companies(name)))",
      )
      .gt("ends_at", from)
      .lt("starts_at", to)
      .order("starts_at")
      .limit(300),
    db
      .from("tasks")
      .select("id, title, due_at, all_day, application_id")
      .not("due_at", "is", null)
      .is("completed_at", null)
      .gte("due_at", from)
      .lt("due_at", to)
      .order("due_at")
      .limit(300),
    db
      .from("opportunities")
      .select("id, title, deadline_at, company:companies(name), applications(id)")
      .not("deadline_at", "is", null)
      .in("status", ["pending_review", "saved"])
      .gte("deadline_at", from)
      .lt("deadline_at", to)
      .order("deadline_at")
      .limit(200),
  ])
  if (missingRelation(interviews.error) || missingRelation(tasks.error) || missingRelation(deadlines.error)) return []
  if (interviews.error) throw new Error(`calendar.interviews failed: ${interviews.error.code ?? interviews.error.message}`)
  if (tasks.error) throw new Error(`calendar.tasks failed: ${tasks.error.code ?? tasks.error.message}`)
  if (deadlines.error) throw new Error(`calendar.deadlines failed: ${deadlines.error.code ?? deadlines.error.message}`)

  const items: CalendarItem[] = []
  for (const row of interviews.data ?? []) {
    const application = one(row.application as Embedded<{ opportunity: Embedded<{ company: Embedded<{ name: string }> }> }>)
    const opportunity = one(application?.opportunity ?? null)
    const company = one(opportunity?.company ?? null)?.name ?? null
    items.push({
      id: row.id,
      source: "interview",
      title: row.title,
      detail: company,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      allDay: false,
      timezone: row.timezone,
      status: row.status,
      href: `/pipeline/${row.application_id}`,
      location: row.location,
      url: row.meeting_url,
    })
  }
  for (const row of tasks.data ?? []) {
    const due = new Date(row.due_at)
    items.push({
      id: row.id,
      source: "task",
      title: row.title,
      detail: null,
      startsAt: row.due_at,
      endsAt: new Date(due.getTime() + (row.all_day ? 86_400_000 : 3_600_000)).toISOString(),
      allDay: row.all_day,
      timezone: timeZone,
      status: "open",
      href: row.application_id ? `/pipeline/${row.application_id}` : "/today",
      location: null,
      url: null,
    })
  }
  for (const row of deadlines.data ?? []) {
    const due = new Date(row.deadline_at)
    const application = one(row.applications as Embedded<{ id: string }>)
    items.push({
      id: row.id,
      source: "deadline",
      title: `Deadline · ${row.title}`,
      detail: one(row.company as Embedded<{ name: string }>)?.name ?? null,
      startsAt: row.deadline_at,
      endsAt: new Date(due.getTime() + 30 * 60_000).toISOString(),
      allDay: false,
      timezone: timeZone,
      status: "open",
      href: application ? `/pipeline/${application.id}` : "/inbox",
      location: null,
      url: null,
    })
  }
  return items.sort((a, b) => a.startsAt.localeCompare(b.startsAt))
}

export type LiveFeed = { id: string; include_details: boolean; created_at: string; last_fetched_at: string | null }

export async function getLiveFeed(): Promise<LiveFeed | null> {
  const db = await createClient()
  const result = await db
    .from("calendar_feeds")
    .select("id, include_details, created_at, last_fetched_at")
    .is("revoked_at", null)
    .maybeSingle()
  if (missingRelation(result.error)) return null
  return check("calendar_feeds.select", result)
}

function newToken() {
  const token = randomBytes(32).toString("base64url")
  const hash = createHash("sha256").update(token).digest("hex")
  return { token, hash }
}

/** Revokes the live feed, if any, and returns a new token. The token is not stored. */
export async function rotateFeed(userId: string, includeDetails: boolean) {
  const db = await createClient()
  check(
    "calendar_feeds.revoke",
    await db.from("calendar_feeds").update({ revoked_at: new Date().toISOString() }).is("revoked_at", null).select("id"),
  )
  const { token, hash } = newToken()
  required(
    "calendar_feeds.insert",
    await db
      .from("calendar_feeds")
      .insert({ user_id: userId, token_hash: `\\x${hash}`, include_details: includeDetails })
      .select("id")
      .single(),
  )
  return token
}

export async function setFeedDetails(includeDetails: boolean) {
  const db = await createClient()
  check(
    "calendar_feeds.update",
    await db.from("calendar_feeds").update({ include_details: includeDetails }).is("revoked_at", null).select("id"),
  )
}

export async function revokeFeed() {
  const db = await createClient()
  check(
    "calendar_feeds.revoke",
    await db.from("calendar_feeds").update({ revoked_at: new Date().toISOString() }).is("revoked_at", null).select("id"),
  )
}
