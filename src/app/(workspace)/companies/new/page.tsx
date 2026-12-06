import type { Metadata } from "next"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { CompanyForm } from "@/features/directory/forms"

export const metadata: Metadata = { title: "Add company · Carrel" }

export default function NewCompanyPage() {
  return (
    <PageContainer>
      <Link href="/companies" className="mb-3 inline-flex text-sm text-[var(--link)] underline-offset-4 hover:underline">
        ← Companies
      </Link>
      <PageHeader title="Add company" />
      <Card>
        <CompanyForm />
      </Card>
    </PageContainer>
  )
}
