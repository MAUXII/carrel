import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { Upload } from "lucide-react"
import { Card } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { Mascot } from "@/components/mascot/mascot"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { ClaimsList } from "@/features/inbox/claims-list"
import { InboxList } from "@/features/inbox/inbox-list"
import { QuickAddButton } from "@/features/inbox/quick-add-button"
import { requireUser } from "@/server/auth"
import { getProfile } from "@/server/services/profile"
import { listPendingClaims } from "@/server/services/claims"
import { listInbox } from "@/server/services/opportunities"

export const metadata: Metadata = { title: "Inbox · Carrel" }

export default function InboxPage() {
  return (
    <PageContainer>
      <PageHeader
        title="Inbox"
        description="Review jobs you add, import or receive from your assistant."
        actions={
          <>
            <Link href="/inbox/import" className={buttonVariants({ variant: "light" })}>
              <Upload /> Import
            </Link>
            <QuickAddButton />
          </>
        }
      />
      <Suspense fallback={<div aria-busy="true" aria-label="Loading Inbox" className="h-48 animate-pulse rounded-[var(--r-card)] bg-[var(--opacity-4)] motion-reduce:animate-none" />}>
        <InboxContent />
      </Suspense>
    </PageContainer>
  )
}

async function InboxContent() {
  const user = await requireUser()
  const [items, claims, profile] = await Promise.all([listInbox(), listPendingClaims(), getProfile(user.id)])
  const timeZone = profile?.timezone ?? "UTC"
  return (
    <div className="flex flex-col gap-8">
      {claims.length ? (
        <section aria-labelledby="claims-heading" className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="claims-heading" tabIndex={-1} className="text-lg font-semibold outline-none">
              Applied claims <span className="font-normal text-[var(--text-muted)] tabular-nums">{claims.length}</span>
            </h2>
            <p className="text-sm text-[var(--text-muted)]">Your assistant says you applied to these jobs. Check the evidence, then confirm or reject.</p>
          </div>
          <Card>
            <ClaimsList claims={claims} timeZone={timeZone} />
          </Card>
        </section>
      ) : null}
      <section aria-labelledby="inbox-heading" className="flex flex-col gap-3">
        <h2 id="inbox-heading" tabIndex={-1} className="text-lg font-semibold outline-none">
          To review <span className="font-normal text-[var(--text-muted)] tabular-nums">{items.length}</span>
        </h2>
        <Card>
          {items.length ? (
            <InboxList items={items} timeZone={timeZone} />
          ) : (
            <div className="flex items-center gap-4 py-3">
              <Mascot size={40} mood="empty" />
              <div className="flex flex-col gap-0.5">
                <p className="text-md font-medium">Nothing to review</p>
                <p className="text-sm text-[var(--text-muted)]">Add a job you found, or import a JSON file from your assistant.</p>
              </div>
            </div>
          )}
        </Card>
      </section>
    </div>
  )
}
