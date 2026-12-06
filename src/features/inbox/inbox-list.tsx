"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowRight, Bot, ExternalLink, FileJson, PenLine, Puzzle, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { InboxItem } from "@/server/services/opportunities"
import { dismissOpportunity, promoteToPipeline, restoreOpportunity } from "./actions"

const SOURCE: Record<InboxItem["source"], { label: string; icon: React.ReactNode }> = {
  manual: { label: "Added by you", icon: <PenLine aria-hidden="true" /> },
  import: { label: "Imported", icon: <FileJson aria-hidden="true" /> },
  agent: { label: "From your assistant", icon: <Bot aria-hidden="true" /> },
  extension: { label: "From the extension", icon: <Puzzle aria-hidden="true" /> },
}

const WORK_MODE: Record<string, string> = { onsite: "On-site", hybrid: "Hybrid", remote: "Remote" }

export function InboxList({ items, timeZone }: { items: InboxItem[]; timeZone: string }) {
  const router = useRouter()
  const [pending, setPending] = React.useState<string | null>(null)
  const [hidden, setHidden] = React.useState<Set<string>>(new Set())
  const listRef = React.useRef<HTMLUListElement>(null)
  const visible = items.filter((i) => !hidden.has(i.id))
  const date = new Intl.DateTimeFormat("en", { timeZone, month: "short", day: "numeric" })

  /** Keeps keyboard focus in the list after a row leaves it. */
  function focusNeighbor(id: string) {
    const index = visible.findIndex((i) => i.id === id)
    const next = visible[index + 1] ?? visible[index - 1]
    requestAnimationFrame(() => {
      const el = next ? listRef.current?.querySelector<HTMLElement>(`[data-row="${next.id}"] [data-primary]`) : null
      ;(el ?? document.getElementById("inbox-heading"))?.focus()
    })
  }

  async function promote(item: InboxItem) {
    setPending(item.id)
    try {
      const appId = await promoteToPipeline(item.id)
      setHidden((h) => new Set(h).add(item.id))
      focusNeighbor(item.id)
      toast.success(`“${item.title}” is in your Pipeline`, {
        action: { label: "Open", onClick: () => router.push(`/pipeline/${appId}`) },
      })
    } catch {
      toast.error("Could not move it to the Pipeline. Try again.")
    } finally {
      setPending(null)
    }
  }

  async function dismiss(item: InboxItem) {
    setPending(item.id)
    try {
      await dismissOpportunity(item.id)
      setHidden((h) => new Set(h).add(item.id))
      focusNeighbor(item.id)
      toast(`Dismissed “${item.title}”`, {
        action: {
          label: "Undo",
          onClick: async () => {
            await restoreOpportunity(item.id)
            setHidden((h) => {
              const n = new Set(h)
              n.delete(item.id)
              return n
            })
          },
        },
      })
    } catch {
      toast.error("Could not dismiss it. Try again.")
    } finally {
      setPending(null)
    }
  }

  if (!visible.length) return null
  return (
    <ul ref={listRef} className="flex flex-col" aria-label="Opportunities to review">
      {visible.map((item) => {
        const source = SOURCE[item.source]
        const meta = [item.company?.name, item.location, item.work_mode ? WORK_MODE[item.work_mode] : null].filter(Boolean)
        return (
          <li
            key={item.id}
            data-row={item.id}
            className="flex flex-col gap-3 border-b border-[var(--divider)] py-3 last:border-b-0 sm:flex-row sm:items-center"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-md font-medium">{item.title}</span>
                {item.source_url ? (
                  <a
                    href={item.source_url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="shrink-0 text-[var(--text-tertiary-alpha)] hover:text-[var(--text-primary)]"
                  >
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">Open posting for {item.title} (new tab)</span>
                  </a>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text-muted)]">
                {meta.length ? <span>{meta.join(" · ")}</span> : null}
                <Badge tone={item.source === "agent" ? "info" : "neutral"}>
                  {source.icon}
                  {source.label}
                </Badge>
                {item.deadline_at ? <Badge tone="warning">Deadline {date.format(new Date(item.deadline_at))}</Badge> : null}
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                size="sm"
                variant="light"
                onClick={() => dismiss(item)}
                disabled={pending === item.id}
                aria-label={`Dismiss: ${item.title}`}
              >
                <X /> Dismiss
              </Button>
              <Button
                size="sm"
                data-primary
                onClick={() => promote(item)}
                disabled={pending === item.id}
                aria-label={`Move to Pipeline: ${item.title}`}
              >
                Move to Pipeline <ArrowRight />
              </Button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
