import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Plus } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Pebble } from "@/components/mascot/pebble"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { requireUser } from "@/server/auth"
import { listContacts } from "@/server/services/directory"

export const metadata: Metadata = { title: "Contacts · Carrel" }

export default function ContactsPage() {
  return (
    <PageContainer>
      <PageHeader
        title="Contacts"
        description="Recruiters, hiring managers and people who can refer you."
        actions={
          <Link href="/contacts/new" className={buttonVariants()}>
            <Plus /> Add contact
          </Link>
        }
      />
      <Suspense fallback={<div aria-busy="true" aria-label="Loading contacts" className="h-48 animate-pulse rounded-[var(--r-card)] bg-[var(--opacity-4)] motion-reduce:animate-none" />}>
        <ContactsContent />
      </Suspense>
    </PageContainer>
  )
}

async function ContactsContent() {
  await requireUser()
  const contacts = await listContacts()
  if (!contacts.length) {
    return (
      <Card className="flex items-center gap-4">
        <Pebble size={40} mood="empty" />
        <div className="flex flex-col gap-0.5">
          <p className="text-md font-medium">No contacts yet</p>
          <p className="text-sm text-[var(--text-muted)]">Add the people you meet during your search, or import them from a JSON file.</p>
        </div>
      </Card>
    )
  }
  return (
    <Card className="p-0">
      <ul className="flex flex-col" aria-label="Contacts">
        {contacts.map((c) => (
          <li key={c.id} className="border-b border-[var(--divider)] last:border-b-0">
            <Link href={`/contacts/${c.id}`} className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 outline-offset-[-2px] hover:bg-[var(--bg-hover)]">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-md font-medium">{c.full_name}</span>
                {c.role || c.company ? (
                  <span className="truncate text-sm text-[var(--text-muted)]">{[c.role, c.company?.name].filter(Boolean).join(" · ")}</span>
                ) : null}
              </span>
              {c.email ? <span className="truncate text-sm text-[var(--text-muted)]">{c.email}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
