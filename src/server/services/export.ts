import "server-only"
import { createClient } from "@/lib/supabase/server"
import type { ExportData } from "@/features/export/format"
import { check } from "./db"

const LIMIT = 10_000

/** Reads every record the user owns (RLS-scoped) for JSON/CSV export. */
export async function getExportData(): Promise<ExportData> {
  const db = await createClient()
  const [companies, opportunities, snapshots, contacts, stages, applications, tasks] = await Promise.all([
    db
      .from("companies")
      .select("id, name, domain, website, location, size, industry, notes_md, created_at")
      .order("created_at")
      .limit(LIMIT),
    db
      .from("opportunities")
      .select(
        "id, title, source, status, source_url, company_id, location, work_mode, salary_min, salary_max, salary_currency, salary_period, posted_at, deadline_at, created_at",
      )
      .order("created_at")
      .limit(LIMIT),
    db.from("job_snapshots").select("opportunity_id, content_text, captured_at").order("captured_at").limit(LIMIT),
    db
      .from("contacts")
      .select("id, full_name, company_id, role, email, phone, linkedin_url, relationship, notes_md, last_contacted_at, created_at")
      .order("created_at")
      .limit(LIMIT),
    db.from("pipeline_stages").select("id, name, position, kind").order("position"),
    db
      .from("applications")
      .select("id, opportunity_id, stage_id, applied_at, applied_confirmed_by, priority, notes_md, archived_at, created_at")
      .order("created_at")
      .limit(LIMIT),
    db
      .from("tasks")
      .select("id, application_id, kind, title, due_at, all_day, completed_at")
      .order("created_at")
      .limit(LIMIT),
  ])

  // Ordered by captured_at, so the last write per opportunity is the latest snapshot.
  const latest = new Map<string, string>()
  for (const s of check("job_snapshots.select", snapshots) ?? []) latest.set(s.opportunity_id, s.content_text)

  return {
    companies: check("companies.select", companies) ?? [],
    opportunities: (check("opportunities.select", opportunities) ?? []).map((o) => ({
      ...o,
      salary_min: o.salary_min == null ? null : Number(o.salary_min),
      salary_max: o.salary_max == null ? null : Number(o.salary_max),
      snapshot_text: latest.get(o.id) ?? null,
    })),
    contacts: check("contacts.select", contacts) ?? [],
    stages: check("pipeline_stages.select", stages) ?? [],
    applications: check("applications.select", applications) ?? [],
    tasks: check("tasks.select", tasks) ?? [],
  }
}
