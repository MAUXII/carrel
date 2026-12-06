"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { dateKeyToInstant, zonedDateKey } from "@/lib/dates"
import { getSessionUser } from "@/lib/supabase/server"
import { getProfile } from "@/server/services/profile"
import { DbError } from "@/server/services/db"
import {
  addJobSnapshot,
  createApplicationTask,
  createStage,
  deleteStage,
  linkContact,
  moveApplication,
  reorderStages,
  STAGE_KINDS,
  stageNameSchema,
  unlinkContact,
  updateApplication,
  updateStage,
} from "@/server/services/pipeline"

const SESSION_ENDED = "Your session ended. Sign in again."
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.")

async function requireActionUser() {
  const user = await getSessionUser()
  if (!user) throw new Error(SESSION_ENDED)
  const profile = await getProfile(user.id)
  return { user, timeZone: profile?.timezone ?? "UTC" }
}

function refresh(applicationId?: string) {
  revalidatePath("/pipeline")
  revalidatePath("/today")
  if (applicationId) revalidatePath(`/pipeline/${applicationId}`)
}

export type ActionResult = { ok: true } | { ok: false; error: string }

// ---------------------------------------------------------------------------
// Moving cards
// ---------------------------------------------------------------------------

const moveSchema = z.object({
  id: z.uuid(),
  stageId: z.uuid(),
  position: z.number().finite(),
  appliedOn: dateKey.nullable(),
})

/**
 * Moves a card. `appliedOn` is the date the user confirmed in the dialog; it
 * is required when a card enters an applied stage for the first time.
 */
export async function moveCard(input: z.input<typeof moveSchema>): Promise<ActionResult> {
  const { timeZone } = await requireActionUser()
  const data = moveSchema.parse(input)
  let appliedAt: Date | null = null
  if (data.appliedOn) {
    if (data.appliedOn > zonedDateKey(new Date(), timeZone)) return { ok: false, error: "The application date cannot be in the future." }
    appliedAt = dateKeyToInstant(data.appliedOn, timeZone)
    if (!appliedAt) return { ok: false, error: "Choose a valid date." }
  }
  try {
    await moveApplication(data.id, data.stageId, data.position, appliedAt)
  } catch (e) {
    if (e instanceof DbError && e.code === "23514") {
      return { ok: false, error: "Confirm the date you applied before moving this card to an applied stage." }
    }
    return { ok: false, error: "Could not move the card. Try again." }
  }
  refresh(data.id)
  return { ok: true }
}

const followUpSchema = z.object({ applicationId: z.uuid(), title: z.string().trim().min(1).max(300), dueOn: dateKey })

