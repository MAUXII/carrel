/**
 * Carrel JSON import/export format, schema version 1.
 *
 * One format for both directions, so an export always round-trips through
 * import. Accepted shapes:
 *   - a bare array of opportunities;
 *   - { "opportunities": [...] } (what most agents and scripts produce);
 *   - a full Carrel export: { format, schema_version, companies, opportunities,
 *     contacts, ...export-only sections that import ignores }.
 * Each item is validated on its own, so one bad row never blocks the rest.
 */
import { z } from "zod"
import { dateKeyToInstant } from "@/lib/dates"
import { normalizeDomain, normalizeJobUrl } from "@/lib/url"

export const SCHEMA_VERSION = 1
export const MAX_IMPORT_BYTES = 2_000_000
export const MAX_OPPORTUNITIES = 500
export const MAX_CONTACTS = 1000
export const MAX_COMPANIES = 1000

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .transform((v) => (v === "" ? null : v))
    .nullish()

const dateInput = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isNaN(Date.parse(v)), "Use YYYY-MM-DD or an ISO date-time.")
  .nullish()

const companyRef = z.union([
  z.string().trim().min(1).max(200),
  z.object({
    name: z.string().trim().min(1, "Company name is required.").max(200),
    domain: text(253),
    website: text(2048),
  }),
])

export const opportunityInput = z.object({
  title: z.string().trim().min(1, "Title is required.").max(300, "Use at most 300 characters."),
  url: text(2048),
  company: companyRef.nullish(),
  location: text(200),
  work_mode: z.enum(["onsite", "hybrid", "remote"]).nullish(),
  salary: z
    .object({
      min: z.number().nonnegative().nullish(),
      max: z.number().nonnegative().nullish(),
      currency: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code.")
        .nullish(),
      period: z.enum(["hour", "day", "week", "month", "year"]).nullish(),
    })
    .refine((s) => s.min == null || s.max == null || s.min <= s.max, "Minimum salary is above the maximum.")
    .nullish(),
  posted_at: dateInput,
  deadline_at: dateInput,
  description: text(200_000),
})

export const contactInput = z.object({
  full_name: z.string().trim().min(1, "Name is required.").max(200),
  role: text(200),
  email: z
    .string()
    .trim()
    .max(320)
    .transform((v) => (v === "" ? null : v.toLowerCase()))
    .pipe(z.email("Enter a valid email address.").nullable())
    .nullish(),
  phone: text(50),
  linkedin_url: text(2048),
  relationship: text(100),
  notes_md: text(100_000),
  company: companyRef.nullish(),
})

export const companyInput = z.object({
  name: z.string().trim().min(1, "Company name is required.").max(200),
  domain: text(253),
  website: text(2048),
  location: text(200),
  size: text(50),
  industry: text(100),
  notes_md: text(100_000),
})

const fileShape = z.union([
  z.array(z.unknown()),
  z.object({
    format: z.literal("carrel").optional(),
    schema_version: z.literal(SCHEMA_VERSION, "Unsupported schema_version (expected 1).").optional(),
    companies: z.array(z.unknown()).max(MAX_COMPANIES, `At most ${MAX_COMPANIES} companies per import.`).optional(),
    opportunities: z
      .array(z.unknown())
      .max(MAX_OPPORTUNITIES, `At most ${MAX_OPPORTUNITIES} opportunities per import.`)
      .optional(),
    contacts: z.array(z.unknown()).max(MAX_CONTACTS, `At most ${MAX_CONTACTS} contacts per import.`).optional(),
  }),
])

// ---------------------------------------------------------------------------
// Normalized rows (the shape commit_import() reads)
// ---------------------------------------------------------------------------

export type CompanyRow = {
  name: string
  domain: string | null
  website: string | null
  location?: string | null
  size?: string | null
  industry?: string | null
  notes_md?: string | null
}

export type OpportunityRow = {
  title: string
  source_url: string | null
  source_url_normalized: string | null
  company: CompanyRow | null
  location: string | null
  work_mode: "onsite" | "hybrid" | "remote" | null
  salary_min: number | null
  salary_max: number | null
  salary_currency: string | null
  salary_period: string | null
  posted_at: string | null
  deadline_at: string | null
  snapshot_text: string | null
}

export type ContactRow = {
  full_name: string
  role: string | null
  email: string | null
  phone: string | null
  linkedin_url: string | null
  relationship: string | null
  notes_md: string | null
  company: CompanyRow | null
}

export type RowStatus = "new" | "duplicate" | "possible_duplicate" | "invalid"

export type PreviewRow<T> = {
  index: number
  status: RowStatus
  include: boolean
  reason: string | null
  label: string
  data: T | null
  errors: string[]
}

export type ImportPreview = {
  companies: PreviewRow<CompanyRow>[]
  opportunities: PreviewRow<OpportunityRow>[]
  contacts: PreviewRow<ContactRow>[]
}

/** What the user already has, for duplicate detection. Keys are lowercase. */
export type ExistingKeys = {
  urlKeys: Set<string>
  /** `${title}|${company}` */
  titleCompany: Set<string>
  contactEmails: Set<string>
  /** `${full_name}|${company}` */
  contactNameCompany: Set<string>
  /** company domains and lowercase names */
  companyDomains: Set<string>
  companyNames: Set<string>
}

