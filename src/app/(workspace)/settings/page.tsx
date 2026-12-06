import type { Metadata } from "next"
import { Suspense } from "react"
import { Download } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { CSV_ENTITIES } from "@/features/export/format"
import { PageContainer, PageHeader } from "@/features/shell/page-header"
import { ProfileForm } from "@/features/settings/profile-form"
import { requireUser } from "@/server/auth"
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
  const profile = await getProfile(user.id)
  const timeZones = Intl.supportedValuesOf("timeZone")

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
        <p className="text-sm text-[var(--text-muted)]">
          Connections (assistants, calendar feed) and account deletion arrive in later phases.
        </p>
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
      </section>
    </>
  )
}
