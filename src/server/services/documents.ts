import "server-only"
import { z } from "zod"
import { isAllowedMime, MAX_DOCUMENT_BYTES } from "@/lib/document-file"
import { createClient } from "@/lib/supabase/server"
import { check, missingRelation, logActivity, required } from "./db"

export const documentKinds = ["resume", "cover_letter", "portfolio", "other"] as const
export const documentRoles = ["sent_resume", "sent_cover_letter", "portfolio", "other"] as const

export type DocumentRow = {
  id: string
  kind: string
  title: string
  external_url: string | null
  mime_type: string | null
  size_bytes: number | null
  created_at: string
}

export async function listDocuments(): Promise<DocumentRow[]> {
  const db = await createClient()
  const result = await db
    .from("documents")
    .select("id, kind, title, external_url, mime_type, size_bytes, created_at")
    .order("created_at", { ascending: false })
    .limit(200)
  if (missingRelation(result.error)) return []
  const rows = check("documents.select", result)
  return (rows ?? []).map((row) => ({ ...row, size_bytes: row.size_bytes == null ? null : Number(row.size_bytes) }))
}

/**
 * Records a file the browser already uploaded to `documents/{userId}/{id}`.
 * The bytes never pass through the app server, so the 50 MB bucket cap is the limit.
 */
export async function recordStoredDocument(
  userId: string,
  input: { id: string; kind: (typeof documentKinds)[number]; title: string; mime: string; size: number; checksum: string },
) {
  if (!isAllowedMime(input.mime)) return { error: "Use a PDF, Word, text or Markdown file." as const }
  if (input.size <= 0 || input.size > MAX_DOCUMENT_BYTES) return { error: "Files have to be under 50 MB." as const }
  const path = `${userId}/${input.id}`
  const db = await createClient()
  const listed = await db.storage.from("documents").list(userId, { search: input.id, limit: 10 })
  const entry = listed.data?.find((item) => item.name === input.id)
  const storedSize = typeof entry?.metadata?.size === "number" ? entry.metadata.size : null
  if (listed.error || !entry || (storedSize !== null && storedSize !== input.size)) {
    await db.storage.from("documents").remove([path])
    return { error: "Could not store the file. Try again." as const }
  }
  try {
    required(
      "documents.insert",
      await db
        .from("documents")
        .insert({
          id: input.id,
          user_id: userId,
          kind: input.kind,
          title: input.title,
          storage_path: path,
          mime_type: input.mime,
          size_bytes: input.size,
          checksum: input.checksum,
        })
        .select("id")
        .single(),
    )
  } catch (error) {
    await db.storage.from("documents").remove([path])
    throw error
  }
  await logActivity(db, userId, "document", input.id, "document.created", { title: input.title })
  return { id: input.id }
}

const linkSchema = z.object({
  title: z.string().trim().min(1).max(200),
  kind: z.enum(documentKinds),
  url: z.string().trim().max(2048).refine((value) => /^https?:\/\//i.test(value), "Use an http or https link."),
})

export async function createLinkedDocument(userId: string, input: z.infer<typeof linkSchema>) {
  const parsed = linkSchema.parse(input)
  const db = await createClient()
  const row = required(
    "documents.insert",
    await db
      .from("documents")
      .insert({ user_id: userId, kind: parsed.kind, title: parsed.title, external_url: parsed.url })
      .select("id")
      .single(),
  )
  await logActivity(db, userId, "document", row.id, "document.created", { title: parsed.title })
  return row.id as string
}

export async function attachDocument(
  userId: string,
  input: { applicationId: string; documentId: string; role: (typeof documentRoles)[number] },
) {
  const db = await createClient()
  check(
    "application_documents.insert",
    await db.from("application_documents").insert({
      application_id: input.applicationId,
      document_id: input.documentId,
      user_id: userId,
      role: input.role,
    }),
  )
  await logActivity(db, userId, "document", input.documentId, "document.attached", { role: input.role })
}

export async function deleteDocument(userId: string, id: string) {
  const db = await createClient()
  const row = check(
    "documents.select",
    await db.from("documents").select("id, storage_path").eq("id", id).maybeSingle(),
  )
  if (!row) return false
  if (row.storage_path) {
    const removed = await db.storage.from("documents").remove([row.storage_path])
    if (removed.error) throw new Error(`documents.storage.remove failed: ${removed.error.message}`)
  }
  const rows = check("documents.delete", await db.from("documents").delete().eq("id", id).select("id"))
  if (!rows?.length) return false
  await logActivity(db, userId, "document", id, "document.deleted", {})
  return true
}

/** Short-lived URL for a stored file, or the external link. Null when the row is missing. */
export async function documentTarget(id: string) {
  const db = await createClient()
  const row = check(
    "documents.select",
    await db.from("documents").select("storage_path, external_url").eq("id", id).maybeSingle(),
  )
  if (!row) return null
  if (row.external_url) return row.external_url
  if (!row.storage_path) return null
  const signed = await db.storage.from("documents").createSignedUrl(row.storage_path, 60)
  if (signed.error || !signed.data?.signedUrl) return null
  return signed.data.signedUrl
}
