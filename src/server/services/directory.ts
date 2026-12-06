import "server-only"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { normalizeDomain, normalizeJobUrl } from "@/lib/url"
import { check, DbError, logActivity, one, required } from "./db"

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .transform((v) => v || null)

const optionalUrl = optional(2048).transform((v, ctx) => {
  if (!v) return null
  const n = normalizeJobUrl(v)
  if (!n) {
    ctx.addIssue({ code: "custom", message: "Enter an http(s) link." })
    return z.NEVER
  }
  return n.url
})

// ---------------------------------------------------------------------------
// Companies
// ---------------------------------------------------------------------------

export const companySchema = z.object({
  name: z.string().trim().min(1, "Enter the company name.").max(200, "Use at most 200 characters."),
  website: optionalUrl,
  location: optional(200),
  industry: optional(100),
  size: optional(50),
  notes_md: optional(100_000),
})
export type CompanyInput = z.infer<typeof companySchema>

export type CompanyListItem = {
  id: string
  name: string
  domain: string | null
  website: string | null
  location: string | null
  industry: string | null
  opportunities: number
  contacts: number
}

export async function listCompanies(): Promise<CompanyListItem[]> {
  const db = await createClient()
  const rows = check(
    "companies.select",
    await db
      .from("companies")
      .select("id, name, domain, website, location, industry, opportunities(count), contacts(count)")
      .order("name")
      .limit(2000),
  )
  return (rows ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    domain: c.domain,
    website: c.website,
    location: c.location,
    industry: c.industry,
    opportunities: one(c.opportunities as { count: number }[])?.count ?? 0,
    contacts: one(c.contacts as { count: number }[])?.count ?? 0,
  }))
}

export type CompanyDetail = {
  id: string
  name: string
  domain: string | null
  website: string | null
  location: string | null
  industry: string | null
  size: string | null
  notes_md: string | null
  opportunities: { id: string; title: string; status: string; application_id: string | null }[]
  contacts: { id: string; full_name: string; role: string | null; email: string | null }[]
}

export async function getCompany(id: string): Promise<CompanyDetail | null> {
  const db = await createClient()
  const c = check(
    "companies.select",
    await db
      .from("companies")
      .select(
        "id, name, domain, website, location, industry, size, notes_md, opportunities(id, title, status, applications(id)), contacts(id, full_name, role, email)",
      )
      .eq("id", id)
      .maybeSingle(),
  )
  if (!c) return null
  return {
    ...c,
    opportunities: (c.opportunities ?? []).map((o: { id: string; title: string; status: string; applications: unknown }) => ({
      id: o.id,
      title: o.title,
      status: o.status,
      application_id: one(o.applications as { id: string }[] | { id: string } | null)?.id ?? null,
    })),
    contacts: c.contacts ?? [],
  } as CompanyDetail
}

export async function saveCompany(userId: string, id: string | null, input: CompanyInput) {
  const db = await createClient()
  const row = { ...input, domain: normalizeDomain(input.website) }
  if (id) {
    const rows = check("companies.update", await db.from("companies").update(row).eq("id", id).select("id"))
    if (!rows?.length) throw new DbError("companies.update", "P0002")
    await logActivity(db, userId, "company", id, "company.updated")
    return id
  }
  const created = required("companies.insert", await db.from("companies").insert({ ...row, user_id: userId }).select("id").single())
  await logActivity(db, userId, "company", created.id, "company.created")
  return created.id as string
}

/** Opportunities and contacts keep their rows; their company link becomes empty. */
export async function deleteCompany(userId: string, id: string) {
  const db = await createClient()
  const rows = check("companies.delete", await db.from("companies").delete().eq("id", id).select("id"))
  if (!rows?.length) throw new DbError("companies.delete", "P0002")
  await logActivity(db, userId, "company", id, "company.deleted")
}

export async function listCompanyOptions(): Promise<{ id: string; name: string }[]> {
  const db = await createClient()
  return check("companies.select", await db.from("companies").select("id, name").order("name").limit(2000)) ?? []
}