export const emptyExistingKeys = (): ExistingKeys => ({
  urlKeys: new Set(),
  titleCompany: new Set(),
  contactEmails: new Set(),
  contactNameCompany: new Set(),
  companyDomains: new Set(),
  companyNames: new Set(),
})

export const titleCompanyKey = (title: string, company: string | null | undefined) =>
  `${title.trim().toLowerCase()}|${(company ?? "").trim().toLowerCase()}`

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

export type ParseResult =
  | { ok: true; raw: { companies: unknown[]; opportunities: unknown[]; contacts: unknown[] } }
  | { ok: false; error: string }

export function parseImportText(input: string): ParseResult {
  if (new TextEncoder().encode(input).length > MAX_IMPORT_BYTES) {
    return { ok: false, error: "The file is larger than 2 MB. Split it into smaller imports." }
  }
  let json: unknown
  try {
    json = JSON.parse(input)
  } catch {
    return { ok: false, error: "This is not valid JSON." }
  }
  const shape = fileShape.safeParse(json)
  if (!shape.success) {
    return { ok: false, error: shape.error.issues[0]?.message ?? "Unrecognized file shape." }
  }
  if (Array.isArray(shape.data)) {
    if (shape.data.length > MAX_OPPORTUNITIES) {
      return { ok: false, error: `At most ${MAX_OPPORTUNITIES} opportunities per import.` }
    }
    return { ok: true, raw: { companies: [], opportunities: shape.data, contacts: [] } }
  }
  const { companies = [], opportunities = [], contacts = [] } = shape.data
  if (!companies.length && !opportunities.length && !contacts.length) {
    return { ok: false, error: "Nothing to import: no opportunities, companies or contacts found." }
  }
  return { ok: true, raw: { companies, opportunities, contacts } }
}

function companyRow(ref: z.infer<typeof companyRef> | null | undefined): CompanyRow | null {
  if (!ref) return null
  // A bare name never guesses a domain: posting hosts (careers.x.com, ATS
  // boards) rarely equal the employer's domain.
  if (typeof ref === "string") return { name: ref, domain: null, website: null }
  const website = ref.website ? (normalizeJobUrl(ref.website)?.url ?? null) : null
  return { name: ref.name, domain: normalizeDomain(ref.domain ?? ref.website ?? null), website }
}

function toInstant(value: string | null | undefined, timeZone: string, endOfDay: boolean): string | null {
  if (!value) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const start = dateKeyToInstant(value, timeZone)
    if (!start) return null
    return new Date(start.getTime() + (endOfDay ? 86_399_000 : 0)).toISOString()
  }
  return new Date(value).toISOString()
}

const issuesOf = (error: z.ZodError) =>
  error.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))

const labelOf = (item: unknown, key: string) =>
  item && typeof item === "object" && key in item && typeof (item as Record<string, unknown>)[key] === "string"
    ? String((item as Record<string, unknown>)[key]).slice(0, 120)
    : "(untitled)"

// ---------------------------------------------------------------------------
// Preview
// ---------------------------------------------------------------------------

