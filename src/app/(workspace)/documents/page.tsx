import type { Metadata } from "next"
import { Suspense } from "react"
import { Card } from "@/components/ui/card"
import { DeleteDocument, UploadForm } from "@/features/documents/document-forms"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { requireUser } from "@/server/auth"
import { listDocuments } from "@/server/services/documents"

export const metadata: Metadata = { title: "Documents · Carrel" }

const KIND: Record<string, string> = {
  resume: "Resume",
  cover_letter: "Cover letter",
  portfolio: "Portfolio",
  other: "Other",
}

export default function Page() {
  return (
    <PageContainer>
      <PageHeader title="Documents" description="Files stay private. Attach one to an application when that is the version you sent." />
      <Suspense fallback={<div aria-busy="true" aria-label="Loading documents" className="h-64" />}>
        <DocumentsContent />
      </Suspense>
    </PageContainer>
  )
}

async function DocumentsContent() {
  await requireUser()
  const documents = await listDocuments()
  return (
    <div className="flex flex-col gap-5">
      <Card>
        <UploadForm />
      </Card>
      <Card>
        {documents.length ? (
          <ul className="flex flex-col">
            {documents.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[var(--divider)] py-3 last:border-b-0">
                <span className="min-w-0">
                  <a href={`/documents/${doc.id}/file`} className="text-md underline-offset-4 hover:underline">{doc.title}</a>
                  <span className="ml-2 text-sm text-[var(--text-muted)]">{KIND[doc.kind] ?? doc.kind}</span>
                </span>
                <DeleteDocument id={doc.id} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">No documents yet.</p>
        )}
      </Card>
    </div>
  )
}