// ---------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------

export const contactSchema = z.object({
  full_name: z.string().trim().min(1, "Enter the name.").max(200, "Use at most 200 characters."),
  company_id: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  role: optional(200),
  email: optional(320).pipe(z.email("Enter a valid email address.").nullable()).transform((v) => v?.toLowerCase() ?? null),
  phone: optional(50),
  linkedin_url: optionalUrl,
  relationship: optional(100),
  notes_md: optional(100_000),
})
export type ContactInput = z.infer<typeof contactSchema>

export type ContactListItem = {
  id: string
  full_name: string
  role: string | null
  email: string | null
  relationship: string | null
  last_contacted_at: string | null
  company: { id: string; name: string } | null
}

export async function listContacts(): Promise<ContactListItem[]> {
  const db = await createClient()
  const rows = check(
    "contacts.select",
    await db
      .from("contacts")
      .select("id, full_name, role, email, relationship, last_contacted_at, company:companies(id, name)")
      .order("full_name")
      .limit(5000),
  )
  return (rows ?? []).map((c) => ({ ...c, company: one(c.company) })) as ContactListItem[]
}

export type ContactDetail = ContactListItem & {
  company_id: string | null
  phone: string | null
  linkedin_url: string | null
  notes_md: string | null
  applications: { application_id: string; role: string | null; title: string }[]
}

export async function getContact(id: string): Promise<ContactDetail | null> {
  const db = await createClient()
  const c = check(
    "contacts.select",
    await db
      .from("contacts")
      .select(
        "id, full_name, company_id, role, email, phone, linkedin_url, relationship, notes_md, last_contacted_at, company:companies(id, name), application_contacts(application_id, role, application:applications(opportunity:opportunities(title)))",
      )
      .eq("id", id)
      .maybeSingle(),
  )
  if (!c) return null
  type Link = { application_id: string; role: string | null; application: unknown }
  return {
    ...c,
    company: one(c.company),
    applications: ((c.application_contacts ?? []) as Link[]).map((l) => {
      const app = one(l.application as { opportunity: unknown } | null)
      const opp = one(app?.opportunity as { title: string } | null)
      return { application_id: l.application_id, role: l.role, title: opp?.title ?? "(untitled)" }
    }),
  } as ContactDetail
}

export async function saveContact(userId: string, id: string | null, input: ContactInput) {
  const db = await createClient()
  if (id) {
    const rows = check("contacts.update", await db.from("contacts").update(input).eq("id", id).select("id"))
    if (!rows?.length) throw new DbError("contacts.update", "P0002")
    await logActivity(db, userId, "contact", id, "contact.updated")
    return id
  }
  const created = required("contacts.insert", await db.from("contacts").insert({ ...input, user_id: userId }).select("id").single())
  await logActivity(db, userId, "contact", created.id, "contact.created")
  return created.id as string
}

export async function deleteContact(userId: string, id: string) {
  const db = await createClient()
  const rows = check("contacts.delete", await db.from("contacts").delete().eq("id", id).select("id"))
  if (!rows?.length) throw new DbError("contacts.delete", "P0002")
  await logActivity(db, userId, "contact", id, "contact.deleted")
}

export async function listContactOptions(): Promise<{ id: string; full_name: string; company: string | null }[]> {
  const db = await createClient()
  const rows = check("contacts.select", await db.from("contacts").select("id, full_name, company:companies(name)").order("full_name").limit(5000))
  return (rows ?? []).map((c) => ({ id: c.id, full_name: c.full_name, company: one(c.company)?.name ?? null }))
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export type SearchHit = {
  kind: "opportunity" | "company" | "contact"
  id: string
  title: string
  subtitle: string | null
  application_id: string | null
}

export async function searchWorkspace(q: string): Promise<SearchHit[]> {
  if (!q.trim()) return []
  const db = await createClient()
  return (check("search_workspace", await db.rpc("search_workspace", { q: q.slice(0, 200), p_limit: 20 })) ?? []) as SearchHit[]
}
