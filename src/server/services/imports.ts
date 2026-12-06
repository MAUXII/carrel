import "server-only"
import { createClient } from "@/lib/supabase/server"
import { SCHEMA_VERSION, type toCommitPayload } from "@/features/import/format"
import { check, required } from "./db"

export type CommitPayload = ReturnType<typeof toCommitPayload>
export type ImportReport = {
  companies: number
  opportunities: number
  snapshots: number
  contacts: number
  duplicates: number
  skipped: number
}

/**
 * Stores the reviewed payload, then writes it in one transaction (commit_import).
 * Two steps in the DB keep an audit row of every import, committed or not.
 */
export async function commitImport(userId: string, payload: CommitPayload, source: "file" | "paste"): Promise<ImportReport> {
  const db = await createClient()
  const { id } = required(
    "imports.insert",
    await db
      .from("imports")
      .insert({ user_id: userId, source, schema_version: SCHEMA_VERSION, payload })
      .select("id")
      .single(),
  )
  return check("commit_import", await db.rpc("commit_import", { p_import_id: id })) as ImportReport
}
