import "server-only"
import { createClient } from "@/lib/supabase/server"

export type Db = Awaited<ReturnType<typeof createClient>>

/** Postgres error codes the UI turns into specific messages. */
export class DbError extends Error {
  constructor(
    readonly op: string,
    readonly code: string | undefined,
    message?: string,
  ) {
    super(`${op} failed: ${code ?? message ?? "unknown"}`)
  }
}

export function check<T>(op: string, result: { data: T; error: { code?: string; message: string } | null }): T {
  if (result.error) throw new DbError(op, result.error.code, result.error.message)
  return result.data
}

/** True when PostgREST or Postgres says the relation is not there yet. */
export function missingRelation(error: { code?: string; message: string } | null) {
  if (!error) return false
  return error.code === "42P01" || error.code === "PGRST205" || /schema cache/i.test(error.message)
}

export async function logActivity(
  db: Db,
  userId: string,
  subjectType: string,
  subjectId: string,
  action: string,
  changes: Record<string, unknown> = {},
) {
  const { error } = await db.from("activity_events").insert({
    user_id: userId,
    actor_type: "user",
    subject_type: subjectType,
    subject_id: subjectId,
    action,
    changes,
  })
  if (error) throw new DbError("activity_events.insert", error.code, error.message)
}

/** First element of a to-one embed, which supabase-js types as an array when untyped. */
export function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

/** For `.single()` reads and inserts: data is never null once the error is null. */
export function required<R extends { data: unknown; error: { code?: string; message: string } | null }>(
  op: string,
  result: R,
): NonNullable<R["data"]> {
  const data = check(op, result)
  if (data == null) throw new DbError(op, "P0002")
  return data as NonNullable<R["data"]>
}
