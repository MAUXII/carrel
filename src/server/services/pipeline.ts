import "server-only"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { check, DbError, logActivity, missingRelation, one, required } from "./db"

export const STAGE_KINDS = ["active", "applied", "interviewing", "offer", "closed_won", "closed_lost"] as const
export type StageKind = (typeof STAGE_KINDS)[number]

export type Stage = { id: string; name: string; position: number; kind: StageKind }

export type BoardCard = {
  id: string
  stage_id: string
  position: number
  priority: number
  applied_at: string | null
  updated_at: string
  opportunity: {
    id: string
    title: string
    source_url: string | null
    location: string | null
    work_mode: string | null
    deadline_at: string | null
    company: { id: string; name: string } | null
  }
}

export async function listStages(): Promise<Stage[]> {
  const db = await createClient()
  return (check("pipeline_stages.select", await db.from("pipeline_stages").select("id, name, position, kind").order("position")) ??
    []) as Stage[]
}

/** Active (not archived) applications, ordered for the board. */
export async function listBoard(): Promise<{ stages: Stage[]; cards: BoardCard[] }> {
  const db = await createClient()
  const [stages, apps] = await Promise.all([
    listStages(),
    db
      .from("applications")
      .select(
        "id, stage_id, position, priority, applied_at, updated_at, opportunity:opportunities(id, title, source_url, location, work_mode, deadline_at, company:companies(id, name))",
      )
      .is("archived_at", null)
      .order("position")
      .limit(2000),
  ])
  const cards = (check("applications.select", apps) ?? []).map((a) => {
    const o = one(a.opportunity)!
    return { ...a, opportunity: { ...o, company: one(o.company) } }
  }) as BoardCard[]
  return { stages, cards }
}

/**
 * Moves a card. `appliedAt` is the user's explicit confirmation and is required
 * by the database when entering an applied stage for the first time.
 */
export async function moveApplication(id: string, stageId: string, position: number, appliedAt: Date | null) {
  const db = await createClient()
  check(
    "move_application",
    await db.rpc("move_application", {
      p_application_id: id,
      p_stage_id: stageId,
      p_position: position,
      ...(appliedAt ? { p_applied_at: appliedAt.toISOString() } : {}),
    }),
  )
}

// ---------------------------------------------------------------------------
// Stage configuration
// ---------------------------------------------------------------------------

export const stageNameSchema = z.string().trim().min(1, "Enter a name.").max(60, "Use at most 60 characters.")

export async function createStage(userId: string, name: string, kind: StageKind) {
  const db = await createClient()
  const stages = await listStages()
  const position = stages.length ? Math.max(...stages.map((s) => s.position)) + 1 : 0
  const { id } = required(
    "pipeline_stages.insert",
    await db.from("pipeline_stages").insert({ user_id: userId, name, kind, position }).select("id").single(),
  )
  await logActivity(db, userId, "pipeline_stage", id, "stage.created", { name, kind })
  return id as string
}

export async function updateStage(userId: string, id: string, patch: { name?: string; kind?: StageKind }) {
  const db = await createClient()
  const rows = check("pipeline_stages.update", await db.from("pipeline_stages").update(patch).eq("id", id).select("id"))
  if (!rows?.length) throw new DbError("pipeline_stages.update", "P0002")
  await logActivity(db, userId, "pipeline_stage", id, "stage.updated", patch)
}

/**
 * Rewrites every stage position from the given order. The unique (user_id,
 * position) constraint is deferrable but PostgREST runs one statement per
 * request, so positions move through a temporary offset range first.
 */
export async function reorderStages(userId: string, orderedIds: string[]) {
  const db = await createClient()
  const stages = await listStages()
  const known = new Set(stages.map((s) => s.id))
  if (orderedIds.length !== stages.length || orderedIds.some((id) => !known.has(id)) || new Set(orderedIds).size !== orderedIds.length) {
    throw new DbError("pipeline_stages.reorder", "22023", "order does not match the user's stages")
  }
  const offset = Math.max(1000, ...stages.map((s) => s.position + 1))
  for (const [i, id] of orderedIds.entries()) {
    check("pipeline_stages.update", await db.from("pipeline_stages").update({ position: offset + i }).eq("id", id))
  }
  for (const [i, id] of orderedIds.entries()) {
    check("pipeline_stages.update", await db.from("pipeline_stages").update({ position: i }).eq("id", id))
  }
  await logActivity(db, userId, "pipeline_stage", orderedIds[0], "stage.reordered", { order: orderedIds })
}

