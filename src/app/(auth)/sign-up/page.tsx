import type { Metadata } from "next"
import Link from "next/link"
import { AuthHeading } from "@/features/auth/auth-heading"
import { SignUpForm } from "@/features/auth/forms"
import { emailSignUpOpen } from "@/lib/env"

export const metadata: Metadata = { title: "Create account · Carrel" }

export default function SignUpPage() {
  return (
    <>
      <AuthHeading title="Create account">Free and open source. Your data stays yours.</AuthHeading>
      <SignUpForm emailOpen={emailSignUpOpen} />
      <p className="mt-5 text-center text-sm text-[var(--text-secondary-alpha)]">
        Already have an account?{" "}
        <Link href="/sign-in" className="text-[var(--link)] underline underline-offset-4">Sign in</Link>
      </p>
    </>
  )
}