export async function addFollowUp(input: z.input<typeof followUpSchema>): Promise<ActionResult> {
  const { user, timeZone } = await requireActionUser()
  const parsed = followUpSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Choose a valid date." }
  const dueAt = dateKeyToInstant(parsed.data.dueOn, timeZone)
  if (!dueAt) return { ok: false, error: "Choose a valid date." }
  try {
    await createApplicationTask(user.id, { applicationId: parsed.data.applicationId, title: parsed.data.title, kind: "follow_up", dueAt })
  } catch {
    return { ok: false, error: "Could not create the follow-up. Try again." }
  }
  refresh(parsed.data.applicationId)
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Stages
// ---------------------------------------------------------------------------

const kindSchema = z.enum(STAGE_KINDS)

export async function addStage(name: string, kind: string): Promise<ActionResult> {
  const { user } = await requireActionUser()
  const n = stageNameSchema.safeParse(name)
  const k = kindSchema.safeParse(kind)
  if (!n.success) return { ok: false, error: n.error.issues[0].message }
  if (!k.success) return { ok: false, error: "Choose a stage type." }
  try {
    await createStage(user.id, n.data, k.data)
  } catch {
    return { ok: false, error: "Could not add the stage. Try again." }
  }
  refresh()
  return { ok: true }
}

export async function editStage(id: string, patch: { name?: string; kind?: string }): Promise<ActionResult> {
  const { user } = await requireActionUser()
  const stageId = z.uuid().parse(id)
  const update: { name?: string; kind?: (typeof STAGE_KINDS)[number] } = {}
  if (patch.name !== undefined) {
    const n = stageNameSchema.safeParse(patch.name)
    if (!n.success) return { ok: false, error: n.error.issues[0].message }
    update.name = n.data
  }
  if (patch.kind !== undefined) {
    const k = kindSchema.safeParse(patch.kind)
    if (!k.success) return { ok: false, error: "Choose a stage type." }
    update.kind = k.data
  }
  try {
    await updateStage(user.id, stageId, update)
  } catch (e) {
    if (e instanceof DbError && e.code === "23514") {
      return { ok: false, error: "This stage holds applications without a confirmed application date. Move or confirm them first." }
    }
    return { ok: false, error: "Could not save the stage. Try again." }
  }
  refresh()
  return { ok: true }
}

export async function saveStageOrder(ids: string[]): Promise<ActionResult> {
  const { user } = await requireActionUser()
  const order = z.array(z.uuid()).min(1).max(50).parse(ids)
  try {
    await reorderStages(user.id, order)
  } catch {
    return { ok: false, error: "Could not reorder the stages. Try again." }
  }
  refresh()
  return { ok: true }
}

export async function removeStage(id: string): Promise<ActionResult> {
  const { user } = await requireActionUser()
  const result = await deleteStage(user.id, z.uuid().parse(id)).catch(() => "error" as const)
  if (result === "not_empty") return { ok: false, error: "Move or archive the applications in this stage first." }
  if (result === "last_stage") return { ok: false, error: "Keep at least one stage." }
  if (result === "error") return { ok: false, error: "Could not delete the stage. Try again." }
  refresh()
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Application workspace
// ---------------------------------------------------------------------------

export async function saveNotes(id: string, notes: string): Promise<ActionResult> {
  const { user } = await requireActionUser()
  const parsed = z.string().max(100_000, "Notes are too long.").safeParse(notes)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  try {
    await updateApplication(user.id, z.uuid().parse(id), { notes_md: parsed.data.trim() ? parsed.data : null })
  } catch {
    return { ok: false, error: "Could not save the notes. Try again." }
  }
  revalidatePath(`/pipeline/${id}`)
  return { ok: true }
}

export async function setPriority(id: string, priority: number): Promise<ActionResult> {
  const { user } = await requireActionUser()
  const p = z.number().int().min(0).max(3).parse(priority)
  try {
    await updateApplication(user.id, z.uuid().parse(id), { priority: p })
  } catch {
    return { ok: false, error: "Could not change the priority. Try again." }
  }
  refresh(id)
  return { ok: true }
}

export async function setArchived(id: string, archived: boolean): Promise<ActionResult> {
  const { user } = await requireActionUser()
  try {
    await updateApplication(user.id, z.uuid().parse(id), { archived_at: archived ? new Date().toISOString() : null })
  } catch {
    return { ok: false, error: "Could not update the application. Try again." }
  }
  refresh(id)
  return { ok: true }
}

export async function saveSnapshot(applicationId: string, opportunityId: string, text: string): Promise<ActionResult & { unchanged?: boolean }> {
  const { user } = await requireActionUser()
  const parsed = z.string().trim().min(1, "Paste the posting text.").max(200_000, "The text is too long.").safeParse(text)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  try {
    const r = await addJobSnapshot(user.id, z.uuid().parse(opportunityId), parsed.data, null)
    revalidatePath(`/pipeline/${applicationId}`)
    return { ok: true, unchanged: r === "unchanged" }
  } catch {
    return { ok: false, error: "Could not save the snapshot. Try again." }
  }
}

const taskSchema = z.object({
  applicationId: z.uuid(),
  title: z.string().trim().min(1, "Enter a task.").max(300, "Use at most 300 characters."),
  kind: z.enum(["todo", "follow_up", "prep", "deadline"]),
  dueOn: dateKey,
})

export async function addApplicationTask(input: z.input<typeof taskSchema>): Promise<ActionResult> {
  const { user, timeZone } = await requireActionUser()
  const parsed = taskSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const dueAt = dateKeyToInstant(parsed.data.dueOn, timeZone)
  if (!dueAt) return { ok: false, error: "Choose a valid date." }
  try {
    await createApplicationTask(user.id, { ...parsed.data, dueAt })
  } catch {
    return { ok: false, error: "Could not add the task. Try again." }
  }
  refresh(parsed.data.applicationId)
  return { ok: true }
}

export async function attachContact(applicationId: string, contactId: string, role: string): Promise<ActionResult> {
  const { user } = await requireActionUser()
  const r = z.string().trim().max(100).safeParse(role)
  if (!r.success) return { ok: false, error: "Use at most 100 characters." }
  try {
    await linkContact(user.id, z.uuid().parse(applicationId), z.uuid().parse(contactId), r.data || null)
  } catch {
    return { ok: false, error: "Could not link the contact. Try again." }
  }
  revalidatePath(`/pipeline/${applicationId}`)
  return { ok: true }
}

export async function detachContact(applicationId: string, contactId: string): Promise<ActionResult> {
  const { user } = await requireActionUser()
  try {
    await unlinkContact(user.id, z.uuid().parse(applicationId), z.uuid().parse(contactId))
  } catch {
    return { ok: false, error: "Could not unlink the contact. Try again." }
  }
  revalidatePath(`/pipeline/${applicationId}`)
  return { ok: true }
}
