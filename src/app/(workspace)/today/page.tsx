import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { cookies } from "next/headers"
import { ArrowRight, BadgeCheck, CalendarClock, CircleCheck, Inbox } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Mascot } from "@/components/mascot/mascot"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { AddTaskForm } from "@/features/today/add-task-form"
import { TaskList } from "@/features/today/task-list"
import { zonedDateKey, zonedParts } from "@/lib/dates"
import { requireUser } from "@/server/auth"
import { getProfile } from "@/server/services/profile"
import { getTodayData } from "@/server/services/today"
import { countPendingClaims } from "@/server/services/claims"
import { getOnboardingSteps } from "@/server/services/onboarding"
import { GetStarted } from "@/features/onboarding/get-started"
import { ONBOARDING_COOKIE } from "@/features/onboarding/constants"

export const metadata: Metadata = { title: "Today · Carrel" }

function greeting(hour: number) {
  if (hour < 5) return "Good evening"
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

export default function TodayPage() {
  return (
    <PageContainer>
      <Suspense fallback={<TodaySkeleton />}>
        <TodayContent />
      </Suspense>
    </PageContainer>
  )
}

function TodaySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading Today" className="flex flex-col gap-6">
      <div className="h-9 w-64 animate-pulse rounded-[var(--r)] bg-[var(--opacity-8)] motion-reduce:animate-none" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="h-64 animate-pulse rounded-[var(--r-card)] bg-[var(--opacity-4)] motion-reduce:animate-none" />
        <div className="h-64 animate-pulse rounded-[var(--r-card)] bg-[var(--opacity-4)] motion-reduce:animate-none" />
      </div>
    </div>
  )
}

