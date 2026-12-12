"use server"

import { randomUUID } from "node:crypto"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getSessionUser, createClient } from "@/lib/supabase/server"
import { MAX_DOCUMENT_BYTES } from "@/lib/document-file"
import { attachDocument, createLinkedDocument, deleteDocument, documentKinds, documentRoles, recordStoredDocument } from "@/server/services/documents"

export type DocumentFormState = { ok?: boolean; message?: string }

const storedSchema = z.object({
  id: z.uuid(),
  kind: z.enum(documentKinds),
  title: z.string().trim().min(1, "Enter a title.").max(200, "Use at most 200 characters."),
  mime: z.string().max(200),
  size: z.number().int().positive().max(MAX_DOCUMENT_BYTES),
  checksum: z.string().regex(/^[0-9a-f]{64}$/),
})

export async function prepareStoredUpload(): Promise<{ id: string; path: string; token: string } | { message: string }> {
  const user = await getSessionUser()
  if (!user) return { message: "Your session ended. Sign in again." }
  const id = randomUUID()
  const path = `${user.id}/${id}`
  const db = await createClient()
  const signed = await db.storage.from("documents").createSignedUploadUrl(path)
  if (signed.error || !signed.data?.token) return { message: "Could not store the file. Try again." }
  return { id, path, token: signed.data.token }
}

export async function registerStoredDocument(input: z.infer<typeof storedSchema>): Promise<DocumentFormState> {
  const user = await getSessionUser()
  if (!user) return { message: "Your session ended. Sign in again." }
  const parsed = storedSchema.safeParse(input)
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Could not save the document. Try again." }
  try {
    const result = await recordStoredDocument(user.id, parsed.data)
    if ("error" in result) return { message: result.error }
  } catch {
    return { message: "Could not save the document. Try again." }
  }
  revalidatePath("/documents")
  revalidatePath("/pipeline")
  return { ok: true }
}

export async function addDocumentLink(_prev: DocumentFormState, formData: FormData): Promise<DocumentFormState> {
  const user = await getSessionUser()
  if (!user) return { message: "Your session ended. Sign in again." }
  const kind = z.enum(documentKinds).safeParse(formData.get("kind"))
  if (!kind.success) return { message: "Choose what kind of document this is." }
  try {
    await createLinkedDocument(user.id, {
      title: String(formData.get("title") ?? ""),
      kind: kind.data,
      url: String(formData.get("url") ?? ""),
    })
  } catch {
    return { message: "Could not save that link. Use an http or https URL and a title." }
  }
  revalidatePath("/documents")
  return { ok: true }
}

export async function removeDocument(formData: FormData) {
  const user = await getSessionUser()
  if (!user) return
  const id = z.uuid().safeParse(formData.get("id"))
  if (!id.success) return
  await deleteDocument(user.id, id.data)
  revalidatePath("/documents")
  revalidatePath("/pipeline")
}

const attachSchema = z.object({
  applicationId: z.uuid(),
  documentId: z.uuid(),
  role: z.enum(documentRoles),
})

export async function attachToApplication(_prev: DocumentFormState, formData: FormData): Promise<DocumentFormState> {
  const user = await getSessionUser()
  if (!user) return { message: "Your session ended. Sign in again." }
  const parsed = attachSchema.safeParse({
    applicationId: formData.get("applicationId"),
    documentId: formData.get("documentId"),
    role: formData.get("role"),
  })
  if (!parsed.success) return { message: "Choose a document and how it was used." }
  try {
    await attachDocument(user.id, parsed.data)
  } catch {
    return { message: "Could not attach that document. It may already be on this application." }
  }
  revalidatePath(`/pipeline/${parsed.data.applicationId}`)
  return { ok: true }
}
