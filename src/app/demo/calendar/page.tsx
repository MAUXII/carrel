import type { Metadata } from "next"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { PageHeader } from "@/features/shell/page-header"
import { events } from "@/features/demo/data"

export const metadata: Metadata = { title: "Demo · Calendar · Carrel" }

const tone = { Interview: "info", Task: "neutral", Deadline: "warning" } as const

export default function DemoCalendar() {
  const days = [...new Set(events.map((e) => e.day))]
  return (
    <>
      <PageHeader
        title="Calendar"
        description="Interviews, tasks and deadlines in one agenda. In your workspace, a private feed adds them to Google, Apple or Outlook Calendar."
      />
      <div className="flex flex-col gap-5">
        {days.map((day) => (
          <section key={day} aria-labelledby={`day-${day}`} className="flex flex-col gap-2">
            <h2 id={`day-${day}`} className="text-md font-semibold">
              {day}
            </h2>
            <Card>
              <ul className="flex flex-col divide-y divide-[var(--border-card)]">
                {events
                  .filter((e) => e.day === day)
                  .map((e) => (
                    <li key={e.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                      <span className="w-16 shrink-0 text-sm text-[var(--text-secondary-alpha)] tabular-nums">{e.time}</span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-md font-medium">{e.title}</span>
                        <span className="text-sm text-[var(--text-muted)]">{e.detail}</span>
                      </span>
                      <Badge tone={tone[e.kind]}>{e.kind}</Badge>
                    </li>
                  ))}
              </ul>
            </Card>
          </section>
        ))}
      </div>
    </>
  )
}
