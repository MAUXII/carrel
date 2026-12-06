"use client"

import * as React from "react"
import Link from "next/link"
import { FileJson } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { Textarea } from "@/components/ui/textarea"
import { countPreview, MAX_IMPORT_BYTES, type ImportPreview, type PreviewRow, type RowStatus } from "@/features/import/format"
import type { ImportReport } from "@/server/services/imports"
import { commitImportAction, previewImport } from "./actions"

type Source = "file" | "paste"
type Step =
  | { kind: "input" }
  | { kind: "preview"; text: string; source: Source; preview: ImportPreview }
  | { kind: "done"; report: ImportReport }

const STATUS: Record<RowStatus, { label: string; tone: "success" | "neutral" | "warning" | "error" }> = {
  new: { label: "New", tone: "success" },
  duplicate: { label: "Duplicate", tone: "neutral" },
  possible_duplicate: { label: "Possible duplicate", tone: "warning" },
  invalid: { label: "Invalid", tone: "error" },
}

export function ImportFlow() {
  const [step, setStep] = React.useState<Step>({ kind: "input" })
  const [source, setSource] = React.useState<Source>("file")
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [include, setInclude] = React.useState<Set<string>>(new Set())
  const [fileName, setFileName] = React.useState<string | null>(null)
  const textRef = React.useRef("")
  const headingRef = React.useRef<HTMLHeadingElement>(null)

  React.useEffect(() => {
    if (step.kind !== "input") headingRef.current?.focus()
  }, [step.kind])

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    setError(null)
    if (!file) return
    if (file.size > MAX_IMPORT_BYTES) {
      setError("The file is larger than 2 MB. Split it into smaller imports.")
      return
    }
    textRef.current = await file.text()
    setFileName(file.name)
  }

  async function runPreview(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const text = textRef.current
    if (!text.trim()) {
      setError(source === "file" ? "Choose a JSON file first." : "Paste JSON first.")
      return
    }
    setBusy(true)
    const fd = new FormData()
    fd.set("text", text)
    const result = await previewImport(fd).catch(() => ({ ok: false as const, error: "Could not reach the server. Try again." }))
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setInclude(new Set())
    setStep({ kind: "preview", text, source, preview: result.preview })
  }

  async function commit() {
    if (step.kind !== "preview") return
    setBusy(true)
    setError(null)
    const fd = new FormData()
    fd.set("text", step.text)
    fd.set("source", step.source)
    fd.set("include", JSON.stringify([...include]))
    const result = await commitImportAction(fd).catch(() => ({ ok: false as const, error: "Could not reach the server. Try again." }))
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setStep({ kind: "done", report: result.report })
  }

  if (step.kind === "done") {
    const r = step.report
    const added = r.opportunities + r.companies + r.contacts
    return (
      <Card className="flex flex-col gap-4">
        <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
          Import finished
        </h2>
        <ul className="flex flex-col gap-1 text-md">
          <li>
            {r.opportunities} opportunities added to your Inbox{r.snapshots ? ` (${r.snapshots} with a Job Snapshot)` : ""}
          </li>
          <li>{r.companies} companies added</li>
          <li>{r.contacts} contacts added</li>
          {r.duplicates ? <li>{r.duplicates} duplicates skipped</li> : null}
          {r.skipped ? <li>{r.skipped} rows left out</li> : null}
        </ul>
        {added === 0 ? <p className="text-sm text-[var(--text-muted)]">Nothing new was in this file.</p> : null}
        <div className="flex flex-wrap gap-2">
          <Link href="/inbox" className={buttonVariants()}>
            Review in Inbox
          </Link>
          <Button
            variant="light"
            onClick={() => {
              textRef.current = ""
              setFileName(null)
              setStep({ kind: "input" })
            }}
          >
            Import another file
          </Button>
        </div>
      </Card>
    )
  }

  if (step.kind === "preview") {
    const counts = countPreview(step.preview)
    const toAdd =
      [...step.preview.companies, ...step.preview.opportunities, ...step.preview.contacts].filter((r) => r.status === "new").length +
      include.size
    const toggle = (key: string, on: boolean) =>
      setInclude((s) => {
        const n = new Set(s)
        if (on) n.add(key)
        else n.delete(key)
        return n
      })
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
            Review before importing
          </h2>
          <p className="text-md text-[var(--text-secondary-alpha)]" aria-live="polite">
            {counts.total} rows: {counts.new} new, {counts.duplicate} duplicates, {counts.possible_duplicate} possible duplicates,{" "}
            {counts.invalid} invalid. Nothing is saved until you import.
          </p>
        </div>
        <PreviewSection title="Opportunities" kind="opportunity" rows={step.preview.opportunities} include={include} onToggle={toggle} />
        <PreviewSection title="Companies" kind="company" rows={step.preview.companies} include={include} onToggle={toggle} />
        <PreviewSection title="Contacts" kind="contact" rows={step.preview.contacts} include={include} onToggle={toggle} />
        {error ? (
          <p role="alert" className="text-sm text-[var(--error-text)]">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button onClick={commit} disabled={busy || toAdd === 0}>
            {busy ? "Importing…" : toAdd ? `Import ${toAdd} ${toAdd === 1 ? "row" : "rows"}` : "Nothing new to import"}
          </Button>
          <Button variant="light" onClick={() => setStep({ kind: "input" })} disabled={busy}>
            Back
          </Button>
        </div>
      </div>
    )
  }

  return (
    <Card className="flex flex-col gap-4">
      <form onSubmit={runPreview} className="flex flex-col gap-4" noValidate>
        <SegmentedControl
          label="Import source"
          options={[
            { value: "file", label: "Upload file" },
            { value: "paste", label: "Paste JSON" },
          ]}
          value={source}
          onValueChange={(v) => {
            setSource(v)
            setError(null)
            textRef.current = ""
            setFileName(null)
          }}
          className="self-start"
        />
        {source === "file" ? (
          <label
            htmlFor="import-file"
            className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--r-card)] border-2 border-dashed border-[var(--border-secondary)] px-4 py-6 text-center transition-colors duration-300 hover:border-[var(--border-primary)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--text-primary)]"
          >
            <FileJson className="size-6 text-[var(--text-tertiary-alpha)]" aria-hidden="true" />
            <span className="text-md font-medium">{fileName ?? "Choose a .json file"}</span>
            <span className="text-sm text-[var(--text-muted)]">Up to 2 MB · Carrel export or an array of jobs</span>
            <input
              id="import-file"
              type="file"
              accept="application/json,.json"
              onChange={onFile}
              className="sr-only"
              aria-describedby={error ? "import-error" : undefined}
            />
          </label>
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="import-text" className="text-md font-medium">
              JSON
            </label>
            <Textarea
              id="import-text"
              rows={10}
              spellCheck={false}
              className="font-mono text-sm"
              placeholder='[{ "title": "Backend Engineer", "company": "Northwind", "url": "https://…" }]'
              onChange={(e) => {
                textRef.current = e.target.value
              }}
              aria-describedby={error ? "import-error" : undefined}
            />
          </div>
        )}
        {error ? (
          <p id="import-error" role="alert" className="text-sm text-[var(--error-text)]">
            {error}
          </p>
        ) : null}
        <div>
          <Button type="submit" disabled={busy}>
            {busy ? "Checking…" : "Preview import"}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function PreviewSection<T>({
  title,
  kind,
  rows,
  include,
  onToggle,
}: {
  title: string
  kind: string
  rows: PreviewRow<T>[]
  include: Set<string>
  onToggle: (key: string, on: boolean) => void
}) {
  if (!rows.length) return null
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-md font-semibold">
        {title} <span className="font-normal text-[var(--text-muted)] tabular-nums">{rows.length}</span>
      </h3>
      <Card className="p-0">
        <ul className="flex flex-col">
          {rows.map((row) => {
            const key = `${kind}:${row.index}`
            const status = STATUS[row.status]
            const id = `row-${key.replace(":", "-")}`
            return (
              <li key={key} className="flex items-start gap-3 border-b border-[var(--divider)] px-4 py-2.5 last:border-b-0">
                <span className="flex size-5 shrink-0 items-center pt-0.5">
                  {row.status === "possible_duplicate" ? (
                    <Checkbox
                      id={id}
                      checked={include.has(key)}
                      onCheckedChange={(v) => onToggle(key, v === true)}
                      aria-label={`Import “${row.label}” anyway`}
                    />
                  ) : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-md">{row.label}</span>
                  {row.reason ? <span className="text-sm text-[var(--text-muted)]">{row.reason}</span> : null}
                  {row.errors.map((e) => (
                    <span key={e} className="text-sm text-[var(--error-text)]">
                      {e}
                    </span>
                  ))}
                </span>
                <Badge tone={status.tone}>{status.label}</Badge>
              </li>
            )
          })}
        </ul>
      </Card>
    </section>
  )
}
