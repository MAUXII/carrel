"use client"

import * as React from "react"
import Link from "next/link"
import { useFormStatus } from "react-dom"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { quickAdd, type QuickAddState } from "./actions"

type Ctx = { open: () => void }
const QuickAddContext = React.createContext<Ctx>({ open: () => {} })
export const useQuickAdd = () => React.useContext(QuickAddContext)

/** Quick Add dialog, reachable from the Inbox and the command palette. */
export function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  // A new key per opening resets the form state.
  const [session, setSession] = React.useState(0)
  const ctx = React.useMemo(
    () => ({
      open: () => {
        setSession((s) => s + 1)
        setOpen(true)
      },
    }),
    [],
  )
  return (
    <QuickAddContext.Provider value={ctx}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Add opportunity" className="max-w-[560px]">
          <QuickAddForm key={session} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </QuickAddContext.Provider>
  )
}

function QuickAddForm({ onDone }: { onDone: () => void }) {
  const [state, action] = React.useActionState<QuickAddState, FormData>(quickAdd, {})

  React.useEffect(() => {
    if (state.ok) {
      toast.success("Added to your Inbox")
      onDone()
    }
  }, [state, onDone])

  const e = state.fieldErrors ?? {}
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <DialogDescription>Save a job to review later. Paste the posting text to keep a copy even if the page goes away.</DialogDescription>
      <Field label="Job title" htmlFor="qa-title" error={e.title}>
        <Input id="qa-title" name="title" defaultValue={state.values?.title} required maxLength={300} autoComplete="off" autoFocus />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company" htmlFor="qa-company" error={e.company}>
          <Input id="qa-company" name="company" defaultValue={state.values?.company} maxLength={200} autoComplete="off" />
        </Field>
        <Field label="Link" htmlFor="qa-url" error={e.url}>
          <Input id="qa-url" name="url" defaultValue={state.values?.url} type="url" inputMode="url" placeholder="https://" maxLength={2048} autoComplete="off" />
        </Field>
      </div>
      <Field label="Posting text" htmlFor="qa-description" error={e.description} description="Optional. Saved as a Job Snapshot.">
        <Textarea id="qa-description" name="description" defaultValue={state.values?.description} rows={5} />
      </Field>
      {state.duplicate ? (
        <p role="alert" className="rounded-[var(--r)] bg-[color-mix(in_srgb,var(--warning)_13%,transparent)] px-3 py-2 text-sm text-[var(--warning-text)]">
          You already saved this link as “{state.duplicate.title}”
          {state.duplicate.status === "pending_review" ? (
            <>
              {" "}
              in your{" "}
              <Link href="/inbox" onClick={onDone} className="underline underline-offset-4">
                Inbox
              </Link>
            </>
          ) : state.duplicate.status === "dismissed" ? (
            " and dismissed it"
          ) : state.duplicate.status === "converted" ? (
            " and it is in your Pipeline"
          ) : null}
          . Nothing was added.
        </p>
      ) : null}
      {state.message ? (
        <p role="alert" className="text-sm text-[var(--error-text)]">
          {state.message}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="light" onClick={onDone}>
          Cancel
        </Button>
        <SubmitButton />
      </DialogFooter>
    </form>
  )
}

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Adding…" : "Add to Inbox"}
    </Button>
  )
}
