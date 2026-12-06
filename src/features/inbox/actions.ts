"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getSessionUser } from "@/lib/supabase/server"
import { buildImportPreview, parseImportText, toCommitPayload, type ImportPreview } from "@/features/import/format"
import { getProfile } from "@/server/services/profile"
import { commitImport, type ImportReport } from "@/server/services/imports"
import {
  getExistingKeys,
  getLatestSnapshot,
  promoteOpportunity,
  quickAddOpportunity,
  quickAddSchema,
  setOpportunityStatus,
} from "@/server/services/opportunities"

const SESSION_ENDED = "Your session ended. Sign in again."

function refresh() {
  revalidatePath("/inbox")
  revalidatePath("/today")
  revalidatePath("/pipeline")
}

// ---------------------------------------------------------------------------
// Quick Add
// ---------------------------------------------------------------------------

export type QuickAddState = {
  ok?: boolean
  message?: string
  duplicate?: { id: string; title: string; status: string }
  fieldErrors?: Partial<Record<"title" | "url" | "company" | "description", string>>
  /** What was typed: React resets the form after every action. */
  values?: Record<"title" | "url" | "company" | "description", string>
}

export async function quickAdd(_prev: QuickAddState, formData: FormData): Promise<QuickAddState> {
  const user = await getSessionUser()
  if (!user) return { message: SESSION_ENDED }
  const values = {
    title: String(formData.get("title") ?? ""),
    url: String(formData.get("url") ?? ""),
    company: String(formData.get("company") ?? ""),
    description: String(formData.get("description") ?? ""),
  }
  const parsed = quickAddSchema.safeParse(values)
  if (!parsed.success) {
    const fieldErrors: QuickAddState["fieldErrors"] = {}
    for (const i of parsed.error.issues) fieldErrors[i.path[0] as keyof NonNullable<QuickAddState["fieldErrors"]>] ??= i.message
    return { fieldErrors, values }
  }
  try {
    const result = await quickAddOpportunity(user.id, parsed.data)
    if (result.kind === "duplicate") {
      return { duplicate: { id: result.id, title: result.title, status: result.status }, values }
    }
  } catch {
    return { message: "Could not add the opportunity. Try again.", values }
  }
  refresh()
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Review
// ---------------------------------------------------------------------------

const idSchema = z.uuid()

export async function dismissOpportunity(id: string) {
  const user = await getSessionUser()
  if (!user) throw new Error(SESSION_ENDED)
  await setOpportunityStatus(user.id, idSchema.parse(id), "dismissed")
  refresh()
}

export async function restoreOpportunity(id: string) {
  const user = await getSessionUser()
  if (!user) throw new Error(SESSION_ENDED)
  await setOpportunityStatus(user.id, idSchema.parse(id), "pending_review")
  refresh()
}

/** Posting text for the Inbox review, loaded when the user opens it. */
export async function loadPosting(id: string): Promise<{ text: string; capturedAt: string } | null> {
  const user = await getSessionUser()
  if (!user) throw new Error(SESSION_ENDED)
  const snap = await getLatestSnapshot(idSchema.parse(id))
  return snap ? { text: snap.content_text, capturedAt: snap.captured_at } : null
}

/** Moves an Inbox item into the Pipeline. Returns the application id. */
export async function promoteToPipeline(id: string): Promise<string> {
  const user = await getSessionUser()
  if (!user) throw new Error(SESSION_ENDED)
  const applicationId = await promoteOpportunity(idSchema.parse(id))
  refresh()
  return applicationId
}

// ---------------------------------------------------------------------------
// JSON import: the server parses and checks duplicates both times, so the
// committed payload never comes from the browser.
// ---------------------------------------------------------------------------

export type PreviewResult = { ok: true; preview: ImportPreview } | { ok: false; error: string }

async function buildPreview(text: string): Promise<PreviewResult> {
  const user = await getSessionUser()
  if (!user) return { ok: false, error: SESSION_ENDED }
  const parsed = parseImportText(text)
  if (!parsed.ok) return parsed
  const [existing, profile] = await Promise.all([getExistingKeys(), getProfile(user.id)])
  return { ok: true, preview: buildImportPreview(parsed.raw, existing, profile?.timezone ?? "UTC") }
}

export async function previewImport(formData: FormData): Promise<PreviewResult> {
  const text = formData.get("text")
  if (typeof text !== "string" || !text.trim()) return { ok: false, error: "Choose a file or paste JSON first." }
  try {
    return await buildPreview(text)
  } catch {
    return { ok: false, error: "Could not read your saved data to check for duplicates. Try again." }
  }
}

export type CommitResult = { ok: true; report: ImportReport } | { ok: false; error: string }

const includeSchema = z.array(z.string().regex(/^(company|opportunity|contact):\d{1,5}$/)).max(5000)

export async function commitImportAction(formData: FormData): Promise<CommitResult> {
  const user = await getSessionUser()
  if (!user) return { ok: false, error: SESSION_ENDED }
  const text = formData.get("text")
  const source = formData.get("source") === "paste" ? "paste" : "file"
  let includeRaw: unknown
  try {
    includeRaw = JSON.parse(String(formData.get("include") ?? "[]"))
  } catch {
    includeRaw = null
  }
  const include = includeSchema.safeParse(includeRaw)
  if (typeof text !== "string" || !include.success) return { ok: false, error: "The import request was malformed." }
  try {
    const built = await buildPreview(text)
    if (!built.ok) return built
    const payload = toCommitPayload(built.preview, new Set(include.data))
    const report = await commitImport(user.id, payload, source)
    refresh()
    revalidatePath("/companies")
    revalidatePath("/contacts")
    return { ok: true, report }
  } catch {
    return { ok: false, error: "The import failed and nothing was saved. Try again." }
  }
}
