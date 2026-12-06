import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { ImportFlow } from "@/features/inbox/import-flow"

export const metadata: Metadata = { title: "Import · Inbox · Carrel" }

export default function ImportPage() {
  return (
    <PageContainer>
      <Link href="/inbox" className="mb-3 inline-flex items-center gap-1 text-sm text-[var(--link)] underline-offset-4 hover:underline">
        <ArrowLeft className="size-3.5" aria-hidden="true" /> Inbox
      </Link>
      <PageHeader
        title="Import opportunities"
        description="Bring in jobs, companies and contacts from a JSON file. Duplicates are found before anything is saved."
      />
      <ImportFlow />
    </PageContainer>
  )
}
