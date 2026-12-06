import "server-only"
import { createClient } from "@/lib/supabase/server"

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
export type InterviewingItem = { id: string; title: string; company: string | null }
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
  interviewing: InterviewingItem[]
  attention: AttentionItem[]
}

type Embedded<T> = T | T[] | null
const one = <T,>(v: Embedded<T>) => (Array.isArray(v) ? (v[0] ?? null) : v)

/**
 * Data for the four Today questions, read as the signed-in user (RLS applies).
 * Day boundaries come from the today_* views, which use profiles.timezone.
 */
export async function getTodayData(): Promise<TodayData> {
  const supabase = await createClient()

  const [tasksRes, stagesRes, oppsRes] = await Promise.all([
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
  ])
  for (const [name, res] of Object.entries({ tasksRes, stagesRes, oppsRes })) {
    if (res.error) throw new Error(`today.${name} failed: ${res.error.code ?? res.error.message}`)
  }

  const stagesRaw = stagesRes.data ?? []
  const stages: StageCount[] = stagesRaw.map((s) => ({ id: s.stage_id, name: s.name, kind: s.kind, count: s.application_count ?? 0 }))
  const interviewingStageIds = stagesRaw.filter((s) => s.kind === "interviewing").map((s) => s.stage_id as string)

  let interviewing: InterviewingItem[] = []
  if (interviewingStageIds.length) {
    const { data, error } = await supabase
      .from("applications")
      .select("id, opportunity:opportunities(title, company:companies(name))")
      .in("stage_id", interviewingStageIds)
      .is("archived_at", null)
      .order("updated_at", { ascending: false })
      .limit(10)
    if (error) throw new Error(`today.interviewing failed: ${error.code ?? error.message}`)
    type Opp = { title: string; company: Embedded<{ name: string }> }
    interviewing = (data ?? []).map((a) => {
      const o = one(a.opportunity as Embedded<Opp>)
      return { id: a.id, title: o?.title ?? "Untitled role", company: one(o?.company ?? null)?.name ?? null }
    })
  }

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
    interviewing,
    attention,
  }
}

function base(o: { id: string; title: string; company_name: string | null; deadline_at: string | null }) {
  return { id: o.id, title: o.title, company: o.company_name, deadline_at: o.deadline_at }
}
