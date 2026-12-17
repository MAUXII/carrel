"use client"

import * as React from "react"
import { useFormStatus } from "react-dom"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { DatePicker } from "@/components/ui/date-picker"
import { Select } from "@/components/ui/select"
import { TimeField } from "@/components/ui/time-field"
import { Textarea } from "@/components/ui/textarea"
import { googleCalendarUrl, outlookCalendarUrl } from "@/lib/calendar"
import { saveInterviewOutcome, scheduleInterview, updateInterviewStatus, type InterviewFormState } from "./actions"

const KINDS = [
  ["screen", "Screen"],
  ["technical", "Technical"],
  ["onsite", "Onsite"],
  ["final", "Final"],
  ["other", "Other"],
] as const

export type InterviewRow = {
  id: string
  title: string
  kind: string
  starts_at: string
  ends_at: string
  timezone: string
  location: string | null
  meeting_url: string | null
  status: string
  outcome_md: string | null
  participants: string[]
}

export function InterviewSection({
  applicationId,
  timeZone,
  interviews,
  contacts,
}: {
  applicationId: string
  timeZone: string
  interviews: InterviewRow[]
  contacts: { id: string; full_name: string }[]
}) {
  return (
    <section aria-labelledby="interviews-heading" className="flex flex-col gap-3">
      <h2 id="interviews-heading" className="text-lg font-semibold">Interviews</h2>
      <Card className="flex flex-col gap-4">
        {interviews.length ? (
          <ul className="flex flex-col gap-3">
            {interviews.map((interview) => (
              <InterviewItem key={interview.id} interview={interview} applicationId={applicationId} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">No interviews yet.</p>
        )}
        <ScheduleForm applicationId={applicationId} timeZone={timeZone} contacts={contacts} />
      </Card>
    </section>
  )
}

function InterviewItem({ interview, applicationId }: { interview: InterviewRow; applicationId: string }) {
  const when = new Intl.DateTimeFormat("en", {
    timeZone: interview.timezone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(interview.starts_at))
  const start = new Date(interview.starts_at)
  const end = new Date(interview.ends_at)
  const google = googleCalendarUrl({
    title: interview.title,
    start,
    end,
    details: interview.meeting_url,
    location: interview.location,
  })
  const outlook = outlookCalendarUrl({
    title: interview.title,
    start,
    end,
    details: interview.meeting_url,
    location: interview.location,
  })
  return (
    <li className="flex flex-col gap-2 border-b border-[var(--divider)] pb-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-md font-medium">
          {interview.title}
          <span className="ml-2 text-sm font-normal text-[var(--text-muted)]">{interview.status}</span>
        </p>
        <p className="text-sm text-[var(--text-secondary-alpha)]">{when}</p>
      </div>
      <p className="text-sm text-[var(--text-muted)]">
        {[interview.location, interview.meeting_url, interview.timezone.replaceAll("_", " ")].filter(Boolean).join(" · ")}
      </p>
      {interview.participants.length ? <p className="text-sm">{interview.participants.join(", ")}</p> : null}
      <div className="flex flex-wrap gap-2">
        <a href={google} target="_blank" rel="noopener noreferrer" className="text-sm text-[var(--link)] underline underline-offset-4">
          Google <span className="sr-only">(new tab)</span>
        </a>
        <a href={outlook} target="_blank" rel="noopener noreferrer" className="text-sm text-[var(--link)] underline underline-offset-4">
          Outlook <span className="sr-only">(new tab)</span>
        </a>
        <a href={`/calendar/event/${interview.id}`} className="text-sm text-[var(--link)] underline underline-offset-4">
          .ics
        </a>
        {interview.status === "scheduled" ? (
          <>
            <StatusButton id={interview.id} applicationId={applicationId} status="completed" label="Mark done" />
            <StatusButton id={interview.id} applicationId={applicationId} status="cancelled" label="Cancel" />
          </>
        ) : null}
      </div>
      <OutcomeForm interview={interview} applicationId={applicationId} />
    </li>
  )
}

function OutcomeForm({ interview, applicationId }: { interview: InterviewRow; applicationId: string }) {
  const [state, action] = React.useActionState<InterviewFormState, FormData>(saveInterviewOutcome, {})
  const notesId = `interview-notes-${interview.id}`
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={interview.id} />
      <input type="hidden" name="applicationId" value={applicationId} />
      <label htmlFor={notesId} className="text-sm">Interview notes</label>
      <Textarea id={notesId} name="outcome" rows={3} maxLength={100000} defaultValue={interview.outcome_md ?? ""} placeholder="What happened, what to follow up" />
      {state.message ? <p role="alert" className="text-sm text-[var(--error-text)]">{state.message}</p> : null}
      {state.ok ? <p className="text-sm text-[var(--text-muted)]">Notes saved</p> : null}
      <OutcomeSave />
    </form>
  )
}

function OutcomeSave() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant="light" size="sm" className="self-start" disabled={pending}>
      {pending ? "Saving…" : "Save interview notes"}
    </Button>
  )
}

function StatusButton({ id, applicationId, status, label }: { id: string; applicationId: string; status: string; label: string }) {
  return (
    <form action={updateInterviewStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="status" value={status} />
      <button type="submit" className="text-sm text-[var(--link)] underline underline-offset-4">{label}</button>
    </form>
  )
}

function ScheduleForm({
  applicationId,
  timeZone,
  contacts,
}: {
  applicationId: string
  timeZone: string
  contacts: { id: string; full_name: string }[]
}) {
  const [state, action] = React.useActionState<InterviewFormState, FormData>(scheduleInterview, {})
  const formRef = React.useRef<HTMLFormElement>(null)
  React.useEffect(() => {
    if (state.ok) formRef.current?.reset()
  }, [state])
  return (
    <form ref={formRef} action={action} className="flex flex-col gap-2 border-t border-[var(--divider)] pt-3">
      <input type="hidden" name="applicationId" value={applicationId} />
      <p className="text-sm font-medium">Schedule</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Title
          <Input name="title" required maxLength={200} placeholder="Hiring manager" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Kind
          <Select name="kind" label="Kind" aria-label="Kind" defaultValue="screen" options={KINDS.map(([value, label]) => ({ value, label }))} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Date
          <DatePicker name="date" label="Interview date" aria-label="Date" required />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Time zone
          <Select name="timezone" label="Time zone" aria-label="Time zone" required defaultValue={timeZone} options={zoneOptions(timeZone)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Start
          <TimeField name="start" label="Start" aria-label="Start" required defaultValue="10:00" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          End
          <TimeField name="end" label="End" aria-label="End" required defaultValue="10:45" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Location
          <Input name="location" maxLength={300} placeholder="Optional" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Meeting link
          <Input name="meetingUrl" type="url" inputMode="url" placeholder="https://" maxLength={2048} />
        </label>
      </div>
      {contacts.length ? (
        <label className="flex flex-col gap-1 text-sm">
          Interviewer
          <Select
            name="contactId"
            label="Interviewer"
            aria-label="Interviewer"
            defaultValue=""
            options={[{ value: "", label: "None" }, ...contacts.map((contact) => ({ value: contact.id, label: contact.full_name }))]}
          />
        </label>
      ) : null}
      <label className="flex flex-col gap-1 text-sm">
        Prep checklist
        <Textarea name="prep" rows={3} placeholder={"One item per line\nReview the job snapshot"} />
      </label>
      <p className="text-sm text-[var(--text-muted)]">Each line becomes a prep task due the day before.</p>
      {state.message ? <p role="alert" className="text-sm text-[var(--error-text)]">{state.message}</p> : null}
      <Save />
    </form>
  )
}

function Save() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant="light" className="self-start" disabled={pending}>
      {pending ? "Saving…" : "Add interview"}
    </Button>
  )
}

/** Every IANA zone the browser knows, always including the current one. */
function zoneOptions(current: string) {
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : []
  const list = zones.includes(current) ? zones : [current, ...zones]
  return list.map((z) => ({ value: z, label: z.replaceAll("_", " ") }))
}
