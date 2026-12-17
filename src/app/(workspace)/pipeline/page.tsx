import type { Metadata } from "next"
import { Suspense } from "react"
import { Card } from "@/components/ui/card"
import { Mascot } from "@/components/mascot/mascot"
import { PageHeader } from "@/features/shell/page-header"
import { PipelineView } from "@/features/pipeline/pipeline-view"
import { QuickAddButton } from "@/features/inbox/quick-add-button"
import { zonedDateKey } from "@/lib/dates"
import { requireUser } from "@/server/auth"
import { getProfile } from "@/server/services/profile"
import { listBoard } from "@/server/services/pipeline"

export const metadata: Metadata = { title: "Pipeline · Carrel" }

export default function PipelinePage() {
  return (
    <div className="mx-auto w-full max-w-[100rem] px-5 py-6 md:px-8 md:py-10">
      <PageHeader title="Pipeline" description="Every application, from interest to offer." />
      <Suspense fallback={<div aria-busy="true" aria-label="Loading Pipeline" className="h-[60vh] animate-pulse rounded-[var(--r-card)] bg-[var(--opacity-4)] motion-reduce:animate-none" />}>
        <PipelineContent />
      </Suspense>
    </div>
  )
}

async function PipelineContent() {
  const user = await requireUser()
  const [{ stages, cards }, profile] = await Promise.all([listBoard(), getProfile(user.id)])
  const timeZone = profile?.timezone ?? "UTC"
  if (!cards.length) {
    return (
      <div className="flex flex-col gap-4">
        <Card className="flex flex-wrap items-center gap-4">
          <Mascot size={40} mood="empty" />
          <div className="flex min-w-0 flex-1 basis-[14rem] flex-col gap-0.5">
            <p className="text-md font-medium">No applications yet</p>
            <p className="text-sm text-[var(--text-muted)]">Move a job from your Inbox, or add one now and move it from there.</p>
          </div>
          <QuickAddButton variant="light" />
        </Card>
        <PipelineView stages={stages} cards={cards} todayKey={zonedDateKey(new Date(), timeZone)} timeZone={timeZone} />
      </div>
    )
  }
  return <PipelineView stages={stages} cards={cards} todayKey={zonedDateKey(new Date(), timeZone)} timeZone={timeZone} />
}