export function buildImportPreview(
  raw: { companies: unknown[]; opportunities: unknown[]; contacts: unknown[] },
  existing: ExistingKeys,
  timeZone: string,
): ImportPreview {
  const seenUrls = new Set<string>()
  const seenTitleCompany = new Set<string>()

  const opportunities = raw.opportunities.map((item, index): PreviewRow<OpportunityRow> => {
    const parsed = opportunityInput.safeParse(item)
    if (!parsed.success) {
      return { index, status: "invalid", include: false, reason: null, label: labelOf(item, "title"), data: null, errors: issuesOf(parsed.error) }
    }
    const o = parsed.data
    const errors: string[] = []
    const normalized = o.url ? normalizeJobUrl(o.url) : null
    if (o.url && !normalized) errors.push("url: Use an http(s) link.")
    const company = companyRow(o.company)
    if (errors.length) {
      return { index, status: "invalid", include: false, reason: null, label: o.title, data: null, errors }
    }
    const data: OpportunityRow = {
      title: o.title,
      source_url: normalized?.url ?? null,
      source_url_normalized: normalized?.key ?? null,
      company,
      location: o.location ?? null,
      work_mode: o.work_mode ?? null,
      salary_min: o.salary?.min ?? null,
      salary_max: o.salary?.max ?? null,
      salary_currency: o.salary?.currency ?? null,
      salary_period: o.salary?.period ?? null,
      posted_at: toInstant(o.posted_at, timeZone, false),
      deadline_at: toInstant(o.deadline_at, timeZone, true),
      snapshot_text: o.description ?? null,
    }

    const tcKey = titleCompanyKey(o.title, company?.name)
    let status: RowStatus = "new"
    let reason: string | null = null
    if (data.source_url_normalized && existing.urlKeys.has(data.source_url_normalized)) {
      status = "duplicate"
      reason = "Same link is already saved."
    } else if (data.source_url_normalized && seenUrls.has(data.source_url_normalized)) {
      status = "duplicate"
      reason = "Same link appears earlier in this file."
    } else if (existing.titleCompany.has(tcKey)) {
      status = "possible_duplicate"
      reason = "Same title and company are already saved."
    } else if (seenTitleCompany.has(tcKey)) {
      status = "possible_duplicate"
      reason = "Same title and company appear earlier in this file."
    }
    if (data.source_url_normalized) seenUrls.add(data.source_url_normalized)
    seenTitleCompany.add(tcKey)
    return { index, status, include: status === "new", reason, label: o.title, data, errors: [] }
  })

  const seenEmails = new Set<string>()
  const seenNames = new Set<string>()
  const contacts = raw.contacts.map((item, index): PreviewRow<ContactRow> => {
    const parsed = contactInput.safeParse(item)
    if (!parsed.success) {
      return { index, status: "invalid", include: false, reason: null, label: labelOf(item, "full_name"), data: null, errors: issuesOf(parsed.error) }
    }
    const c = parsed.data
    const linkedin = c.linkedin_url ? normalizeJobUrl(c.linkedin_url)?.url ?? null : null
    if (c.linkedin_url && !linkedin) {
      return { index, status: "invalid", include: false, reason: null, label: c.full_name, data: null, errors: ["linkedin_url: Use an http(s) link."] }
    }
    const company = companyRow(c.company)
    const data: ContactRow = {
      full_name: c.full_name,
      role: c.role ?? null,
      email: c.email ?? null,
      phone: c.phone ?? null,
      linkedin_url: linkedin,
      relationship: c.relationship ?? null,
      notes_md: c.notes_md ?? null,
      company,
    }
    const nameKey = titleCompanyKey(c.full_name, company?.name)
    let status: RowStatus = "new"
    let reason: string | null = null
    if (data.email && (existing.contactEmails.has(data.email) || seenEmails.has(data.email))) {
      status = "duplicate"
      reason = existing.contactEmails.has(data.email) ? "Same email is already saved." : "Same email appears earlier in this file."
    } else if (!data.email && (existing.contactNameCompany.has(nameKey) || seenNames.has(nameKey))) {
      status = "duplicate"
      reason = "Same name and company are already saved."
    }
    if (data.email) seenEmails.add(data.email)
    seenNames.add(nameKey)
    return { index, status, include: status === "new", reason, label: c.full_name, data, errors: [] }
  })

  const seenCompanies = new Set<string>()
  const companies = raw.companies.map((item, index): PreviewRow<CompanyRow> => {
    const parsed = companyInput.safeParse(item)
    if (!parsed.success) {
      return { index, status: "invalid", include: false, reason: null, label: labelOf(item, "name"), data: null, errors: issuesOf(parsed.error) }
    }
    const c = parsed.data
    const website = c.website ? (normalizeJobUrl(c.website)?.url ?? null) : null
    const data: CompanyRow = {
      name: c.name,
      domain: normalizeDomain(c.domain ?? c.website ?? null),
      website,
      location: c.location ?? null,
      size: c.size ?? null,
      industry: c.industry ?? null,
      notes_md: c.notes_md ?? null,
    }
    const nameKey = c.name.toLowerCase()
    const exists =
      (data.domain && existing.companyDomains.has(data.domain)) || existing.companyNames.has(nameKey)
    const repeated = (data.domain && seenCompanies.has(data.domain)) || seenCompanies.has(nameKey)
    if (data.domain) seenCompanies.add(data.domain)
    seenCompanies.add(nameKey)
    const status: RowStatus = exists || repeated ? "duplicate" : "new"
    const reason = exists ? "Company already exists." : repeated ? "Company appears earlier in this file." : null
    return { index, status, include: status === "new", reason, label: c.name, data, errors: [] }
  })

  return { companies, opportunities, contacts }
}

export type PreviewCounts = Record<RowStatus, number> & { total: number }

export function countPreview(preview: ImportPreview): PreviewCounts {
  const counts: PreviewCounts = { new: 0, duplicate: 0, possible_duplicate: 0, invalid: 0, total: 0 }
  for (const rows of [preview.companies, preview.opportunities, preview.contacts]) {
    for (const r of rows) {
      counts[r.status] += 1
      counts.total += 1
    }
  }
  return counts
}

/**
 * Payload stored in imports.payload and read by commit_import(). Invalid rows
 * are dropped; `include` follows the user's choices. Duplicates by link are
 * never included (the DB would skip them anyway).
 */
export function toCommitPayload(preview: ImportPreview, includePossible: ReadonlySet<string>) {
  const rows = <T,>(list: PreviewRow<T>[], kind: string) =>
    list
      .filter((r) => r.data)
      .map((r) => ({
        ...r.data!,
        include:
          r.status === "new" || (r.status === "possible_duplicate" && includePossible.has(`${kind}:${r.index}`)),
      }))
  return {
    companies: rows(preview.companies, "company"),
    opportunities: rows(preview.opportunities, "opportunity"),
    contacts: rows(preview.contacts, "contact"),
  }
}
