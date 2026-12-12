import "server-only"
import { createClient } from "@/lib/supabase/server"
import { missingRelation } from "./db"

export type TodayTask = {
  id: string
  title: string
  kind: string
  due_at: string
  all_day: boolean
  overdue: boolean
  context: string | null
}
export type StageCount = { id: string; name: string; kind: string; count: number }
export type UpcomingInterview = {
  id: string
  applicationId: string
  title: string
  company: string | null
  role: string | null
  startsAt: string
  timezone: string
  prep: { id: string; title: string }[]
}
export type AttentionItem = {
  id: string
  title: string
  company: string | null
  deadline_at: string | null
  reason: "review" | "deadline"
}

export type TodayData = {
  tasks: TodayTask[]
  stages: StageCount[]
  activeApplications: number
  upcoming: UpcomingInterview[]
  attention: AttentionItem[]
}

/**
 * Data for the four Today questions, read as the signed-in user (RLS applies).
 * Day boundaries come from the today_* views, which use profiles.timezone.
 */
export async function getTodayData(): Promise<TodayData> {
  const supabase = await createClient()

  const [tasksRes, stagesRes, oppsRes, interviewsRes] = await Promise.all([
    supabase
      .from("today_tasks")
      .select("id, title, kind, due_at, all_day, bucket, opportunity_title, company_name")
      .order("due_at", { ascending: true })
      .limit(50),
    supabase.from("today_stage_counts").select("stage_id, name, kind, position, application_count").order("position"),
    supabase
      .from("today_opportunities")
      .select("id, title, company_name, deadline_at, needs_review, deadline_soon, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("today_interviews")
      .select("id, application_id, title, starts_at, timezone, role_title, company_name")
      .order("starts_at")
      .limit(20),
  ])
  for (const [name, res] of Object.entries({ tasksRes, stagesRes, oppsRes })) {
    if (res.error) throw new Error(`today.${name} failed: ${res.error.code ?? res.error.message}`)
  }
  if (interviewsRes.error && !missingRelation(interviewsRes.error)) {
    throw new Error(`today.interviews failed: ${interviewsRes.error.code ?? interviewsRes.error.message}`)
  }

  const stagesRaw = stagesRes.data ?? []
  const stages: StageCount[] = stagesRaw.map((s) => ({ id: s.stage_id, name: s.name, kind: s.kind, count: s.application_count ?? 0 }))
  const interviewRows = interviewsRes.data ?? []
  const applicationIds = [...new Set(interviewRows.map((row) => row.application_id as string))]
  let prep: { id: string; title: string; application_id: string }[] = []
  if (applicationIds.length) {
    const { data, error } = await supabase
      .from("tasks")
      .select("id, title, application_id")
      .in("application_id", applicationIds)
      .eq("kind", "prep")
      .is("completed_at", null)
      .limit(100)
    if (error) throw new Error(`today.prep failed: ${error.code ?? error.message}`)
    prep = data ?? []
  }
  const upcoming: UpcomingInterview[] = interviewRows.map((row) => ({
    id: row.id,
    applicationId: row.application_id,
    title: row.title,
    company: row.company_name,
    role: row.role_title,
    startsAt: row.starts_at,
    timezone: row.timezone,
    prep: prep.filter((task) => task.application_id === row.application_id).map((task) => ({ id: task.id, title: task.title })),
  }))

  const opps = oppsRes.data ?? []
  const attention: AttentionItem[] = [
    ...opps.filter((o) => o.needs_review).map((o) => ({ ...base(o), reason: "review" as const })),
    ...opps
      .filter((o) => !o.needs_review && o.deadline_soon)
      .sort((a, b) => String(a.deadline_at).localeCompare(String(b.deadline_at)))
      .map((o) => ({ ...base(o), reason: "deadline" as const })),
  ]

  return {
    tasks: (tasksRes.data ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      kind: t.kind,
      due_at: t.due_at,
      all_day: t.all_day,
      overdue: t.bucket === "overdue",
      context: [t.opportunity_title, t.company_name].filter(Boolean).join(" · ") || null,
    })),
    stages,
    activeApplications: stages.filter((s) => !s.kind.startsWith("closed")).reduce((n, s) => n + s.count, 0),
    upcoming,
    attention,
  }
}

function base(o: { id: string; title: string; company_name: string | null; deadline_at: string | null }) {
  return { id: o.id, title: o.title, company: o.company_name, deadline_at: o.deadline_at }
}
