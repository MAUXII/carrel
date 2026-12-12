import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { z } from "zod"
import { PageContainer } from "@/features/shell/page-header"
import { ApplicationWorkspace } from "@/features/pipeline/workspace"
import { zonedDateKey } from "@/lib/dates"
import { requireUser } from "@/server/auth"
import { listContactOptions } from "@/server/services/directory"
import { listDocuments } from "@/server/services/documents"
import { getProfile } from "@/server/services/profile"
import { getApplication, listStages } from "@/server/services/pipeline"

export const metadata: Metadata = { title: "Application · Carrel" }

export default function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageContainer>
      <Suspense fallback={<div aria-busy="true" aria-label="Loading application" className="h-96 animate-pulse rounded-[var(--r-card)] bg-[var(--opacity-4)] motion-reduce:animate-none" />}>
        <ApplicationContent params={params} />
      </Suspense>
    </PageContainer>
  )
}

async function ApplicationContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const user = await requireUser()
  const [app, stages, contacts, profile, documents] = await Promise.all([
    getApplication(id),
    listStages(),
    listContactOptions(),
    getProfile(user.id),
    listDocuments(),
  ])
  if (!app) notFound()
  const timeZone = profile?.timezone ?? "UTC"
  return (
    <ApplicationWorkspace
      app={app}
      stages={stages}
      contacts={contacts}
      todayKey={zonedDateKey(new Date(), timeZone)}
      timeZone={timeZone}
      library={documents.map((doc) => ({ id: doc.id, title: doc.title }))}
    />
  )
}
