import type { Metadata } from "next"
import type { ReactNode } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { z } from "zod"
import { PrintButton } from "@/features/interviews/print-button"
import { PageContainer } from "@/features/shell/page-header"
import { requireUser } from "@/server/auth"
import { getApplication } from "@/server/services/pipeline"
import { getProfile } from "@/server/services/profile"

export const metadata: Metadata = { title: "Interview brief · Carrel" }

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageContainer>
      <Suspense fallback={<div aria-busy="true" aria-label="Loading brief" className="h-64" />}>
        <Brief params={params} />
      </Suspense>
    </PageContainer>
  )
}

async function Brief({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const user = await requireUser()
  const [app, profile] = await Promise.all([getApplication(id), getProfile(user.id)])
  if (!app) notFound()
  const timeZone = profile?.timezone ?? "UTC"
  const when = new Intl.DateTimeFormat("en", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
  const o = app.opportunity
  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3 print:block">
        <div>
          <p className="text-sm text-[var(--text-muted)] print:text-black">Interview brief</p>
          <h1 className="text-2xl font-semibold">{o.title}</h1>
          <p className="text-md text-[var(--text-secondary-alpha)]">{o.company?.name ?? "No company"}</p>
        </div>
        <div className="flex gap-3 print:hidden">
          <Link href={`/pipeline/${app.id}`} className="text-sm text-[var(--link)] underline underline-offset-4">Back</Link>
          <PrintButton />
        </div>
      </header>
      <Section title="Facts">
        <dl className="grid gap-2 sm:grid-cols-2">
          {o.location ? <Fact label="Location" value={o.location} /> : null}
          {o.work_mode ? <Fact label="Work mode" value={o.work_mode} /> : null}
          {app.applied_at ? <Fact label="Applied" value={when.format(new Date(app.applied_at))} /> : null}
        </dl>
      </Section>
      <Section title="Interviews">
        {app.interviews.length ? (
          <ul className="flex flex-col gap-2">
            {app.interviews.map((interview) => (
              <li key={interview.id}>
                <p className="font-medium">{interview.title} · {interview.status}</p>
                <p className="text-sm">{when.format(new Date(interview.starts_at))} ({interview.timezone.replaceAll("_", " ")})</p>
                {interview.participants.length ? <p className="text-sm">{interview.participants.join(", ")}</p> : null}
                {interview.location ? <p className="text-sm">{interview.location}</p> : null}
                {interview.meeting_url ? <p className="text-sm break-all">{interview.meeting_url}</p> : null}
                {interview.outcome_md ? <p className="whitespace-pre-wrap text-sm">{interview.outcome_md}</p> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">No interviews scheduled.</p>
        )}
      </Section>
      <Section title="People">
        {app.contacts.length ? (
          <ul>
            {app.contacts.map((contact) => (
              <li key={contact.contact_id}>{contact.full_name}{contact.role ? ` · ${contact.role}` : ""}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">No contacts linked.</p>
        )}
      </Section>
      <Section title="Documents sent">
        {app.documents.length ? (
          <ul>
            {app.documents.map((doc) => (
              <li key={doc.document_id}>{doc.title} · {doc.role.replaceAll("_", " ")}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">No document attached.</p>
        )}
      </Section>
      <Section title="Notes">
        <p className="whitespace-pre-wrap text-sm">{app.notes_md?.trim() || "No notes yet."}</p>
      </Section>
      {app.snapshots[0] ? (
        <Section title="Job snapshot">
          <p className="whitespace-pre-wrap text-sm">{app.snapshots[0].content_text}</p>
        </Section>
      ) : null}
    </article>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="border-b border-[var(--divider)] pb-1 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-[var(--text-muted)]">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