async function TodayContent() {
  const user = await requireUser()
  const profile = await getProfile(user.id)
  const timeZone = profile?.timezone ?? "UTC"
  const now = new Date()
  const [data, steps, jar, claims] = await Promise.all([getTodayData(), getOnboardingSteps(timeZone), cookies(), countPendingClaims()])
  const showGetStarted = jar.get(ONBOARDING_COOKIE)?.value !== "hidden" && steps.some((s) => !s.done)

  const name = profile?.display_name?.split(" ")[0]
  const dateLabel = new Intl.DateTimeFormat("en", { timeZone, weekday: "long", month: "long", day: "numeric" }).format(now)
  const dueToday = data.tasks.filter((t) => !t.overdue).length
  const overdue = data.tasks.length - dueToday
  const isEmpty = data.tasks.length === 0 && data.stages.every((s) => s.count === 0) && data.attention.length === 0 && data.upcoming.length === 0 && claims === 0

  return (
    <>
      <PageHeader
        title={`${greeting(zonedParts(now, timeZone).hour)}${name ? `, ${name}` : ""}`}
        description={
          <>
            {dateLabel} · <span className="text-[var(--text-muted)]">{timeZone.replaceAll("_", " ")}</span>
          </>
        }
      />

      {showGetStarted ? <GetStarted steps={steps} /> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="todo-heading" className="flex flex-col gap-3 lg:row-span-2">
          <SectionHeading id="todo-heading" title="To do today">
            {data.tasks.length ? (
              <span className="text-sm text-[var(--text-muted)]">
                {dueToday} due today{overdue ? ` · ${overdue} overdue` : ""}
              </span>
            ) : null}
          </SectionHeading>
          <Card className="flex flex-col gap-3">
            <AddTaskForm todayKey={zonedDateKey(now, timeZone)} />
            {data.tasks.length ? (
              <TaskList tasks={data.tasks} timeZone={timeZone} />
            ) : (
              <EmptyState
                mood={isEmpty ? "empty" : "idle"}
                title="Nothing due today"
                body="Add a task above, or enjoy the free time."
              />
            )}
          </Card>
        </section>

        <section aria-labelledby="pipeline-heading" className="flex flex-col gap-3">
          <SectionHeading id="pipeline-heading" title="Applications">
            <Link href="/pipeline" className="inline-flex items-center gap-1 text-sm text-[var(--link)] underline-offset-4 hover:underline">
              Pipeline <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </SectionHeading>
          <Card>
            {data.stages.some((s) => s.count > 0) ? (
              <dl className="flex flex-col">
                {data.stages.map((s) => (
                  <div key={s.id} className="flex h-9 items-center justify-between border-b border-[var(--divider)] last:border-b-0">
                    <dt className="text-md text-[var(--text-secondary-alpha)]">{s.name}</dt>
                    <dd className="text-md font-semibold tabular-nums">{s.count}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <EmptyState title="No applications yet" body="Applications appear here once you start tracking them in the Pipeline." />
            )}
          </Card>
        </section>

        <section aria-labelledby="interviews-heading" className="flex flex-col gap-3">
          <SectionHeading id="interviews-heading" title="Interviews">
            <Link href="/calendar" className="inline-flex items-center gap-1 text-sm text-[var(--link)] underline-offset-4 hover:underline">
              Calendar <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </SectionHeading>
          <Card>
            {data.upcoming.length ? (
              <ul className="flex flex-col">
                {data.upcoming.map((interview) => (
                  <li key={interview.id} className="flex flex-col gap-1 border-b border-[var(--divider)] py-2 last:border-b-0">
                    <div className="flex min-h-11 items-center gap-3">
                      <CalendarClock className="size-4 shrink-0 text-[var(--text-tertiary-alpha)]" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <Link href={`/pipeline/${interview.applicationId}`} className="block truncate text-md underline-offset-4 hover:underline">
                          {interview.title}
                        </Link>
                        <span className="block truncate text-sm text-[var(--text-muted)]">
                          {new Intl.DateTimeFormat("en", {
                            timeZone: interview.timezone,
                            weekday: "short",
                            hour: "numeric",
                            minute: "2-digit",
                          }).format(new Date(interview.startsAt))}
                          {interview.company ? ` · ${interview.company}` : ""}
                        </span>
                      </span>
                    </div>
                    {interview.prep.length ? (
                      <ul className="ml-7 text-sm text-[var(--text-secondary-alpha)]">
                        {interview.prep.map((item) => (
                          <li key={item.id}>{item.title}</li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No interviews today or tomorrow" body="Schedule one from an application. It shows up here the day before." />
            )}
          </Card>
        </section>

        <section aria-labelledby="attention-heading" className="flex flex-col gap-3 lg:col-span-2">
          <SectionHeading id="attention-heading" title="Needs your attention">
            <Link href="/inbox" className="inline-flex items-center gap-1 text-sm text-[var(--link)] underline-offset-4 hover:underline">
              Inbox <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </SectionHeading>
          <Card>
            {claims ? (
              <Link
                href="/inbox#claims-heading"
                className="flex min-h-11 items-center gap-3 border-b border-[var(--divider)] py-2 text-md underline-offset-4 hover:underline last:border-b-0"
              >
                <BadgeCheck className="size-4 shrink-0 text-[var(--text-tertiary-alpha)]" aria-hidden="true" />
                <span className="flex-1">
                  {claims} applied {claims === 1 ? "claim" : "claims"} to confirm
                </span>
                <ArrowRight className="size-3.5 text-[var(--text-tertiary-alpha)]" aria-hidden="true" />
              </Link>
            ) : null}
            {data.attention.length ? (
              <ul className="flex flex-col">
                {data.attention.map((o) => (
                  <li key={`${o.reason}-${o.id}`} className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--divider)] py-2 last:border-b-0">
                    {o.reason === "review" ? (
                      <Inbox className="size-4 shrink-0 text-[var(--text-tertiary-alpha)]" aria-hidden="true" />
                    ) : (
                      <CalendarClock className="size-4 shrink-0 text-[var(--text-tertiary-alpha)]" aria-hidden="true" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-md">{o.title}</span>
                      {o.company ? <span className="block truncate text-sm text-[var(--text-muted)]">{o.company}</span> : null}
                    </span>
                    {o.reason === "review" ? (
                      <Badge tone="info">To review</Badge>
                    ) : (
                      <Badge tone="warning">
                        Deadline{" "}
                        {new Intl.DateTimeFormat("en", { timeZone, month: "short", day: "numeric" }).format(new Date(o.deadline_at!))}
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            ) : claims ? null : (
              <EmptyState icon title="All caught up" body="No opportunities waiting for review and no deadlines this week." />
            )}
          </Card>
        </section>
      </div>
    </>
  )
}

function SectionHeading({ id, title, children }: { id: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 id={id} className="text-lg font-semibold">{title}</h2>
      {children}
    </div>
  )
}

function EmptyState({
  title,
  body,
  mood,
  icon,
}: {
  title: string
  body: string
  mood?: "empty" | "idle"
  icon?: boolean
}) {
  return (
    <div className="flex items-center gap-4 py-3">
      {mood ? <Mascot size={40} mood={mood} /> : icon ? <CircleCheck className="size-5 shrink-0 text-[var(--text-tertiary-alpha)]" aria-hidden="true" /> : null}
      <div className="flex flex-col gap-0.5">
        <p className="text-md font-medium">{title}</p>
        <p className="text-sm text-[var(--text-muted)]">{body}</p>
      </div>
    </div>
  )
}
