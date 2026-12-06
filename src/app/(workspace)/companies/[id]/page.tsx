import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { z } from "zod"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { CompanyForm } from "@/features/directory/forms"
import { requireUser } from "@/server/auth"
import { getCompany } from "@/server/services/directory"

export const metadata: Metadata = { title: "Company · Carrel" }

const STATUS: Record<string, string> = { pending_review: "In Inbox", saved: "Saved", dismissed: "Dismissed", converted: "In Pipeline" }

export default function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageContainer>
      <Link href="/companies" className="mb-3 inline-flex text-sm text-[var(--link)] underline-offset-4 hover:underline">
        ← Companies
      </Link>
      <Suspense fallback={<div aria-busy="true" aria-label="Loading company" className="h-96 animate-pulse rounded-[var(--r-card)] bg-[var(--opacity-4)] motion-reduce:animate-none" />}>
        <CompanyContent params={params} />
      </Suspense>
    </PageContainer>
  )
}

async function CompanyContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  await requireUser()
  const company = await getCompany(id)
  if (!company) notFound()
  return (
    <>
      <PageHeader title={company.name} description={company.domain ?? undefined} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CompanyForm key={company.id} company={company} />
        </Card>
        <div className="flex flex-col gap-5">
          <section aria-labelledby="co-jobs" className="flex flex-col gap-3">
            <h2 id="co-jobs" className="text-lg font-semibold">Jobs</h2>
            <Card>
              {company.opportunities.length ? (
                <ul className="flex flex-col">
                  {company.opportunities.map((o) => (
                    <li key={o.id} className="flex min-h-11 items-center justify-between gap-3 border-b border-[var(--divider)] py-2 last:border-b-0">
                      {o.application_id ? (
                        <Link href={`/pipeline/${o.application_id}`} className="truncate text-md underline-offset-4 hover:underline">{o.title}</Link>
                      ) : (
                        <span className="truncate text-md">{o.title}</span>
                      )}
                      <Badge>{STATUS[o.status] ?? o.status}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">No jobs at this company yet.</p>
              )}
            </Card>
          </section>
          <section aria-labelledby="co-people" className="flex flex-col gap-3">
            <h2 id="co-people" className="text-lg font-semibold">People</h2>
            <Card>
              {company.contacts.length ? (
                <ul className="flex flex-col">
                  {company.contacts.map((c) => (
                    <li key={c.id} className="flex min-h-11 flex-col justify-center border-b border-[var(--divider)] py-2 last:border-b-0">
                      <Link href={`/contacts/${c.id}`} className="truncate text-md underline-offset-4 hover:underline">{c.full_name}</Link>
                      {c.role ? <span className="text-sm text-[var(--text-muted)]">{c.role}</span> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">No contacts here yet.</p>
              )}
            </Card>
          </section>
        </div>
      </div>
    </>
  )
}
