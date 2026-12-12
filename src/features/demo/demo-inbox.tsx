"use client"

import * as React from "react"
import { ArrowRight, ChevronDown, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "cn"
import type { DemoInboxItem } from "./data"

/** Inbox review on fictional data. Decisions change only this page's state; nothing is sent anywhere. */
export function DemoInbox({ items }: { items: DemoInboxItem[] }) {
  const [left, setLeft] = React.useState(items)
  const [message, setMessage] = React.useState("")

  function decide(item: DemoInboxItem, verb: "Moved to Pipeline" | "Dismissed") {
    setLeft((list) => list.filter((i) => i.id !== item.id))
    setMessage(`${verb}: ${item.title}. In the demo nothing is saved.`)
  }

  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="min-h-6 text-sm text-[var(--text-secondary-alpha)]">
        {message}
      </p>
      {left.length ? (
        <Card className="px-0 py-0">
          <ul className="flex flex-col divide-y divide-[var(--border-card)]">
            {left.map((item) => (
              <li key={item.id} className="flex flex-col gap-2 px-[1.125rem] py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-md font-medium">{item.title}</span>
                    <span className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-muted)]">
                      {item.company} · {item.detail}
                      <Badge tone={item.source === "From Scout" ? "info" : "neutral"}>{item.source}</Badge>
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="light" size="sm" aria-label={`Dismiss: ${item.title}`} onClick={() => decide(item, "Dismissed")}>
                      <X aria-hidden="true" />
                      Dismiss
                    </Button>
                    <Button size="sm" aria-label={`Move to Pipeline: ${item.title}`} onClick={() => decide(item, "Moved to Pipeline")}>
                      Move to Pipeline
                      <ArrowRight aria-hidden="true" />
                    </Button>
                  </div>
                </div>
                <Posting item={item} />
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <Card className="flex flex-col items-start gap-2">
          <span className="text-md font-medium">Nothing to review</span>
          <Button variant="light" size="sm" onClick={() => { setLeft(items); setMessage("Demo Inbox restored.") }}>
            Restore demo items
          </Button>
        </Card>
      )}
    </div>
  )
}

function Posting({ item }: { item: DemoInboxItem }) {
  const [open, setOpen] = React.useState(false)
  const panelId = `posting-${item.id}`
  const label = open ? "Hide posting" : "Show posting"
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${label}: ${item.title}`}
        className="inline-flex w-fit items-center gap-1 rounded-[0.375rem] text-sm text-[var(--link)] underline-offset-4 outline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--link)]"
      >
        <ChevronDown className={cn("size-3.5 transition-transform duration-200 motion-reduce:transition-none", open && "rotate-180")} aria-hidden="true" />
        {label}
      </button>
      {open ? (
        <div
          id={panelId}
          role="region"
          aria-label={`Posting text for ${item.title}`}
          tabIndex={0}
          className="squircle max-h-72 overflow-y-auto rounded-[var(--r)] bg-[var(--opacity-4)] px-3 py-2.5 text-md whitespace-pre-wrap outline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]"
        >
          {item.posting}
        </div>
      ) : null}
    </div>
  )
}
