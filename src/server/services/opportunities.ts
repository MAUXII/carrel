import "server-only"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { normalizeJobUrl } from "@/lib/url"
import { emptyExistingKeys, titleCompanyKey, type ExistingKeys } from "@/features/import/format"
import { check, logActivity, one, required } from "./db"

export type InboxItem = {
  id: string
  title: string
  source: "manual" | "import" | "agent" | "extension"
  source_url: string | null
  location: string | null
  work_mode: string | null
  deadline_at: string | null
  created_at: string
  company: { id: string; name: string } | null
  grant_name: string | null
  /** True when a Job Snapshot exists; the text loads on demand (it can be up to 200k characters). */
  has_snapshot: boolean
}

/** Opportunities waiting for review, newest first (D-04: one Inbox for every source). */
export async function listInbox(): Promise<InboxItem[]> {
  const db = await createClient()
  const rows = check(
    "opportunities.select",
    await db
      .from("opportunities")
      .select(
        "id, title, source, source_url, location, work_mode, deadline_at, created_at, company:companies(id, name), grant:agent_grants!submitted_by_grant_id(name), job_snapshots(count)",
      )
      .eq("status", "pending_review")
      .order("created_at", { ascending: false })
      .limit(500),
  )
  return (rows ?? []).map(({ job_snapshots, grant, ...r }) => ({
    ...r,
    company: one(r.company),
    grant_name: one(grant)?.name ?? null,
    has_snapshot: (one(job_snapshots as { count: number }[])?.count ?? 0) > 0,
  })) as InboxItem[]
}

/** Latest Job Snapshot text for one opportunity (RLS-scoped), or null. */
export async function getLatestSnapshot(opportunityId: string): Promise<{ content_text: string; captured_at: string } | null> {
  const db = await createClient()
  return check(
    "job_snapshots.select",
    await db
      .from("job_snapshots")
      .select("content_text, captured_at")
      .eq("opportunity_id", opportunityId)
      .order("captured_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  )
}

export const quickAddSchema = z.object({
  title: z.string().trim().min(1, "Enter the job title.").max(300, "Use at most 300 characters."),
  url: z
    .string()
    .trim()
    .max(2048, "Use at most 2048 characters.")
    .transform((v, ctx) => {
      if (!v) return null
      const n = normalizeJobUrl(v)
      if (!n) {
        ctx.addIssue({ code: "custom", message: "Enter an http(s) link." })
        return z.NEVER
      }
      return n
    }),
  company: z.string().trim().max(200, "Use at most 200 characters.").transform((v) => v || null),
  description: z.string().trim().max(200_000, "The description is too long.").transform((v) => v || null),
})
export type QuickAddInput = z.infer<typeof quickAddSchema>

export type QuickAddResult = { kind: "created"; id: string } | { kind: "duplicate"; id: string; title: string; status: string }

/** Adds a manual opportunity to the Inbox. An exact link match returns the existing row instead. */
export async function quickAddOpportunity(userId: string, input: QuickAddInput): Promise<QuickAddResult> {
  const db = await createClient()
  if (input.url) {
    const existing = check(
      "opportunities.select",
      await db
        .from("opportunities")
        .select("id, title, status")
        .eq("source_url_normalized", input.url.key)
        .maybeSingle(),
    )
    if (existing) return { kind: "duplicate", id: existing.id, title: existing.title, status: existing.status }
  }

  let companyId: string | null = null
  if (input.company) {
    companyId = check("import_resolve_company", await db.rpc("import_resolve_company", { p_company: { name: input.company } }))
  }

  const inserted = await db
    .from("opportunities")
    .insert({
      user_id: userId,
      title: input.title,
      company_id: companyId,
      source: "manual",
      source_url: input.url?.url ?? null,
      source_url_normalized: input.url?.key ?? null,
    })
    .select("id")
    .single()
  // A concurrent add of the same link loses the unique race: report it as a duplicate.
  if (inserted.error?.code === "23505" && input.url) {
    const again = required(
      "opportunities.select",
      await db.from("opportunities").select("id, title, status").eq("source_url_normalized", input.url.key).single(),
    )
    return { kind: "duplicate", id: again.id, title: again.title, status: again.status }
  }
  const { id } = required("opportunities.insert", inserted)

  if (input.description) {
    check(
      "job_snapshots.insert",
      await db
        .from("job_snapshots")
        .insert({ user_id: userId, opportunity_id: id, content_text: input.description, source_url: input.url?.url ?? null }),
    )
  }
  await logActivity(db, userId, "opportunity", id, "opportunity.created", { source: "manual" })
  return { kind: "created", id }
}

export async function setOpportunityStatus(userId: string, id: string, status: "dismissed" | "pending_review") {
  const db = await createClient()
  const rows = check(
    "opportunities.update",
    await db
      .from("opportunities")
      .update({ status })
      .eq("id", id)
      .in("status", status === "dismissed" ? ["pending_review", "saved"] : ["dismissed"])
      .select("id"),
  )
  if (!rows?.length) throw new Error("opportunities.update matched no row")
  await logActivity(db, userId, "opportunity", id, status === "dismissed" ? "opportunity.dismissed" : "opportunity.restored")
}

/** Creates the application in the first active stage. Idempotent. Returns the application id. */
export async function promoteOpportunity(id: string, stageId?: string): Promise<string> {
  const db = await createClient()
  return check(
    "promote_opportunity",
    await db.rpc("promote_opportunity", { p_opportunity_id: id, ...(stageId ? { p_stage_id: stageId } : {}) }),
  ) as string
}

/** Everything the import preview needs for duplicate detection. RLS limits it to the user. */
export async function getExistingKeys(): Promise<ExistingKeys> {
  const db = await createClient()
  const [opps, contacts, companies] = await Promise.all([
    db.from("opportunities").select("title, source_url_normalized, company:companies(name)").limit(10_000),
    db.from("contacts").select("full_name, email, company:companies(name)").limit(10_000),
    db.from("companies").select("name, domain").limit(10_000),
  ])
  const keys = emptyExistingKeys()
  for (const o of check("opportunities.select", opps) ?? []) {
    if (o.source_url_normalized) keys.urlKeys.add(o.source_url_normalized)
    keys.titleCompany.add(titleCompanyKey(o.title, one(o.company)?.name))
  }
  for (const c of check("contacts.select", contacts) ?? []) {
    if (c.email) keys.contactEmails.add(c.email.toLowerCase())
    keys.contactNameCompany.add(titleCompanyKey(c.full_name, one(c.company)?.name))
  }
  for (const c of check("companies.select", companies) ?? []) {
    keys.companyNames.add(c.name.trim().toLowerCase())
    if (c.domain) keys.companyDomains.add(c.domain)
  }
  return keys
}
