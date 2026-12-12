"use client"

import * as React from "react"
import Link from "next/link"
import { Check, X } from "lucide-react"
import { Card } from "@/components/ui/card"
import { useQuickAdd } from "@/features/inbox/quick-add"
import type { OnboardingStep } from "@/server/services/onboarding"
import { cn } from "cn"
import { dismissOnboarding } from "./actions"

const copy: Record<OnboardingStep["id"], { title: string; body: string; action: string; href?: string }> = {
  timezone: { title: "Set your time zone", body: "Due dates and interview times use it.", action: "Open Settings", href: "/settings" },
  job: { title: "Save your first job", body: "Paste a link and the posting text, or import a JSON file.", action: "Add a job" },
  pipeline: { title: "Move a job to the Pipeline", body: "Review it in the Inbox, then track it by stage.", action: "Open Inbox", href: "/inbox" },
  calendar: { title: "Add interviews to your calendar", body: "Optional. A private feed works with Google, Apple and Outlook.", action: "Open Calendar", href: "/calendar" },
}

export function GetStarted({ steps }: { steps: OnboardingStep[] }) {
  const quickAdd = useQuickAdd()
  const [pending, start] = React.useTransition()
  const done = steps.filter((s) => s.done).length
  return (
    <section aria-labelledby="get-started" className="pb-6">
      <Card className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="get-started" className="text-lg font-semibold">
              Get started
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              {done} of {steps.length} done
            </p>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => start(() => dismissOnboarding())}
            aria-label="Hide Get started"
            className="grid size-8 place-content-center rounded-[var(--r)] text-[var(--text-tertiary-alpha)] outline-offset-2 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <ol className="flex flex-col">
          {steps.map((step) => {
            const c = copy[step.id]
            return (
              <li key={step.id} className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--divider)] py-2 last:border-b-0">
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-content-center rounded-full border",
                    step.done ? "border-[var(--success-text)] bg-[var(--success-text)] text-[var(--bg-primary)]" : "border-[var(--text-tertiary-alpha)]",
                  )}
                  aria-hidden="true"
                >
                  {step.done ? <Check className="size-3.5" strokeWidth={3} /> : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className={cn("text-md", step.done && "text-[var(--text-muted)] line-through")}>
                    {c.title}
                    <span className="sr-only">{step.done ? " (done)" : " (to do)"}</span>
                  </span>
                  {step.done ? null : <span className="text-sm text-[var(--text-muted)]">{c.body}</span>}
                </span>
                {step.done ? null : c.href ? (
                  <Link href={c.href} className="text-sm text-[var(--link)] underline underline-offset-4">
                    {c.action}
                  </Link>
                ) : (
                  <button type="button" onClick={quickAdd.open} className="rounded-[0.375rem] text-sm text-[var(--link)] underline underline-offset-4 outline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--link)]">
                    {c.action}
                  </button>
                )}
              </li>
            )
          })}
        </ol>
      </Card>
    </section>
  )
}
