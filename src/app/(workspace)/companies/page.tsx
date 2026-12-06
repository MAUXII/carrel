import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Plus } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Mascot } from "@/components/mascot/mascot"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { requireUser } from "@/server/auth"
import { listCompanies } from "@/server/services/directory"

export const metadata: Metadata = { title: "Companies · Carrel" }

export default function CompaniesPage() {
  return (
    <PageContainer>
      <PageHeader
        title="Companies"
        description="Employers you are tracking, with their jobs and people."
        actions={
          <Link href="/companies/new" className={buttonVariants()}>
            <Plus /> Add company
          </Link>
        }
      />
      <Suspense fallback={<div aria-busy="true" aria-label="Loading companies" className="h-48 animate-pulse rounded-[var(--r-card)] bg-[var(--opacity-4)] motion-reduce:animate-none" />}>
        <CompaniesContent />
      </Suspense>
    </PageContainer>
  )
}

async function CompaniesContent() {
  await requireUser()
  const companies = await listCompanies()
  if (!companies.length) {
    return (
      <Card className="flex items-center gap-4">
        <Mascot size={40} mood="empty" />
        <div className="flex flex-col gap-0.5">
          <p className="text-md font-medium">No companies yet</p>
          <p className="text-sm text-[var(--text-muted)]">They are created when you add or import jobs, or you can add one now.</p>
        </div>
      </Card>
    )
  }
  return (
    <Card className="p-0">
      <ul className="flex flex-col" aria-label="Companies">
        {companies.map((c) => (
          <li key={c.id} className="border-b border-[var(--divider)] last:border-b-0">
            <Link href={`/companies/${c.id}`} className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 outline-offset-[-2px] hover:bg-[var(--bg-hover)]">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-md font-medium">{c.name}</span>
                {c.domain || c.location || c.industry ? (
                  <span className="truncate text-sm text-[var(--text-muted)]">{[c.domain, c.industry, c.location].filter(Boolean).join(" · ")}</span>
                ) : null}
              </span>
              <span className="text-sm text-[var(--text-muted)] tabular-nums">
                {c.opportunities} {c.opportunities === 1 ? "job" : "jobs"} · {c.contacts} {c.contacts === 1 ? "person" : "people"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
