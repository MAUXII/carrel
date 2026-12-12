import "server-only"
import { z } from "zod"
import { shift } from "@/lib/calendar"
import { dateKeyToInstant, isIanaTimeZone, zonedDateKey, zonedDateTime } from "@/lib/dates"
import { buildIcs } from "@/lib/ics"
import { createClient } from "@/lib/supabase/server"
import { check, logActivity, required } from "./db"

export const interviewKinds = ["screen", "technical", "onsite", "final", "other"] as const

const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => /^https?:\/\//i.test(value), "Use an http or https link.")

export const interviewInputSchema = z.object({
  applicationId: z.uuid(),
  title: z.string().trim().min(1, "Enter a title.").max(200, "Use at most 200 characters."),
  kind: z.enum(interviewKinds),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
  start: z.string().regex(/^\d{2}:\d{2}$/, "Choose a start time."),
  end: z.string().regex(/^\d{2}:\d{2}$/, "Choose an end time."),
  timezone: z.string().trim().min(1).max(100),
  location: z.string().trim().max(300).optional().or(z.literal("")),
  meetingUrl: z.union([httpUrl, z.literal("")]).optional(),
  contactId: z.union([z.uuid(), z.literal("")]).optional(),
  prep: z.string().max(4000).optional(),
})

export type InterviewInput = z.infer<typeof interviewInputSchema>

function clock(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return null
  return { hour, minute }
}

export async function createInterview(userId: string, input: InterviewInput) {
  if (!isIanaTimeZone(input.timezone)) return { error: "Choose a valid time zone." as const }
  const [year, month, day] = input.date.split("-").map(Number) as [number, number, number]
  const startClock = clock(input.start)
  const endClock = clock(input.end)
  if (!startClock || !endClock) return { error: "Choose a start and end time." as const }
  const startsAt = zonedDateTime(year, month, day, startClock.hour, startClock.minute, input.timezone)
  const endsAt = zonedDateTime(year, month, day, endClock.hour, endClock.minute, input.timezone)
  if (!startsAt || !endsAt) return { error: "That time does not exist in this time zone." as const }
  if (endsAt <= startsAt) return { error: "The end time has to be after the start, on the same day." as const }

  const db = await createClient()
  const row = required(
    "interviews.insert",
    await db
      .from("interviews")
      .insert({
        user_id: userId,
        application_id: input.applicationId,
        title: input.title,
        kind: input.kind,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        timezone: input.timezone,
        location: input.location?.trim() || null,
        meeting_url: input.meetingUrl?.trim() || null,
      })
      .select("id")
      .single(),
  )

  if (input.contactId) {
    check(
      "interview_participants.insert",
      await db.from("interview_participants").insert({
        interview_id: row.id,
        contact_id: input.contactId,
        user_id: userId,
      }),
    )
  }

  const prep = (input.prep ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 20)
  if (prep.length) {
    const dayBefore = shift(zonedDateKey(startsAt, input.timezone), -1)
    const dueAt = dateKeyToInstant(dayBefore, input.timezone)
    if (dueAt) {
      check(
        "tasks.insert",
        await db.from("tasks").insert(
          prep.map((title) => ({
            user_id: userId,
            application_id: input.applicationId,
            kind: "prep",
            title,
            due_at: dueAt.toISOString(),
            all_day: true,
          })),
        ),
      )
    }
  }

  await logActivity(db, userId, "interview", row.id, "interview.scheduled", { title: input.title })
  return { id: row.id as string }
}

export async function setInterviewOutcome(userId: string, id: string, outcome: string | null) {
  const db = await createClient()
  const rows = check(
    "interviews.update",
    await db.from("interviews").update({ outcome_md: outcome }).eq("id", id).select("id"),
  )
  if (!rows?.length) return false
  await logActivity(db, userId, "interview", id, "interview.noted", {})
  return true
}

export async function setInterviewStatus(userId: string, id: string, status: "completed" | "cancelled" | "scheduled") {
  const db = await createClient()
  const rows = check(
    "interviews.update",
    await db.from("interviews").update({ status }).eq("id", id).select("id"),
  )
  if (!rows?.length) return false
  await logActivity(db, userId, "interview", id, `interview.${status}`, {})
  return true
}

/** ICS for one interview the signed-in user can see. Includes place and link. */
export async function interviewIcs(id: string, host: string) {
  const db = await createClient()
  const row = check(
    "interviews.select",
    await db
      .from("interviews")
      .select("id, title, starts_at, ends_at, location, meeting_url, status, ics_sequence")
      .eq("id", id)
      .maybeSingle(),
  )
  if (!row) return null
  return buildIcs("Carrel", [
    {
      uid: `interview-${row.id}@${host}`,
      sequence: row.ics_sequence,
      start: new Date(row.starts_at),
      end: new Date(row.ends_at),
      allDay: false,
      summary: row.title,
      description: [row.location, row.meeting_url].filter(Boolean).join("\n") || null,
      location: row.location,
      url: row.meeting_url,
      status: row.status === "cancelled" ? "CANCELLED" : "CONFIRMED",
    },
  ])
}