/** Deletes an empty stage. Archived applications count: they still reference it. */
export async function deleteStage(userId: string, id: string): Promise<"deleted" | "not_empty" | "last_stage"> {
  const db = await createClient()
  const stages = await listStages()
  if (stages.length <= 1) return "last_stage"
  const { count } = await db.from("applications").select("id", { count: "exact", head: true }).eq("stage_id", id)
  if (count) return "not_empty"
  const res = await db.from("pipeline_stages").delete().eq("id", id)
  if (res.error?.code === "23503") return "not_empty"
  check("pipeline_stages.delete", res)
  await logActivity(db, userId, "pipeline_stage", id, "stage.deleted")
  return "deleted"
}

// ---------------------------------------------------------------------------
// Application workspace
// ---------------------------------------------------------------------------

export type ApplicationDetail = {
  id: string
  stage_id: string
  priority: number
  applied_at: string | null
  applied_confirmed_by: string | null
  notes_md: string | null
  archived_at: string | null
  created_at: string
  opportunity: {
    id: string
    title: string
    source: string
    source_url: string | null
    location: string | null
    work_mode: string | null
    salary_min: number | null
    salary_max: number | null
    salary_currency: string | null
    salary_period: string | null
    posted_at: string | null
    deadline_at: string | null
    company: { id: string; name: string; domain: string | null; website: string | null } | null
  }
  snapshots: { id: string; captured_at: string; content_text: string; source_url: string | null }[]
  tasks: { id: string; kind: string; title: string; due_at: string | null; all_day: boolean; completed_at: string | null }[]
  contacts: { contact_id: string; role: string | null; full_name: string; contact_role: string | null; email: string | null }[]
  interviews: {
    id: string
    title: string
    kind: string
    starts_at: string
    ends_at: string
    timezone: string
    location: string | null
    meeting_url: string | null
    status: string
    outcome_md: string | null
    participants: string[]
  }[]
  documents: { document_id: string; role: string; title: string; kind: string }[]
  events: { id: string; actor_type: string; action: string; changes: Record<string, unknown>; created_at: string }[]
}

export async function getApplication(id: string): Promise<ApplicationDetail | null> {
  const db = await createClient()
  const app = check(
    "applications.select",
    await db
      .from("applications")
      .select(
        "id, stage_id, priority, applied_at, applied_confirmed_by, notes_md, archived_at, created_at, opportunity:opportunities(id, title, source, source_url, location, work_mode, salary_min, salary_max, salary_currency, salary_period, posted_at, deadline_at, company:companies(id, name, domain, website))",
      )
      .eq("id", id)
      .maybeSingle(),
  )
  if (!app) return null
  const opp = one(app.opportunity)!
  const [snapshots, tasks, links, events, interviews, attachments] = await Promise.all([
    db
      .from("job_snapshots")
      .select("id, captured_at, content_text, source_url")
      .eq("opportunity_id", opp.id)
      .order("captured_at", { ascending: false })
      .limit(20),
    db
      .from("tasks")
      .select("id, kind, title, due_at, all_day, completed_at")
      .eq("application_id", id)
      .order("due_at", { ascending: true, nullsFirst: false })
      .limit(200),
    db.from("application_contacts").select("contact_id, role, contact:contacts(full_name, role, email)").eq("application_id", id),
    db
      .from("activity_events")
      .select("id, actor_type, action, changes, created_at")
      .in("subject_id", [id, opp.id])
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("interviews")
      .select("id, title, kind, starts_at, ends_at, timezone, location, meeting_url, status, outcome_md, participants:interview_participants(contact:contacts(full_name))")
      .eq("application_id", id)
      .order("starts_at", { ascending: true })
      .limit(50),
    db
      .from("application_documents")
      .select("document_id, role, document:documents(title, kind)")
      .eq("application_id", id),
  ])
  return {
    ...app,
    opportunity: {
      ...opp,
      salary_min: opp.salary_min == null ? null : Number(opp.salary_min),
      salary_max: opp.salary_max == null ? null : Number(opp.salary_max),
      company: one(opp.company),
    },
    snapshots: check("job_snapshots.select", snapshots) ?? [],
    tasks: check("tasks.select", tasks) ?? [],
    contacts: (check("application_contacts.select", links) ?? []).map((l) => {
      const c = one(l.contact)!
      return { contact_id: l.contact_id, role: l.role, full_name: c.full_name, contact_role: c.role, email: c.email }
    }),
    interviews: missingRelation(interviews.error)
      ? []
      : (check("interviews.select", interviews) ?? []).map((row) => {
          const people = (row.participants ?? []) as { contact: { full_name: string } | { full_name: string }[] | null }[]
          return {
            id: row.id,
            title: row.title,
            kind: row.kind,
            starts_at: row.starts_at,
            ends_at: row.ends_at,
            timezone: row.timezone,
            location: row.location,
            meeting_url: row.meeting_url,
            status: row.status,
            outcome_md: row.outcome_md,
            participants: people.map((person) => one(person.contact)?.full_name).filter((name): name is string => Boolean(name)),
          }
        }),
    documents: missingRelation(attachments.error) ? [] : (check("application_documents.select", attachments) ?? []).map((row) => {
      const doc = one(row.document)!
      return { document_id: row.document_id, role: row.role, title: doc.title, kind: doc.kind }
    }),
    events: check("activity_events.select", events) ?? [],
  } as ApplicationDetail
}

