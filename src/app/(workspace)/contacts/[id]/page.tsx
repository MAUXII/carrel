import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { z } from "zod"
import { Card } from "@/components/ui/card"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { ContactForm } from "@/features/directory/forms"
import { requireUser } from "@/server/auth"
import { getContact, listCompanyOptions } from "@/server/services/directory"

export const metadata: Metadata = { title: "Contact · Carrel" }

export default function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageContainer>
      <Link href="/contacts" className="mb-3 inline-flex text-sm text-[var(--link)] underline-offset-4 hover:underline">
        ← Contacts
      </Link>
      <Suspense fallback={<div aria-busy="true" aria-label="Loading contact" className="h-96 animate-pulse rounded-[var(--r-card)] bg-[var(--opacity-4)] motion-reduce:animate-none" />}>
        <ContactContent params={params} />
      </Suspense>
    </PageContainer>
  )
}

async function ContactContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  await requireUser()
  const [contact, companies] = await Promise.all([getContact(id), listCompanyOptions()])
  if (!contact) notFound()
  return (
    <>
      <PageHeader title={contact.full_name} description={[contact.role, contact.company?.name].filter(Boolean).join(" · ") || undefined} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <ContactForm key={contact.id} contact={contact} companies={companies} />
        </Card>
        <section aria-labelledby="ct-apps" className="flex flex-col gap-3">
          <h2 id="ct-apps" className="text-lg font-semibold">Applications</h2>
          <Card>
            {contact.applications.length ? (
              <ul className="flex flex-col">
                {contact.applications.map((a) => (
                  <li key={a.application_id} className="flex min-h-11 flex-col justify-center border-b border-[var(--divider)] py-2 last:border-b-0">
                    <Link href={`/pipeline/${a.application_id}`} className="truncate text-md underline-offset-4 hover:underline">{a.title}</Link>
                    {a.role ? <span className="text-sm text-[var(--text-muted)]">{a.role}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">Link this person from an application’s People section.</p>
            )}
          </Card>
        </section>
      </div>
    </>
  )
}
