import "server-only"
import { createClient } from "@/lib/supabase/server"
import { getLiveFeed } from "./calendar"
import { check } from "./db"

export type OnboardingStep = { id: "timezone" | "job" | "pipeline" | "calendar"; done: boolean }

/** First-run checklist, derived from the user's own rows (RLS) so it never needs its own table. */
export async function getOnboardingSteps(timeZone: string): Promise<OnboardingStep[]> {
  const db = await createClient()
  const count = async (table: "opportunities" | "applications") => {
    const { count: n, error } = await db.from(table).select("id", { count: "exact", head: true })
    check(`${table}.count`, { data: null, error })
    return n ?? 0
  }
  const [jobs, applications, feed] = await Promise.all([count("opportunities"), count("applications"), getLiveFeed()])
  return [
    // Every account starts on UTC (signup trigger); choosing a zone is the first step.
    { id: "timezone", done: timeZone !== "UTC" },
    { id: "job", done: jobs > 0 },
    { id: "pipeline", done: applications > 0 },
    { id: "calendar", done: feed !== null },
  ]
}
