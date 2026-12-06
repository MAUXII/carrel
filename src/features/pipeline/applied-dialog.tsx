"use client"

import * as React from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { addFollowUp } from "./actions"

export function addDays(key: string, days: number) {
  const [y, m, d] = key.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return date.toISOString().slice(0, 10)
}

export type AppliedRequest = { applicationId: string; title: string; stageName: string }

/**
 * Two steps: (1) the user states the date they applied, the only way a card
 * enters an applied stage; (2) an optional follow-up task, 7 days later by default.
 */
export function AppliedDialog({
  request,
  todayKey,
  onConfirm,
  onClose,
}: {
  request: AppliedRequest | null
  todayKey: string
  /** Performs the move. Resolves to an error message, or null on success. */
  onConfirm: (appliedOn: string) => Promise<string | null>
  onClose: () => void
}) {
  const [step, setStep] = React.useState<"confirm" | "follow_up">("confirm")
  const [appliedOn, setAppliedOn] = React.useState(todayKey)
  const [dueOn, setDueOn] = React.useState(addDays(todayKey, 7))
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)

  // Reset when a new request opens (state adjustment during render, not an effect).
  const [shown, setShown] = React.useState<AppliedRequest | null>(null)
  if (request !== shown) {
    setShown(request)
    if (request) {
      setStep("confirm")
      setAppliedOn(todayKey)
      setDueOn(addDays(todayKey, 7))
      setError(null)
    }
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault()
    if (!appliedOn || appliedOn > todayKey) {
      setError("Choose today or an earlier date.")
      return
    }
    setBusy(true)
    const message = await onConfirm(appliedOn)
    setBusy(false)
    if (message) {
      setError(message)
      return
    }
    setError(null)
    // 7 days after the application, but never in the past.
    const suggested = addDays(appliedOn, 7)
    setDueOn(suggested < todayKey ? todayKey : suggested)
    setStep("follow_up")
  }

  async function createFollowUp(e: React.FormEvent) {
    e.preventDefault()
    if (!request) return
    if (!dueOn) {
      setError("Choose a date.")
      return
    }
    setBusy(true)
    const r = await addFollowUp({ applicationId: request.applicationId, title: `Follow up: ${request.title}`, dueOn })
    setBusy(false)
    if (!r.ok) {
      setError(r.error)
      return
    }
    toast.success("Follow-up added", { description: dueOn === todayKey ? "It is on your Today list." : undefined })
    onClose()
  }

  return (
    <Dialog open={request !== null} onOpenChange={(o) => (!o && !busy ? onClose() : undefined)}>
      {request ? (
        step === "confirm" ? (
          <DialogContent title="Confirm application">
            <form onSubmit={confirm} className="flex flex-col gap-4" noValidate>
              <DialogDescription>
                Moving “{request.title}” to {request.stageName} records that you applied. Carrel never marks a job as applied on its own.
              </DialogDescription>
              <Field label="Date you applied" htmlFor="applied-on" error={error ?? undefined}>
                <Input
                  id="applied-on"
                  type="date"
                  value={appliedOn}
                  max={todayKey}
                  onChange={(e) => setAppliedOn(e.target.value)}
                  required
                  autoFocus
                />
              </Field>
              <DialogFooter>
                <Button type="button" variant="light" onClick={onClose} disabled={busy}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? "Saving…" : "I applied"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        ) : (
          <DialogContent title="Plan a follow-up?">
            <form onSubmit={createFollowUp} className="flex flex-col gap-4" noValidate>
              <DialogDescription>Add a reminder to check in on “{request.title}”. It appears in Today on that date.</DialogDescription>
              <Field label="Follow up on" htmlFor="follow-up-on" error={error ?? undefined}>
                <Input id="follow-up-on" type="date" value={dueOn} min={todayKey} onChange={(e) => setDueOn(e.target.value)} required autoFocus />
              </Field>
              <DialogFooter>
                <Button type="button" variant="light" onClick={onClose} disabled={busy}>
                  Skip
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? "Adding…" : "Add follow-up"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )
      ) : null}
    </Dialog>
  )
}
