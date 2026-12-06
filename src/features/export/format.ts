import { SCHEMA_VERSION } from "@/features/import/format"
import { toCsv } from "@/lib/csv"

/**
 * Export format. The companies, opportunities and contacts sections use the
 * import shape, so an export re-imports cleanly. Applications, stages and
 * tasks are export-only in schema_version 1: the importer ignores them.
 */

export type ExportCompany = {
  id: string
  name: string
  domain: string | null
  website: string | null
  location: string | null
  size: string | null
  industry: string | null
  notes_md: string | null
  created_at: string
}

export type ExportOpportunity = {
  id: string
  title: string
  source: string
  status: string
  source_url: string | null
  company_id: string | null
  location: string | null
  work_mode: string | null
  salary_min: number | null
  salary_max: number | null
  salary_currency: string | null
  salary_period: string | null
  posted_at: string | null
  deadline_at: string | null
  created_at: string
  /** Latest snapshot text, if any. */
  snapshot_text: string | null
}

export type ExportContact = {
  id: string
  full_name: string
  company_id: string | null
  role: string | null
  email: string | null
  phone: string | null
  linkedin_url: string | null
  relationship: string | null
  notes_md: string | null
  last_contacted_at: string | null
  created_at: string
}

export type ExportStage = { id: string; name: string; position: number; kind: string }

export type ExportApplication = {
  id: string
  opportunity_id: string
  stage_id: string
  applied_at: string | null
  applied_confirmed_by: string | null
  priority: number
  notes_md: string | null
  archived_at: string | null
  created_at: string
}

export type ExportTask = {
  id: string
  application_id: string | null
  kind: string
  title: string
  due_at: string | null
  all_day: boolean
  completed_at: string | null
}

export type ExportData = {
  companies: ExportCompany[]
  opportunities: ExportOpportunity[]
  contacts: ExportContact[]
  stages: ExportStage[]
  applications: ExportApplication[]
  tasks: ExportTask[]
}

function companyRef(byId: Map<string, ExportCompany>, id: string | null) {
  const c = id ? byId.get(id) : undefined
  return c ? { name: c.name, domain: c.domain, website: c.website } : null
}

export function buildJsonExport(data: ExportData, exportedAt: Date) {
  const byId = new Map(data.companies.map((c) => [c.id, c]))
  return {
    format: "carrel" as const,
    schema_version: SCHEMA_VERSION,
    exported_at: exportedAt.toISOString(),
    companies: data.companies.map((c) => ({
      id: c.id,
      name: c.name,
      domain: c.domain,
      website: c.website,
      location: c.location,
      size: c.size,
      industry: c.industry,
      notes_md: c.notes_md,
    })),
    opportunities: data.opportunities.map((o) => ({
      id: o.id,
      title: o.title,
      url: o.source_url,
      company: companyRef(byId, o.company_id),
      location: o.location,
      work_mode: o.work_mode,
      salary:
        o.salary_min == null && o.salary_max == null && !o.salary_currency && !o.salary_period
          ? null
          : { min: o.salary_min, max: o.salary_max, currency: o.salary_currency, period: o.salary_period },
      posted_at: o.posted_at,
      deadline_at: o.deadline_at,
      description: o.snapshot_text,
      source: o.source,
      status: o.status,
      created_at: o.created_at,
    })),
    contacts: data.contacts.map((c) => ({
      id: c.id,
      full_name: c.full_name,
      company: companyRef(byId, c.company_id),
      role: c.role,
      email: c.email,
      phone: c.phone,
      linkedin_url: c.linkedin_url,
      relationship: c.relationship,
      notes_md: c.notes_md,
      last_contacted_at: c.last_contacted_at,
    })),
    stages: data.stages,
    applications: data.applications,
    tasks: data.tasks,
  }
}

export const CSV_ENTITIES = ["opportunities", "applications", "companies", "contacts", "tasks"] as const
export type CsvEntity = (typeof CSV_ENTITIES)[number]

export function buildCsvExport(entity: CsvEntity, data: ExportData): string {
  const companies = new Map(data.companies.map((c) => [c.id, c.name]))
  const opps = new Map(data.opportunities.map((o) => [o.id, o]))
  const stages = new Map(data.stages.map((s) => [s.id, s.name]))
  const apps = new Map(data.applications.map((a) => [a.id, a]))
  const appTitle = (id: string | null) => {
    const a = id ? apps.get(id) : undefined
    return a ? (opps.get(a.opportunity_id)?.title ?? null) : null
  }
  switch (entity) {
    case "opportunities":
      return toCsv(data.opportunities, [
        { header: "Title", value: (o) => o.title },
        { header: "Company", value: (o) => (o.company_id ? companies.get(o.company_id) : null) },
        { header: "Status", value: (o) => o.status },
        { header: "Source", value: (o) => o.source },
        { header: "Link", value: (o) => o.source_url },
        { header: "Location", value: (o) => o.location },
        { header: "Work mode", value: (o) => o.work_mode },
        { header: "Salary min", value: (o) => o.salary_min },
        { header: "Salary max", value: (o) => o.salary_max },
        { header: "Currency", value: (o) => o.salary_currency },
        { header: "Period", value: (o) => o.salary_period },
        { header: "Posted", value: (o) => o.posted_at },
        { header: "Deadline", value: (o) => o.deadline_at },
        { header: "Added", value: (o) => o.created_at },
      ])
    case "applications":
      return toCsv(data.applications, [
        { header: "Title", value: (a) => opps.get(a.opportunity_id)?.title },
        {
          header: "Company",
          value: (a) => {
            const cid = opps.get(a.opportunity_id)?.company_id
            return cid ? companies.get(cid) : null
          },
        },
        { header: "Stage", value: (a) => stages.get(a.stage_id) },
        { header: "Applied at", value: (a) => a.applied_at },
        { header: "Priority", value: (a) => a.priority },
        { header: "Archived at", value: (a) => a.archived_at },
        { header: "Created", value: (a) => a.created_at },
      ])
    case "companies":
      return toCsv(data.companies, [
        { header: "Name", value: (c) => c.name },
        { header: "Domain", value: (c) => c.domain },
        { header: "Website", value: (c) => c.website },
        { header: "Location", value: (c) => c.location },
        { header: "Size", value: (c) => c.size },
        { header: "Industry", value: (c) => c.industry },
      ])
    case "contacts":
      return toCsv(data.contacts, [
        { header: "Name", value: (c) => c.full_name },
        { header: "Company", value: (c) => (c.company_id ? companies.get(c.company_id) : null) },
        { header: "Role", value: (c) => c.role },
        { header: "Email", value: (c) => c.email },
        { header: "Phone", value: (c) => c.phone },
        { header: "LinkedIn", value: (c) => c.linkedin_url },
        { header: "Relationship", value: (c) => c.relationship },
        { header: "Last contacted", value: (c) => c.last_contacted_at },
      ])
    case "tasks":
      return toCsv(data.tasks, [
        { header: "Title", value: (t) => t.title },
        { header: "Kind", value: (t) => t.kind },
        { header: "Application", value: (t) => appTitle(t.application_id) },
        { header: "Due", value: (t) => t.due_at },
        { header: "All day", value: (t) => t.all_day },
        { header: "Completed", value: (t) => t.completed_at },
      ])
  }
}
