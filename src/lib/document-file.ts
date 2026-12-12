/** Shared by the browser upload and the server record. The bucket enforces the same cap. */
export const MAX_DOCUMENT_BYTES = 52_428_800

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  md: "text/markdown",
}

const ALLOWED = new Set(Object.values(MIME_BY_EXT))

export function mimeFor(name: string, type: string) {
  const clean = type.split(";")[0]?.trim().toLowerCase() ?? ""
  if (ALLOWED.has(clean)) return clean
  const ext = name.split(".").pop()?.toLowerCase() ?? ""
  return MIME_BY_EXT[ext] ?? null
}

export function isAllowedMime(mime: string) {
  return ALLOWED.has(mime)
}
