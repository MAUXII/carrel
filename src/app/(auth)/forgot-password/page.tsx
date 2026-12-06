import type { Metadata } from "next"
import Link from "next/link"
import { AuthHeading } from "@/features/auth/auth-heading"
import { ForgotPasswordForm } from "@/features/auth/forms"

export const metadata: Metadata = { title: "Reset password · Carrel" }

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading title="Reset your password">We will email you a link to choose a new one.</AuthHeading>
      <ForgotPasswordForm />
      <p className="mt-6 text-sm">
        <Link href="/sign-in" className="text-[var(--link)] underline-offset-4 hover:underline">Back to sign in</Link>
      </p>
    </>
  )
}
