"use client"

import * as React from "react"
import { useFormStatus } from "react-dom"
import { toast } from "sonner"
import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog"
import { Field } from "@/components/ui/field"
import { Input, inputBase } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { removeCompany, removeContact, submitCompany, submitContact, type FormState } from "./actions"

type Company = {
  id: string
  name: string
  website: string | null
  location: string | null
  industry: string | null
  size: string | null
  notes_md: string | null
}

function useSaved(state: FormState) {
  React.useEffect(() => {
    if (state.ok) toast.success("Saved")
  }, [state])
}

function FormError({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="text-sm text-[var(--error-text)]">
      {message}
    </p>
  ) : null
}

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Saving…" : label}
    </Button>
  )
}

export function CompanyForm({ company }: { company?: Company }) {
  const [state, action] = React.useActionState<FormState, FormData>(submitCompany, {})
  useSaved(state)
  const e = state.fieldErrors ?? {}
  const v = company
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="id" value={v?.id ?? ""} />
      <Field label="Name" htmlFor="co-name" error={e.name}>
        <Input id="co-name" name="name" defaultValue={state.values?.name ?? v?.name ?? ""} required maxLength={200} autoFocus={!v} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Website" htmlFor="co-website" error={e.website}>
          <Input id="co-website" name="website" type="url" inputMode="url" placeholder="https://" defaultValue={state.values?.website ?? v?.website ?? ""} maxLength={2048} />
        </Field>
        <Field label="Location" htmlFor="co-location" error={e.location}>
          <Input id="co-location" name="location" defaultValue={state.values?.location ?? v?.location ?? ""} maxLength={200} />
        </Field>
        <Field label="Industry" htmlFor="co-industry" error={e.industry}>
          <Input id="co-industry" name="industry" defaultValue={state.values?.industry ?? v?.industry ?? ""} maxLength={100} />
        </Field>
        <Field label="Size" htmlFor="co-size" error={e.size} description="For example 50–200 people.">
          <Input id="co-size" name="size" defaultValue={state.values?.size ?? v?.size ?? ""} maxLength={50} />
        </Field>
      </div>
      <Field label="Notes" htmlFor="co-notes" error={e.notes_md}>
        <Textarea id="co-notes" name="notes_md" rows={5} defaultValue={state.values?.notes_md ?? v?.notes_md ?? ""} />
      </Field>
      <FormError message={state.message} />
      <div className="flex flex-wrap gap-2">
        <Submit label={v ? "Save changes" : "Add company"} />
        {v ? <DeleteButton label={v.name} detail="Its jobs and contacts stay, without a company." onConfirm={() => removeCompany(v.id)} /> : null}
      </div>
    </form>
  )
}

type Contact = {
  id: string
  full_name: string
  company_id: string | null
  role: string | null
  email: string | null
  phone: string | null
  linkedin_url: string | null
  relationship: string | null
  notes_md: string | null
}

export function ContactForm({ contact, companies }: { contact?: Contact; companies: { id: string; name: string }[] }) {
  const [state, action] = React.useActionState<FormState, FormData>(submitContact, {})
  useSaved(state)
  const e = state.fieldErrors ?? {}
  const v = contact
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="id" value={v?.id ?? ""} />
      <Field label="Name" htmlFor="ct-name" error={e.full_name}>
        <Input id="ct-name" name="full_name" defaultValue={state.values?.full_name ?? v?.full_name ?? ""} required maxLength={200} autoFocus={!v} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company" htmlFor="ct-company" error={e.company_id}>
          {/* Keyed so the echoed value becomes the default React restores on form reset. */}
          <select key={state.values?.company_id ?? "saved"} id="ct-company" name="company_id" defaultValue={state.values?.company_id ?? v?.company_id ?? ""} className={`${inputBase} h-[2.375rem] px-3 text-md`}>
            <option value="">No company</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Role" htmlFor="ct-role" error={e.role}>
          <Input id="ct-role" name="role" defaultValue={state.values?.role ?? v?.role ?? ""} maxLength={200} placeholder="Recruiter, hiring manager…" />
        </Field>
        <Field label="Email" htmlFor="ct-email" error={e.email}>
          <Input id="ct-email" name="email" type="email" autoComplete="off" defaultValue={state.values?.email ?? v?.email ?? ""} maxLength={320} />
        </Field>
        <Field label="Phone" htmlFor="ct-phone" error={e.phone}>
          <Input id="ct-phone" name="phone" type="tel" autoComplete="off" defaultValue={state.values?.phone ?? v?.phone ?? ""} maxLength={50} />
        </Field>
        <Field label="LinkedIn profile" htmlFor="ct-linkedin" error={e.linkedin_url}>
          <Input id="ct-linkedin" name="linkedin_url" type="url" inputMode="url" defaultValue={state.values?.linkedin_url ?? v?.linkedin_url ?? ""} maxLength={2048} />
        </Field>
        <Field label="How you know them" htmlFor="ct-relationship" error={e.relationship}>
          <Input id="ct-relationship" name="relationship" defaultValue={state.values?.relationship ?? v?.relationship ?? ""} maxLength={100} />
        </Field>
      </div>
      <Field label="Notes" htmlFor="ct-notes" error={e.notes_md}>
        <Textarea id="ct-notes" name="notes_md" rows={5} defaultValue={state.values?.notes_md ?? v?.notes_md ?? ""} />
      </Field>
      <FormError message={state.message} />
      <div className="flex flex-wrap gap-2">
        <Submit label={v ? "Save changes" : "Add contact"} />
        {v ? <DeleteButton label={v.full_name} detail="They are also unlinked from your applications." onConfirm={() => removeContact(v.id)} /> : null}
      </div>
    </form>
  )
}

function DeleteButton({ label, detail, onConfirm }: { label: string; detail: string; onConfirm: () => Promise<void> }) {
  const [busy, setBusy] = React.useState(false)
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="light">
          <Trash2 /> Delete
        </Button>
      </DialogTrigger>
      <DialogContent title={`Delete ${label}?`}>
        <DialogDescription>
          This cannot be undone. {detail}
        </DialogDescription>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="light" disabled={busy}>
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant="error"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              try {
                await onConfirm()
              } catch (err) {
                // redirect() throws a control-flow error that must propagate.
                if (err && typeof err === "object" && "digest" in err) throw err
                toast.error("Could not delete. Try again.")
                setBusy(false)
              }
            }}
          >
            {busy ? "Deleting…" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
