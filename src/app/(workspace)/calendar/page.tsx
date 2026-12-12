import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { CalendarBoard, type CalendarView } from "@/features/calendar/board"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { monthGrid, shift, startOfWeek } from "@/lib/calendar"
import { dateKeyToInstant, zonedDateKey } from "@/lib/dates"
import { requireUser } from "@/server/auth"
import { listCalendarItems } from "@/server/services/calendar"
import { getProfile } from "@/server/services/profile"

export const metadata: Metadata = { title: "Calendar · Carrel" }

type Search = Promise<{ view?: string; date?: string }>

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <PageContainer>
      <PageHeader
        title="Calendar"
        description="Interviews, tasks and deadlines. Subscribed calendars are read-only and refresh on their own schedule."
        actions={
          <Link href="/settings#calendar-feed" className="text-sm text-[var(--link)] underline underline-offset-4">
            Calendar feed
          </Link>
        }
      />
      <Suspense fallback={<div aria-busy="true" aria-label="Loading calendar" className="h-96 animate-pulse rounded-[var(--r-card)] bg-[var(--opacity-4)] motion-reduce:animate-none" />}>
        <CalendarContent searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  )
}

async function CalendarContent({ searchParams }: { searchParams: Search }) {
  const params = await searchParams
  const view: CalendarView = params.view === "week" || params.view === "month" ? params.view : "agenda"
  const user = await requireUser()
  const profile = await getProfile(user.id)
  const timeZone = profile?.timezone ?? "UTC"
  const weekStart = profile?.week_start ?? 1
  const anchor = params.date && dateKeyToInstant(params.date, timeZone) ? params.date : zonedDateKey(new Date(), timeZone)
  const span = rangeFor(view, anchor, weekStart)
  const start = dateKeyToInstant(span.start, timeZone)
  const end = dateKeyToInstant(span.end, timeZone)
  if (!start || !end) return null
  const items = await listCalendarItems(start, end, timeZone)
  return <CalendarBoard view={view} anchor={anchor} timeZone={timeZone} weekStart={weekStart} items={items} />
}

function rangeFor(view: CalendarView, anchor: string, weekStart: number) {
  if (view === "week") {
    const start = startOfWeek(anchor, weekStart)
    return { start, end: shift(start, 7) }
  }
  if (view === "month") {
    const grid = monthGrid(anchor, weekStart)
    return { start: grid[0]!, end: shift(grid[grid.length - 1]!, 1) }
  }
  return { start: shift(anchor, -14), end: shift(anchor, 22) }
}
