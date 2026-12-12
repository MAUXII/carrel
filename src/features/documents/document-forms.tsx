"use client"

import * as React from "react"
import { useFormStatus } from "react-dom"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useRouter } from "next/navigation"
import { addDocumentLink, attachToApplication, removeDocument, type DocumentFormState } from "./actions"
import { storeDocumentFile } from "./upload"

const KINDS = [
  ["resume", "Resume"],
  ["cover_letter", "Cover letter"],
  ["portfolio", "Portfolio"],
  ["other", "Other"],
] as const

const ROLES = [
  ["sent_resume", "Resume sent"],
  ["sent_cover_letter", "Cover letter sent"],
  ["portfolio", "Portfolio"],
  ["other", "Other"],
] as const

export function UploadForm() {
  return (
    <div className="flex flex-col gap-4">
      <FileForm />
      <LinkForm />
    </div>
  )
}

function FileForm() {
  const router = useRouter()
  const [state, setState] = React.useState<DocumentFormState>({})
  const [pending, setPending] = React.useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setPending(true)
    const result = await storeDocumentFile(data.get("file"), String(data.get("kind") ?? "resume"), String(data.get("title") ?? ""))
    setPending(false)
    setState(result)
    if (result.ok) {
      form.reset()
      router.refresh()
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-sm">
        File
        <Input name="file" type="file" accept=".pdf,.doc,.docx,.txt,.md,application/pdf,text/plain,text/markdown" required />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Title
          <Input name="title" maxLength={200} placeholder="Uses the file name if empty" />
        </label>
        <KindSelect />
      </div>
      {state.message ? <p role="alert" className="text-sm text-[var(--error-text)]">{state.message}</p> : null}
      {state.ok ? <p className="text-sm text-[var(--text-secondary-alpha)]">Saved.</p> : null}
      <Button type="submit" variant="light" className="self-start" disabled={pending}>
        {pending ? "Saving…" : "Upload"}
      </Button>
    </form>
  )
}

function LinkForm() {
  const [state, action] = React.useActionState<DocumentFormState, FormData>(addDocumentLink, {})
  return (
    <form action={action} className="flex flex-col gap-2 border-t border-[var(--divider)] pt-3">
      <p className="text-sm font-medium">Or save a link</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Title
          <Input name="title" required maxLength={200} />
        </label>
        <KindSelect />
      </div>
      <label className="flex flex-col gap-1 text-sm">
        URL
        <Input name="url" type="url" inputMode="url" required placeholder="https://" maxLength={2048} />
      </label>
      {state.message ? <p role="alert" className="text-sm text-[var(--error-text)]">{state.message}</p> : null}
      {state.ok ? <p className="text-sm text-[var(--text-secondary-alpha)]">Saved.</p> : null}
      <Pending label="Save link" />
    </form>
  )
}

function KindSelect() {
  return (
    <label className="flex flex-col gap-1 text-sm">
      Kind
      <select name="kind" defaultValue="resume" className="h-[2.375rem] rounded-[0.5rem] border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-md">
        {KINDS.map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </label>
  )
}

export function DeleteDocument({ id }: { id: string }) {
  return (
    <form action={removeDocument}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="text-sm text-[var(--link)] underline underline-offset-4">Delete</button>
    </form>
  )
}

const ROLE_LABEL: Record<string, string> = {
  sent_resume: "Resume sent",
  sent_cover_letter: "Cover letter sent",
  portfolio: "Portfolio",
  other: "Other",
}

export function ApplicationDocuments({
  applicationId,
  attached,
  library,
}: {
  applicationId: string
  attached: { document_id: string; role: string; title: string }[]
  library: { id: string; title: string }[]
}) {
  return (
    <section aria-labelledby="documents-heading" className="flex flex-col gap-3">
      <h2 id="documents-heading" className="text-lg font-semibold">Documents</h2>
      <Card className="flex flex-col gap-3">
        {attached.length ? (
          <ul className="flex flex-col">
            {attached.map((doc) => (
              <li key={doc.document_id} className="flex items-baseline justify-between gap-3 border-b border-[var(--divider)] py-2 last:border-b-0">
                <a href={`/documents/${doc.document_id}/file`} className="text-md underline-offset-4 hover:underline">{doc.title}</a>
                <span className="text-sm text-[var(--text-muted)]">{ROLE_LABEL[doc.role] ?? doc.role}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">Nothing attached yet.</p>
        )}
        <AttachForm applicationId={applicationId} documents={library} />
      </Card>
    </section>
  )
}

export function AttachForm({
  applicationId,
  documents,
}: {
  applicationId: string
  documents: { id: string; title: string }[]
}) {
  const [state, action] = React.useActionState<DocumentFormState, FormData>(attachToApplication, {})
  if (!documents.length) {
    return <p className="text-sm text-[var(--text-muted)]">Upload a document first, then attach the version you sent.</p>
  }
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="applicationId" value={applicationId} />
      <label className="flex flex-col gap-1 text-sm">
        Document
        <select name="documentId" required className="h-[2.375rem] rounded-[0.5rem] border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-md">
          {documents.map((doc) => (
            <option key={doc.id} value={doc.id}>{doc.title}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Used as
        <select name="role" defaultValue="sent_resume" className="h-[2.375rem] rounded-[0.5rem] border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-md">
          {ROLES.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      {state.message ? <p role="alert" className="text-sm text-[var(--error-text)]">{state.message}</p> : null}
      <Pending label="Attach" />
    </form>
  )
}

function Pending({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant="light" className="self-start" disabled={pending}>
      {pending ? "Saving…" : label}
    </Button>
  )
}
