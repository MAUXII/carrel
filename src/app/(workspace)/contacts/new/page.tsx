import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Card } from "@/components/ui/card"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { ContactForm } from "@/features/directory/forms"
import { requireUser } from "@/server/auth"
import { listCompanyOptions } from "@/server/services/directory"

export const metadata: Metadata = { title: "Add contact · Carrel" }

export default function NewContactPage() {
  return (
    <PageContainer>
      <Link href="/contacts" className="mb-3 inline-flex text-sm text-[var(--link)] underline-offset-4 hover:underline">
        ← Contacts
      </Link>
      <PageHeader title="Add contact" />
      <Card>
        <Suspense fallback={<div aria-busy="true" aria-label="Loading form" className="h-96" />}>
          <NewContactForm />
        </Suspense>
      </Card>
    </PageContainer>
  )
}

async function NewContactForm() {
  await requireUser()
  return <ContactForm companies={await listCompanyOptions()} />
}
