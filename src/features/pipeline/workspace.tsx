"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Archive, ArchiveRestore, CalendarCheck, ExternalLink, Plus, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input, inputBase } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ApplicationDocuments } from "@/features/documents/document-forms"
import { InterviewSection } from "@/features/interviews/interview-section"
import type { ApplicationDetail, Stage } from "@/server/services/pipeline"
import {
  addApplicationTask,
  attachContact,
  detachContact,
  moveCard,
  saveNotes,
  saveSnapshot,
  setArchived,
  setPriority,
} from "./actions"
import { AppliedDialog, addDays, type AppliedRequest } from "./applied-dialog"
import { PRIORITY, WORK_MODE_LABEL } from "./labels"

const selectClass = `${inputBase} h-[2.375rem] px-3 text-md`

type Props = {
  app: ApplicationDetail
  stages: Stage[]
  contacts: { id: string; full_name: string; company: string | null }[]
  todayKey: string
  timeZone: string
  library: { id: string; title: string }[]
}

export function ApplicationWorkspace({ app, stages, contacts, todayKey, timeZone, library }: Props) {
  const o = app.opportunity
  const dateFmt = new Intl.DateTimeFormat("en", { timeZone, month: "short", day: "numeric", year: "numeric" })
  const salary =
    o.salary_min != null || o.salary_max != null
      ? `${[o.salary_min, o.salary_max].filter((v) => v != null).map((v) => v!.toLocaleString("en")).join("–")} ${o.salary_currency ?? ""}${o.salary_period ? ` / ${o.salary_period}` : ""}`.trim()
      : null
  const facts = [
    o.company ? { label: "Company", value: <Link href={`/companies/${o.company.id}`} className="underline-offset-4 hover:underline">{o.company.name}</Link> } : null,
    o.location ? { label: "Location", value: o.location } : null,
    o.work_mode ? { label: "Work mode", value: WORK_MODE_LABEL[o.work_mode] ?? o.work_mode } : null,
    salary ? { label: "Salary", value: salary } : null,
    o.deadline_at ? { label: "Deadline", value: dateFmt.format(new Date(o.deadline_at)) } : null,
    app.applied_at ? { label: "Applied", value: dateFmt.format(new Date(app.applied_at)) } : null,
  ].filter(Boolean) as { label: string; value: React.ReactNode }[]

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <Link href="/pipeline" className="inline-flex w-fit items-center gap-1 text-sm text-[var(--link)] underline-offset-4 hover:underline">
          ← Pipeline
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-2xl font-semibold md:text-3xl">{o.title}</h1>
            <p className="text-md text-[var(--text-secondary-alpha)]">
              {o.company?.name ?? "No company"}
              {app.archived_at ? " · Archived" : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/pipeline/${app.id}/brief`} className={buttonVariants({ variant: "light" })}>
              Interview brief
            </Link>
            {o.source_url ? (
              <a href={o.source_url} target="_blank" rel="noopener noreferrer nofollow" className={buttonVariants({ variant: "light" })}>
                <ExternalLink /> Posting <span className="sr-only">(new tab)</span>
              </a>
            ) : null}
            <ArchiveButton id={app.id} archived={app.archived_at !== null} />
          </div>
        </div>
        <StatusBar app={app} stages={stages} todayKey={todayKey} />
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          {facts.length ? (
            <Card>
              <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                {facts.map((f) => (
                  <div key={f.label} className="flex flex-col">
                    <dt className="text-sm text-[var(--text-muted)]">{f.label}</dt>
                    <dd className="text-md">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          ) : null}
          <SnapshotSection app={app} dateFmt={dateFmt} />
          <NotesSection id={app.id} initial={app.notes_md ?? ""} />
        </div>
        <div className="flex flex-col gap-5">
          <InterviewSection applicationId={app.id} timeZone={timeZone} interviews={app.interviews} contacts={contacts} />
          <ApplicationDocuments applicationId={app.id} attached={app.documents} library={library} />
          <TasksSection app={app} todayKey={todayKey} dateFmt={dateFmt} />
          <ContactsSection app={app} contacts={contacts} />
          <ActivitySection events={app.events} stages={stages} timeZone={timeZone} />
        </div>
      </div>
    </div>
  )
}

function Section({ title, id, children, action }: { title: string; id: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function StatusBar({ app, stages, todayKey }: { app: ApplicationDetail; stages: Stage[]; todayKey: string }) {
  const router = useRouter()
  const [pending, setPending] = React.useState<(AppliedRequest & { stageId: string }) | null>(null)
  const [busy, setBusy] = React.useState(false)

  async function changeStage(stageId: string) {
    const stage = stages.find((s) => s.id === stageId)
    if (!stage || stageId === app.stage_id) return
    if (stage.kind === "applied" && !app.applied_at) {
      setPending({ applicationId: app.id, title: app.opportunity.title, stageName: stage.name, stageId })
      return
    }
    setBusy(true)
    const r = await moveCard({ id: app.id, stageId, position: Date.now() / 1000, appliedOn: null })
    setBusy(false)
    if (r.ok) toast.success(`Moved to ${stage.name}`)
    else toast.error(r.error)
    router.refresh()
  }

  async function changePriority(p: number) {
    setBusy(true)
    const r = await setPriority(app.id, p)
    setBusy(false)
    if (!r.ok) toast.error(r.error)
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="app-stage" className="text-sm font-medium">
          Stage
        </label>
        <select id="app-stage" className={selectClass} value={app.stage_id} disabled={busy} onChange={(e) => void changeStage(e.target.value)}>
          {stages.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="app-priority" className="text-sm font-medium">
          Priority
        </label>
        <select id="app-priority" className={selectClass} value={app.priority} disabled={busy} onChange={(e) => void changePriority(Number(e.target.value))}>
          {[0, 1, 2, 3].map((p) => (
            <option key={p} value={p}>
              {PRIORITY[p].label}
            </option>
          ))}
        </select>
      </div>
      {app.applied_at ? (
        <Badge tone="success" className="mb-2">
          <CalendarCheck aria-hidden="true" /> Applied · confirmed by {app.applied_confirmed_by === "user" ? "you" : "your assistant, with evidence"}
        </Badge>
      ) : null}
      <AppliedDialog
        request={pending}
        todayKey={todayKey}
        onClose={() => {
          setPending(null)
          router.refresh()
        }}
        onConfirm={async (appliedOn) => {
          if (!pending) return "Nothing to confirm."
          const r = await moveCard({ id: app.id, stageId: pending.stageId, position: Date.now() / 1000, appliedOn })
          return r.ok ? null : r.error
        }}
      />
    </div>
  )
}

function ArchiveButton({ id, archived }: { id: string; archived: boolean }) {
  const [busy, setBusy] = React.useState(false)
  return (
    <Button
      variant="light"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        const r = await setArchived(id, !archived)
        setBusy(false)
        if (r.ok) toast.success(archived ? "Restored to the board" : "Archived. It no longer shows on the board.")
        else toast.error(r.error)
      }}
    >
      {archived ? <ArchiveRestore /> : <Archive />}
      {archived ? "Restore" : "Archive"}
    </Button>
  )
}

function SnapshotSection({ app, dateFmt }: { app: ApplicationDetail; dateFmt: Intl.DateTimeFormat }) {
  const [editing, setEditing] = React.useState(false)
  const [text, setText] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const latest = app.snapshots[0]
  return (
    <Section
      title="Job Snapshot"
      id="snapshot-heading"
      action={
        !editing ? (
          <Button size="sm" variant="light" onClick={() => setEditing(true)}>
            <Plus /> {latest ? "New version" : "Add posting text"}
          </Button>
        ) : null
      }
    >
      <Card className="flex flex-col gap-3">
        {editing ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={async (e) => {
              e.preventDefault()
              setBusy(true)
              const r = await saveSnapshot(app.id, app.opportunity.id, text)
              setBusy(false)
              if (!r.ok) return toast.error(r.error)
              toast.success(r.unchanged ? "Same text is already saved" : "Snapshot saved")
              setEditing(false)
              setText("")
            }}
          >
            <label htmlFor="snapshot-text" className="text-sm font-medium">
              Posting text
            </label>
            <Textarea id="snapshot-text" rows={10} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={busy || !text.trim()}>
                {busy ? "Saving…" : "Save snapshot"}
              </Button>
              <Button type="button" size="sm" variant="light" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : latest ? (
          <>
            <p className="text-sm text-[var(--text-muted)]">
              Captured {dateFmt.format(new Date(latest.captured_at))}
              {app.snapshots.length > 1 ? ` · ${app.snapshots.length} versions` : ""}
            </p>
            <div className="max-h-[28rem] overflow-y-auto text-md leading-relaxed whitespace-pre-wrap" tabIndex={0} aria-label="Posting text">
              {latest.content_text}
            </div>
          </>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">No copy of the posting yet. Paste it here so it stays even if the page is taken down.</p>
        )}
      </Card>
    </Section>
  )
}

function NotesSection({ id, initial }: { id: string; initial: string }) {
  const [value, setValue] = React.useState(initial)
  const [saved, setSaved] = React.useState(initial)
  const [busy, setBusy] = React.useState(false)
  const dirty = value !== saved
  return (
    <Section title="Notes" id="notes-heading">
      <Card className="flex flex-col gap-3">
        <label htmlFor="app-notes" className="sr-only">
          Notes
        </label>
        <Textarea
          id="app-notes"
          rows={8}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Interview prep, questions to ask, salary research… Markdown is fine."
        />
        <div className="flex items-center gap-3">
          <Button
            size="sm"
            disabled={!dirty || busy}
            onClick={async () => {
              setBusy(true)
              const r = await saveNotes(id, value)
              setBusy(false)
              if (r.ok) {
                setSaved(value)
                toast.success("Notes saved")
              } else toast.error(r.error)
            }}
          >
            {busy ? "Saving…" : "Save notes"}
          </Button>
          <span className="text-sm text-[var(--text-muted)]" aria-live="polite">
            {dirty ? "Unsaved changes" : ""}
          </span>
        </div>
      </Card>
    </Section>
  )
}

const TASK_KIND: Record<string, string> = { todo: "To do", follow_up: "Follow-up", prep: "Prep", deadline: "Deadline" }

function TasksSection({ app, todayKey, dateFmt }: { app: ApplicationDetail; todayKey: string; dateFmt: Intl.DateTimeFormat }) {
  const [title, setTitle] = React.useState("")
  const [kind, setKind] = React.useState("follow_up")
  const [dueOn, setDueOn] = React.useState(addDays(todayKey, 7))
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const open = app.tasks.filter((t) => !t.completed_at)
  const done = app.tasks.length - open.length
  return (
    <Section title="Tasks" id="tasks-heading">
      <Card className="flex flex-col gap-3">
        {open.length ? (
          <ul className="flex flex-col">
            {open.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 border-b border-[var(--divider)] py-2 last:border-b-0">
                <span className="min-w-0">
                  <span className="block truncate text-md">{t.title}</span>
                  <span className="text-sm text-[var(--text-muted)]">
                    {TASK_KIND[t.kind] ?? t.kind}
                    {t.due_at ? ` · ${dateFmt.format(new Date(t.due_at))}` : ""}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">No open tasks.{done ? ` ${done} done.` : ""}</p>
        )}
        <form
          className="flex flex-col gap-2 border-t border-[var(--divider)] pt-3"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setError(null)
            const r = await addApplicationTask({ applicationId: app.id, title, kind: kind as "follow_up", dueOn })
            setBusy(false)
            if (!r.ok) return setError(r.error)
            setTitle("")
            toast.success("Task added")
          }}
        >
          <label htmlFor="app-task-title" className="sr-only">
            New task
          </label>
          <Input id="app-task-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task…" maxLength={300} />
          <div className="flex flex-wrap gap-2">
            <label htmlFor="app-task-kind" className="sr-only">
              Task type
            </label>
            <select id="app-task-kind" className={`${selectClass} w-auto`} value={kind} onChange={(e) => setKind(e.target.value)}>
              {Object.entries(TASK_KIND).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <label htmlFor="app-task-due" className="sr-only">
              Due date
            </label>
            <Input id="app-task-due" type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} className="w-auto" />
            <Button type="submit" variant="light" disabled={busy}>
              <Plus /> Add
            </Button>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-[var(--error-text)]">
              {error}
            </p>
          ) : null}
        </form>
      </Card>
    </Section>
  )
}

function ContactsSection({ app, contacts }: { app: ApplicationDetail; contacts: Props["contacts"] }) {
  const [selected, setSelected] = React.useState("")
  const [role, setRole] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const linked = new Set(app.contacts.map((c) => c.contact_id))
  const available = contacts.filter((c) => !linked.has(c.id))
  return (
    <Section title="People" id="people-heading">
      <Card className="flex flex-col gap-3">
        {app.contacts.length ? (
          <ul className="flex flex-col">
            {app.contacts.map((c) => (
              <li key={c.contact_id} className="flex items-center justify-between gap-3 border-b border-[var(--divider)] py-2 last:border-b-0">
                <span className="min-w-0">
                  <Link href={`/contacts/${c.contact_id}`} className="block truncate text-md underline-offset-4 hover:underline">
                    {c.full_name}
                  </Link>
                  {c.role || c.contact_role ? <span className="text-sm text-[var(--text-muted)]">{c.role ?? c.contact_role}</span> : null}
                </span>
                <Button
                  size="sm"
                  variant="naked"
                  shape="icon"
                  aria-label={`Unlink ${c.full_name}`}
                  onClick={async () => {
                    const r = await detachContact(app.id, c.contact_id)
                    if (!r.ok) toast.error(r.error)
                  }}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">No one linked yet.</p>
        )}
        {available.length ? (
          <form
            className="flex flex-col gap-2 border-t border-[var(--divider)] pt-3"
            onSubmit={async (e) => {
              e.preventDefault()
              if (!selected) return
              setBusy(true)
              const r = await attachContact(app.id, selected, role)
              setBusy(false)
              if (!r.ok) return toast.error(r.error)
              setSelected("")
              setRole("")
            }}
          >
            <label htmlFor="link-contact" className="sr-only">
              Contact
            </label>
            <select id="link-contact" className={selectClass} value={selected} onChange={(e) => setSelected(e.target.value)}>
              <option value="">Choose a contact…</option>
              {available.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name}
                  {c.company ? ` · ${c.company}` : ""}
                </option>
              ))}
            </select>
            <label htmlFor="link-role" className="sr-only">
              Role in this process
            </label>
            <div className="flex gap-2">
              <Input id="link-role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role (e.g. Recruiter)" maxLength={100} className="min-w-0 flex-1" />
              <Button type="submit" variant="light" disabled={busy || !selected}>
                Link
              </Button>
            </div>
          </form>
        ) : (
          <p className="border-t border-[var(--divider)] pt-3 text-sm text-[var(--text-muted)]">
            <Link href="/contacts" className="text-[var(--link)] underline underline-offset-4">
              Add contacts
            </Link>{" "}
            to link them here.
          </p>
        )}
      </Card>
    </Section>
  )
}

const ACTION_LABEL: Record<string, string> = {
  "application.created": "Moved to the Pipeline",
  "application.applied_confirmed": "Application confirmed",
  "application.stage_changed": "Stage changed",
  "application.archived": "Archived",
  "application.restored": "Restored",
  "application.notes_updated": "Notes edited",
  "application.updated": "Details edited",
  "opportunity.created": "Added to the Inbox",
  "opportunity.imported": "Imported",
  "opportunity.dismissed": "Dismissed",
  "opportunity.restored": "Restored to the Inbox",
  "snapshot.captured": "Snapshot saved",
  "contact.linked": "Contact linked",
  "contact.unlinked": "Contact unlinked",
}

function ActivitySection({ events, stages, timeZone }: { events: ApplicationDetail["events"]; stages: Stage[]; timeZone: string }) {
  const names = new Map(stages.map((s) => [s.id, s.name]))
  const fmt = new Intl.DateTimeFormat("en", { timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
  return (
    <Section title="Activity" id="activity-heading">
      <Card>
        {events.length ? (
          <ol className="flex flex-col gap-2">
            {events.map((e) => {
              const to = typeof e.changes.to === "string" ? names.get(e.changes.to) : undefined
              return (
                <li key={e.id} className="flex flex-col">
                  <span className="text-md">
                    {ACTION_LABEL[e.action] ?? e.action}
                    {e.action === "application.stage_changed" && to ? ` to ${to}` : ""}
                    {e.actor_type !== "user" ? (
                      <span className="text-[var(--text-muted)]">
                        {" "}· by {typeof e.changes.grant === "string" ? e.changes.grant : e.actor_type}
                      </span>
                    ) : null}
                  </span>
                  <time dateTime={e.created_at} className="text-sm text-[var(--text-muted)]">
                    {fmt.format(new Date(e.created_at))}
                  </time>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">No activity yet.</p>
        )}
      </Card>
    </Section>
  )
}
