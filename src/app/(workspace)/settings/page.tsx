import type { Metadata } from "next"
import { headers } from "next/headers"
import { Suspense } from "react"
import { Download } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { CSV_ENTITIES } from "@/features/export/format"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { DeleteAccount } from "@/features/account/delete-account"
import { AssistantsCard } from "@/features/agents/assistants-card"
import { FeedCard } from "@/features/calendar/feed-card"
import { ProfileForm } from "@/features/settings/profile-form"
import { env } from "@/lib/env"
import { requireUser } from "@/server/auth"
import { listAgentActivity, listAgentGrants } from "@/server/services/agents"
import { getLiveFeed } from "@/server/services/calendar"
import { getProfile } from "@/server/services/profile"

export const metadata: Metadata = { title: "Settings · Carrel" }

export default function SettingsPage() {
  return (
    <PageContainer>
      <PageHeader title="Settings" />
      <Suspense fallback={<div aria-busy="true" aria-label="Loading settings" className="h-96" />}>
        <SettingsContent />
      </Suspense>
    </PageContainer>
  )
}

async function SettingsContent() {
  const user = await requireUser()
  const [profile, feed, grants, activity] = await Promise.all([
    getProfile(user.id),
    getLiveFeed(),
    listAgentGrants(),
    listAgentActivity(),
  ])
  const timeZones = Intl.supportedValuesOf("timeZone")
  const requestHeaders = await headers()
  const host = requestHeaders.get("host")
  const appUrl = host && (host.startsWith("localhost") || host.endsWith(".local"))
    ? `${requestHeaders.get("x-forwarded-proto") === "https" ? "https" : "http"}://${host}`
    : env.NEXT_PUBLIC_APP_URL

  return (
    <>
      <section aria-labelledby="profile-heading" className="flex flex-col gap-4">
        <h2 id="profile-heading" className="border-b border-[var(--divider)] pb-3 text-xl font-semibold">Profile</h2>
        {profile ? (
          <ProfileForm profile={profile} timeZones={timeZones} />
        ) : (
          <p className="text-md text-[var(--error-text)]">Your profile could not be loaded. Reload the page.</p>
        )}
      </section>
      <section aria-labelledby="account-heading" className="mt-10 flex flex-col gap-4">
        <h2 id="account-heading" className="border-b border-[var(--divider)] pb-3 text-xl font-semibold">Account</h2>
        <Card className="flex flex-col gap-1">
          <CardTitle>Email</CardTitle>
          <CardDescription>{user.email ?? "No email on this account."}</CardDescription>
        </Card>
        <div id="calendar-feed">
          <FeedCard appUrl={appUrl} live={feed} />
        </div>
      </section>
      <section aria-labelledby="assistants-heading" className="mt-10 flex flex-col gap-4">
        <h2 id="assistants-heading" className="border-b border-[var(--divider)] pb-3 text-xl font-semibold">Assistants</h2>
        <AssistantsCard appUrl={appUrl} grants={grants} activity={activity} />
      </section>
      <section aria-labelledby="data-heading" className="mt-10 flex flex-col gap-4">
        <h2 id="data-heading" className="border-b border-[var(--divider)] pb-3 text-xl font-semibold">Your data</h2>
        <Card className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle>Export everything</CardTitle>
            <CardDescription>
              One JSON file with your companies, jobs, contacts, applications, stages and tasks. You can import it into another Carrel workspace.
            </CardDescription>
          </div>
          <a href="/export/carrel.json" download className={buttonVariants({ variant: "light", className: "self-start" })}>
            <Download /> Download JSON
          </a>
        </Card>
        <Card className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle>Spreadsheets</CardTitle>
            <CardDescription>CSV files for Excel, Numbers or Google Sheets, one per list.</CardDescription>
          </div>
          <ul className="flex flex-wrap gap-2">
            {CSV_ENTITIES.map((entity) => (
              <li key={entity}>
                <a href={`/export/${entity}.csv`} download className={buttonVariants({ variant: "light", size: "sm" })}>
                  <Download /> {entity[0].toUpperCase() + entity.slice(1)}
                </a>
              </li>
            ))}
          </ul>
        </Card>
        <DeleteAccount />
      </section>
    </>
  )
}
