import type { Metadata } from "next"
import { CalendarCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/features/shell/page-header"
import { BoardScroller } from "@/features/pipeline/board-scroller"
import { cards, stages } from "@/features/demo/data"

export const metadata: Metadata = { title: "Demo · Pipeline · Carrel" }

export default function DemoPipeline() {
  return (
    <>
      <PageHeader
        title="Pipeline"
        description="In your own workspace, cards move by drag and drop, by keyboard or with a Move to menu. Moving to Applied always asks for the date."
      />
      <BoardScroller label="Pipeline board">
      <ul aria-label="Stages" className="flex w-max items-start gap-3">
        {stages.map((stage) => {
          const list = cards.filter((c) => c.stage === stage.id)
          return (
            <li key={stage.id} aria-labelledby={`stage-${stage.id}`} className="flex w-[17rem] shrink-0 flex-col gap-2 max-md:w-[min(17rem,calc(100vw-4rem))] max-md:snap-start">
              <div className="flex h-8 items-center justify-between px-1">
                <h2 id={`stage-${stage.id}`} className="text-md font-semibold">
                  {stage.name}
                </h2>
                <span className="text-sm text-[var(--text-muted)] tabular-nums">{list.length}</span>
              </div>
              <ul className="squircle flex min-h-24 flex-col gap-2 overflow-y-auto overscroll-y-contain rounded-[var(--r-card)] bg-[var(--opacity-4)] p-2 md:max-h-[max(16rem,calc(100dvh-var(--board-top,16rem)-5rem))]">
                {list.map((c) => (
                  <li key={c.id} data-card className="squircle flex flex-col gap-1 rounded-[var(--r)] border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-2.5 shadow-xs">
                    <span className="text-md leading-snug font-medium">{c.title}</span>
                    <span className="text-sm text-[var(--text-muted)]">{c.company}</span>
                    {c.priority || c.appliedOn ? (
                      <span className="flex flex-wrap gap-1 pt-0.5">
                        {c.priority ? <Badge tone={c.priority === "High" ? "error" : "warning"}>{c.priority}</Badge> : null}
                        {c.appliedOn ? (
                          <Badge tone="success">
                            <CalendarCheck aria-hidden="true" />
                            Applied {c.appliedOn}
                          </Badge>
                        ) : null}
                      </span>
                    ) : null}
                  </li>
                ))}
                {list.length === 0 ? <li className="px-2 py-6 text-center text-sm text-[var(--text-muted)]">No applications</li> : null}
              </ul>
            </li>
          )
        })}
      </ul>
      </BoardScroller>
    </>
  )
}
