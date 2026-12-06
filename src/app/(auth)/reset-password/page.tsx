import type { Metadata } from "next"
import { Suspense } from "react"
import { redirect } from "next/navigation"
import { AuthHeading } from "@/features/auth/auth-heading"
import { ResetPasswordForm } from "@/features/auth/forms"
import { getSessionUser } from "@/lib/supabase/server"

export const metadata: Metadata = { title: "Choose a new password · Carrel" }

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthHeading title="Choose a new password" />}>
      <ResetContent />
    </Suspense>
  )
}

async function ResetContent() {
  // The recovery link signs the user in through /auth/callback before landing here.
  const user = await getSessionUser()
  if (!user) redirect("/sign-in?error=reset_link")
  return (
    <>
      <AuthHeading title="Choose a new password">For {user.email ?? "your account"}.</AuthHeading>
      <ResetPasswordForm />
    </>
  )
}
