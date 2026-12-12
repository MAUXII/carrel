import type { Metadata } from "next"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { PageHeader } from "@/features/shell/page-header"
import { cards, DEMO_NAME, DEMO_TIME_ZONE, DEMO_TODAY, events, inbox, stages, tasks } from "@/features/demo/data"

export const metadata: Metadata = { title: "Demo · Today · Carrel" }

export default function DemoToday() {
  const interviews = events.filter((e) => e.kind === "Interview")
  return (
    <>
      <PageHeader
        title={`Good morning, ${DEMO_NAME}`}
        description={
          <>
            {DEMO_TODAY} · <span className="text-[var(--text-muted)]">{DEMO_TIME_ZONE}</span>
          </>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="todo" className="flex flex-col gap-3 lg:row-span-2">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="todo" className="text-lg font-semibold">To do today</h2>
            <span className="text-sm text-[var(--text-muted)]">2 due today · 1 overdue</span>
          </div>
          <Card>
            <ul className="flex flex-col divide-y divide-[var(--border-card)]">
              {tasks.map((t) => (
                <li key={t.id} className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0">
                  <span className="text-md">{t.title}</span>
                  <span className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-muted)]">
                    {t.context}
                    {t.overdue ? <Badge tone="error">Overdue</Badge> : null}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <section aria-labelledby="progress" className="flex flex-col gap-3">
          <h2 id="progress" className="text-lg font-semibold">Applications</h2>
          <Card>
            <ul className="flex flex-col gap-2">
              {stages.map((s) => (
                <li key={s.id} className="flex items-center justify-between text-md">
                  <span>{s.name}</span>
                  <span className="tabular-nums text-[var(--text-secondary-alpha)]">{cards.filter((c) => c.stage === s.id).length}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <section aria-labelledby="interviews" className="flex flex-col gap-3">
          <h2 id="interviews" className="text-lg font-semibold">Coming up</h2>
          <Card>
            <ul className="flex flex-col gap-3">
              {interviews.map((e) => (
                <li key={e.id} className="flex flex-col gap-0.5">
                  <span className="text-md font-medium">{e.title}</span>
                  <span className="text-sm text-[var(--text-muted)]">
                    {e.day} · {e.time} · {e.detail}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </div>

      <p className="pt-6 text-md text-[var(--text-secondary-alpha)]">
        {inbox.length} jobs wait for review in the{" "}
        <Link href="/demo/inbox" className="text-[var(--link)] underline underline-offset-4">
          Inbox
        </Link>
        .
      </p>
    </>
  )
}
