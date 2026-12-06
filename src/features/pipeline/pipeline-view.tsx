"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { SegmentedControl } from "@/components/ui/segmented-control"
import type { BoardCard, Stage } from "@/server/services/pipeline"
import { Board } from "./board"
import { PRIORITY } from "./labels"
import { StageSettings } from "./stage-settings"

type View = "board" | "list"
type PriorityFilter = "all" | "2" | "3"

export function PipelineView({ stages, cards, todayKey, timeZone }: { stages: Stage[]; cards: BoardCard[]; todayKey: string; timeZone: string }) {
  const router = useRouter()
  const params = useSearchParams()
  const view: View = params.get("view") === "list" ? "list" : "board"
  const [query, setQuery] = React.useState("")
  const [priority, setPriority] = React.useState<PriorityFilter>("all")

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    const min = priority === "all" ? 0 : Number(priority)
    return cards.filter(
      (c) =>
        c.priority >= min &&
        (!q || c.opportunity.title.toLowerCase().includes(q) || (c.opportunity.company?.name.toLowerCase().includes(q) ?? false)),
    )
  }, [cards, query, priority])

  const setView = (v: View) => {
    const next = new URLSearchParams(params)
    if (v === "list") next.set("view", "list")
    else next.delete("view")
    router.replace(`/pipeline${next.size ? `?${next}` : ""}`, { scroll: false })
  }

  const filtering = query.trim() !== "" || priority !== "all"

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          label="View"
          size="sm"
          options={[
            { value: "board", label: "Board" },
            { value: "list", label: "List" },
          ]}
          value={view}
          onValueChange={setView}
        />
        <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <label htmlFor="pipeline-filter" className="sr-only">
            Filter by title or company
          </label>
          <Input
            id="pipeline-filter"
            size="sm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title or company"
            className="pl-9"
          />
        </div>
        <SegmentedControl
          label="Priority"
          size="sm"
          options={[
            { value: "all", label: "Any priority" },
            { value: "2", label: "Medium+" },
            { value: "3", label: "High" },
          ]}
          value={priority}
          onValueChange={setPriority}
        />
        <div className="ml-auto">
          <StageSettings stages={stages} />
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {filtering ? `${filtered.length} of ${cards.length} applications shown.` : ""}
      </p>
      {view === "board" ? (
        <Board stages={stages} cards={filtered} todayKey={todayKey} />
      ) : (
        <ListView stages={stages} cards={filtered} timeZone={timeZone} />
      )}
    </div>
  )
}

function ListView({ stages, cards, timeZone }: { stages: Stage[]; cards: BoardCard[]; timeZone: string }) {
  const order = new Map(stages.map((s, i) => [s.id, i]))
  const names = new Map(stages.map((s) => [s.id, s.name]))
  const rows = [...cards].sort((a, b) => (order.get(a.stage_id) ?? 0) - (order.get(b.stage_id) ?? 0) || a.position - b.position)
  const date = new Intl.DateTimeFormat("en", { timeZone, month: "short", day: "numeric", year: "numeric" })
  if (!rows.length) {
    return (
      <Card>
        <p className="py-4 text-center text-sm text-[var(--text-muted)]">No applications match.</p>
      </Card>
    )
  }
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full min-w-[40rem] text-left text-md">
        <caption className="sr-only">Applications</caption>
        <thead className="border-b border-[var(--divider)] text-sm text-[var(--text-muted)]">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">Role</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Company</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Stage</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Priority</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Applied</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id} className="border-b border-[var(--divider)] last:border-b-0 hover:bg-[var(--bg-hover)]">
              <th scope="row" className="px-4 py-2.5 font-medium">
                <Link href={`/pipeline/${c.id}`} className="underline-offset-4 hover:underline">
                  {c.opportunity.title}
                </Link>
              </th>
              <td className="px-4 py-2.5 text-[var(--text-secondary-alpha)]">{c.opportunity.company?.name ?? "—"}</td>
              <td className="px-4 py-2.5">{names.get(c.stage_id)}</td>
              <td className="px-4 py-2.5">{c.priority ? <Badge tone={PRIORITY[c.priority].tone}>{PRIORITY[c.priority].label}</Badge> : "—"}</td>
              <td className="px-4 py-2.5 text-[var(--text-secondary-alpha)] tabular-nums">{c.applied_at ? date.format(new Date(c.applied_at)) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
