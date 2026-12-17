import "server-only"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { check, missingRelation } from "./db"

export type ClaimEvidence = {
  kind: "confirmation_email" | "confirmation_page" | "ats_portal" | "other"
  observed_at: string
  source: string
  reference?: string
  summary: string
}

export type PendingClaim = {
  id: string
  grant_name: string
  claimed_applied_at: string
  evidence: ClaimEvidence
  created_at: string
  opportunity: { id: string; title: string; source_url: string | null; company: string | null }
}

export type ClaimDecision = { done: string[]; skipped: { id: string; reason: string }[] }

const one = <T,>(value: T | T[] | null): T | null => (Array.isArray(value) ? (value[0] ?? null) : value)

/** Applied claims from assistants that wait for the user, oldest application first. */
export async function listPendingClaims(): Promise<PendingClaim[]> {
  const db = await createClient()
  const result = await db
    .from("application_claims")
    .select(
      "id, grant_name, claimed_applied_at, evidence, created_at, opportunity:opportunities(id, title, source_url, company:companies(name))",
    )
    .eq("status", "pending")
    .order("claimed_applied_at", { ascending: true })
    .limit(100)
  if (missingRelation(result.error)) return []
  const rows = check("application_claims.select", result) ?? []
  return rows.map(({ opportunity, ...row }) => {
    const opp = one(opportunity as unknown as { id: string; title: string; source_url: string | null; company: { name: string } | { name: string }[] | null })
    return {
      ...row,
      opportunity: {
        id: opp?.id ?? "",
        title: opp?.title ?? "Untitled job",
        source_url: opp?.source_url ?? null,
        company: one(opp?.company ?? null)?.name ?? null,
      },
    }
  }) as PendingClaim[]
}

/** How many claims wait, for Today. */
export async function countPendingClaims(): Promise<number> {
  const db = await createClient()
  const result = await db.from("application_claims").select("id", { count: "exact", head: true }).eq("status", "pending")
  if (missingRelation(result.error)) return 0
  check("application_claims.count", result)
  return result.count ?? 0
}

const decision = z.object({
  confirmed: z.array(z.string()).optional(),
  rejected: z.array(z.string()).optional(),
  skipped: z.array(z.object({ id: z.string(), reason: z.string() })),
})

/** The user confirms or rejects claims (max 100). The database checks ownership again. */
export async function decideClaims(ids: string[], verdict: "confirm" | "reject"): Promise<ClaimDecision> {
  const db = await createClient()
  const fn = verdict === "confirm" ? "confirm_claims" : "reject_claims"
  const data = check(`${fn}.rpc`, await db.rpc(fn, { p_ids: ids }))
  const parsed = decision.parse(data)
  return { done: parsed.confirmed ?? parsed.rejected ?? [], skipped: parsed.skipped }
}