export async function updateApplication(
  userId: string,
  id: string,
  patch: { notes_md?: string | null; priority?: number; archived_at?: string | null },
) {
  const db = await createClient()
  const rows = check("applications.update", await db.from("applications").update(patch).eq("id", id).select("id"))
  if (!rows?.length) throw new DbError("applications.update", "P0002")
  const action =
    "archived_at" in patch ? (patch.archived_at ? "application.archived" : "application.restored") : "notes_md" in patch ? "application.notes_updated" : "application.updated"
  await logActivity(db, userId, "application", id, action, "notes_md" in patch ? {} : patch)
}

export async function addJobSnapshot(userId: string, opportunityId: string, text: string, sourceUrl: string | null) {
  const db = await createClient()
  const res = await db
    .from("job_snapshots")
    .insert({ user_id: userId, opportunity_id: opportunityId, content_text: text, source_url: sourceUrl })
  // Same text already saved for this job: nothing new to keep.
  if (res.error?.code === "23505") return "unchanged" as const
  check("job_snapshots.insert", res)
  await logActivity(db, userId, "opportunity", opportunityId, "snapshot.captured")
  return "saved" as const
}

export async function createApplicationTask(
  userId: string,
  input: { applicationId: string; title: string; kind: "todo" | "follow_up" | "prep" | "deadline"; dueAt: Date },
) {
  const db = await createClient()
  const { id } = required(
    "tasks.insert",
    await db
      .from("tasks")
      .insert({
        user_id: userId,
        application_id: input.applicationId,
        title: input.title,
        kind: input.kind,
        due_at: input.dueAt.toISOString(),
        all_day: true,
      })
      .select("id")
      .single(),
  )
  await logActivity(db, userId, "task", id, "task.created", { title: input.title, kind: input.kind, application_id: input.applicationId })
  return id as string
}

export async function linkContact(userId: string, applicationId: string, contactId: string, role: string | null) {
  const db = await createClient()
  const res = await db.from("application_contacts").insert({ user_id: userId, application_id: applicationId, contact_id: contactId, role })
  if (res.error?.code === "23505") return
  check("application_contacts.insert", res)
  await logActivity(db, userId, "application", applicationId, "contact.linked", { contact_id: contactId })
}

export async function unlinkContact(userId: string, applicationId: string, contactId: string) {
  const db = await createClient()
  check(
    "application_contacts.delete",
    await db.from("application_contacts").delete().eq("application_id", applicationId).eq("contact_id", contactId),
  )
  await logActivity(db, userId, "application", applicationId, "contact.unlinked", { contact_id: contactId })
}
