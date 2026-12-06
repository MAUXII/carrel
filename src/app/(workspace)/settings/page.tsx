import type { Metadata } from "next"
import { Suspense } from "react"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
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
          Connections (assistants, calendar feed), export and account deletion arrive in later phases.
        </p>
      </section>
    </>
  )
}
