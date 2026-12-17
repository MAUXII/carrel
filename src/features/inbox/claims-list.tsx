"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Bot, Check, ExternalLink, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import type { PendingClaim } from "@/server/services/claims"
import { confirmClaims, rejectClaims } from "./claims-actions"

const EVIDENCE: Record<PendingClaim["evidence"]["kind"], string> = {
  confirmation_email: "Confirmation email",
  confirmation_page: "Confirmation page",
  ats_portal: "Applicant portal",
  other: "Other evidence",
}

const REASON: Record<string, string> = {
  not_found: "no longer exists",
  not_pending: "was already decided",
  no_applied_stage: "your Pipeline has no Applied stage",
  archived: "the application is archived",
}

/**
 * Applied claims from assistants. Nothing is selected on load: the user picks what to confirm,
 * and a dialog names the count before anything is marked Applied.
 */
export function ClaimsList({ claims, timeZone }: { claims: PendingClaim[]; timeZone: string }) {
  const router = useRouter()
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [verdict, setVerdict] = React.useState<"confirm" | "reject" | null>(null)
  const [busy, setBusy] = React.useState(false)
  const date = new Intl.DateTimeFormat("en", { timeZone, month: "short", day: "numeric", year: "numeric" })
  const all = claims.length > 0 && selected.size === claims.length
  const some = selected.size > 0 && !all
  const count = selected.size
  const noun = count === 1 ? "application" : "applications"

  function toggle(id: string, on: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  async function run() {
    if (!verdict || !count) return
    setBusy(true)
    const ids = [...selected]
    const result = verdict === "confirm" ? await confirmClaims(ids) : await rejectClaims(ids)
    setBusy(false)
    setVerdict(null)
    if ("error" in result) {
      toast.error(result.error)
      return
    }
    setSelected(new Set())
    const done = result.done.length
    if (done) {
      toast.success(
        verdict === "confirm"
          ? `${done} ${done === 1 ? "application" : "applications"} marked Applied`
          : `${done} ${done === 1 ? "claim" : "claims"} rejected`,
      )
    }
    for (const skip of result.skipped) {
      const claim = claims.find((c) => c.id === skip.id)
      toast.warning(`“${claim?.opportunity.title ?? "A claim"}” was skipped: ${REASON[skip.reason] ?? skip.reason}`)
    }
    router.refresh()
    requestAnimationFrame(() => document.getElementById("claims-heading")?.focus())
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={all ? true : some ? "indeterminate" : false}
            onCheckedChange={(value) => setSelected(value === true ? new Set(claims.map((c) => c.id)) : new Set())}
            aria-label="Select all claims"
          />
          Select all
        </label>
        <div className="flex gap-2">
          <Button size="sm" variant="light" disabled={!count || busy} onClick={() => setVerdict("reject")}>
            <X /> Reject selected
          </Button>
          <Button size="sm" disabled={!count || busy} onClick={() => setVerdict("confirm")}>
            <Check /> Confirm selected
          </Button>
        </div>
      </div>

      <ul className="flex flex-col" aria-label="Applied claims to confirm">
        {claims.map((claim) => {
          const checkboxId = `claim-${claim.id}`
          return (
            <li key={claim.id} className="flex gap-3 border-b border-[var(--divider)] py-3 last:border-b-0">
              <Checkbox
                id={checkboxId}
                className="mt-0.5"
                checked={selected.has(claim.id)}
                onCheckedChange={(value) => toggle(claim.id, value === true)}
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 items-center gap-2">
                  <label htmlFor={checkboxId} className="truncate text-md font-medium">
                    {claim.opportunity.title}
                    {claim.opportunity.company ? <span className="font-normal text-[var(--text-muted)]"> · {claim.opportunity.company}</span> : null}
                  </label>
                  {claim.opportunity.source_url ? (
                    <a
                      href={claim.opportunity.source_url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="shrink-0 text-[var(--text-tertiary-alpha)] hover:text-[var(--text-primary)]"
                    >
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                      <span className="sr-only">Open posting for {claim.opportunity.title} (new tab)</span>
                    </a>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text-muted)]">
                  <span>Applied {date.format(new Date(claim.claimed_applied_at))}</span>
                  <Badge tone="neutral">{EVIDENCE[claim.evidence.kind]}</Badge>
                  <span className="break-all">{claim.evidence.source}</span>
                  {claim.evidence.reference ? <span>Ref. {claim.evidence.reference}</span> : null}
                  <Badge tone="info">
                    <Bot aria-hidden="true" /> From {claim.grant_name}
                  </Badge>
                </div>
                <p className="text-sm">“{claim.evidence.summary}”</p>
              </div>
            </li>
          )
        })}
      </ul>

      <Dialog open={verdict !== null} onOpenChange={(open) => !open && !busy && setVerdict(null)}>
        <DialogContent title={verdict === "confirm" ? `Confirm ${count} ${noun} as Applied?` : `Reject ${count} ${count === 1 ? "claim" : "claims"}?`}>
          <DialogDescription>
            {verdict === "confirm"
              ? "Each job moves to your Applied stage with the date and evidence your assistant sent. You can still move it later."
              : "The jobs stay where they are. Your assistant can send a new claim if it finds better evidence."}
          </DialogDescription>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="light" disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="button" onClick={run} disabled={busy}>
              {busy ? "Saving…" : verdict === "confirm" ? "Confirm" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
