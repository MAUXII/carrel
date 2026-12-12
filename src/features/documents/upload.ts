"use client"

import { mimeFor, MAX_DOCUMENT_BYTES } from "@/lib/document-file"
import { createClient } from "@/lib/supabase/client"
import { prepareStoredUpload, registerStoredDocument, type DocumentFormState } from "./actions"

/** Uploads straight to the private bucket, then asks the server to record the row. */
export async function storeDocumentFile(file: unknown, kind: string, title: string): Promise<DocumentFormState> {
  if (!(file instanceof File) || file.size === 0) return { message: "Choose a file." }
  if (file.size > MAX_DOCUMENT_BYTES) return { message: "Files have to be under 50 MB." }
  const mime = mimeFor(file.name, file.type)
  const documentKind = asKind(kind)
  if (!mime) return { message: "Use a PDF, Word, text or Markdown file." }
  if (!documentKind) return { message: "Choose what kind of document this is." }

  const prepared = await prepareStoredUpload()
  if ("message" in prepared) return prepared

  const db = createClient()
  const bytes = new Uint8Array(await file.arrayBuffer())
  const checksum = await sha256Hex(bytes)
  const uploaded = await db.storage.from("documents").uploadToSignedUrl(prepared.path, prepared.token, bytes, {
    contentType: mime,
  })
  if (uploaded.error) return { message: "Could not store the file. Try again." }

  const saved = await registerStoredDocument({
    id: prepared.id,
    kind: documentKind,
    title: title.trim() || file.name.slice(0, 200),
    mime,
    size: bytes.length,
    checksum,
  })
  if (!saved.ok) await db.storage.from("documents").remove([prepared.path])
  return saved
}

function asKind(value: string): "resume" | "cover_letter" | "portfolio" | "other" | null {
  if (value === "resume" || value === "cover_letter" || value === "portfolio" || value === "other") return value
  return null
}

async function sha256Hex(bytes: Uint8Array) {
  const copy = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(copy).set(bytes)
  const digest = await crypto.subtle.digest("SHA-256", copy)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
}
