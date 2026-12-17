import "server-only"
import { z } from "zod"
import { hashAgentToken, newAgentToken, requestHash, type AgentScope } from "@/lib/agent"
import { normalizeJobUrl } from "@/lib/url"
import { createAnonClient } from "@/lib/supabase/anon"
import { createClient } from "@/lib/supabase/server"
import type { AppliedClaim, OpportunitySubmission } from "@/features/agents/schema"
import { check, required } from "./db"
import { WRITE_OPS, type AgentOp } from "@/features/agents/ops"

export type { AgentOp } from "@/features/agents/ops"

const envelope = z.object({
  ok: z.boolean(),
  status: z.number().int(),
  body: z.unknown().optional(),
  error: z.string().optional(),
  retry_after: z.number().optional(),
  replayed: z.boolean().optional(),
})

export type AgentEnvelope = z.infer<typeof envelope>

export type AgentGrant = {
  id: string
  name: string
  token_prefix: string
  scopes: string[]
  last_used_at: string | null
  revoked_at: string | null
  created_at: string
}

export type AgentActivity = {
  id: string
  action: string
  changes: Record<string, unknown>
  created_at: string
}

export async function listAgentGrants(): Promise<AgentGrant[]> {
  const db = await createClient()
  return (check(
    "agent_grants.select",
    await db
      .from("agent_grants")
      .select("id, name, token_prefix, scopes, last_used_at, revoked_at, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ) ?? []) as AgentGrant[]
}

export async function listAgentActivity(): Promise<AgentActivity[]> {
  const db = await createClient()
  return (check(
    "activity_events.select",
    await db
      .from("activity_events")
      .select("id, action, changes, created_at")
      .eq("actor_type", "agent")
      .order("created_at", { ascending: false })
      .limit(8),
  ) ?? []) as AgentActivity[]
}

/** Stores the hash and returns the raw token once. Scopes are fixed after this. */
export async function createAgentGrant(userId: string, name: string, scopes: AgentScope[]) {
  const db = await createClient()
  const { token, hash, prefix } = newAgentToken()
  required(
    "agent_grants.insert",
    await db
      .from("agent_grants")
      .insert({ user_id: userId, name, token_prefix: prefix, token_hash: `\\x${hash}`, scopes })
      .select("id")
      .single(),
  )
  return token
}

export async function revokeAgentGrant(id: string) {
  const db = await createClient()
  check(
    "agent_grants.revoke",
    await db.from("agent_grants").update({ revoked_at: new Date().toISOString() }).eq("id", id).is("revoked_at", null).select("id"),
  )
}

export type PreparedOpportunity = {
  title: string
  source_url: string | null
  source_url_normalized: string | null
  company_name: string | null
  location: string | null
  work_mode: "onsite" | "hybrid" | "remote" | null
  description: string | null
}

/** Turns a submission into the object the database stores. A bad link is null. */
export function prepareOpportunity(input: OpportunitySubmission): PreparedOpportunity | null {
  const url = input.url ? normalizeJobUrl(input.url) : null
  if (input.url && !url) return null
  return {
    title: input.title,
    source_url: url?.url ?? null,
    source_url_normalized: url?.key ?? null,
    company_name: input.company || null,
    location: input.location || null,
    work_mode: input.work_mode ?? null,
    description: input.description || null,
  }
}

/**
 * A claim as the database stores it. A link becomes source_url_normalized, so the claim finds
 * the job the same way a duplicate submission does. A bad link is null.
 */
export function prepareClaim(input: AppliedClaim): Record<string, unknown> | null {
  const { url, ...rest } = input
  if (!url) return rest
  const normalized = normalizeJobUrl(url)
  if (!normalized) return null
  return { ...rest, source_url_normalized: normalized.key }
}

/**
 * Calls agent_dispatch. The token is hashed here and never written to a log.
 * Database errors become a generic 503 so a Postgres message cannot leak a row.
 */
export async function dispatchAgent(
  token: string,
  op: AgentOp,
  input: Record<string, unknown>,
  idempotencyKey: string | null,
): Promise<AgentEnvelope> {
  const db = await createAnonClient()
  const { data, error } = await db.rpc("agent_dispatch", {
    p_token_hash: hashAgentToken(token),
    p_idempotency_key: idempotencyKey,
    p_request_hash: WRITE_OPS.has(op) ? requestHash(input) : null,
    p_op: op,
    p_input: input as never,
  })
  if (error) return { ok: false, status: 503, error: "unavailable" }
  const parsed = envelope.safeParse(data)
  if (!parsed.success) return { ok: false, status: 503, error: "unavailable" }
  return parsed.data
}

export function bearerToken(header: string | null) {
  if (!header) return null
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(header)
  return match?.[1] ?? null
}

