import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { MailCheck } from "lucide-react"
import { AuthHeading } from "@/features/auth/auth-heading"

export const metadata: Metadata = { title: "Check your email · Carrel" }

type SearchParams = Promise<{ reason?: string }>

export default function CheckEmailPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <MailCheck className="mb-4 size-8 text-[var(--text-muted)]" aria-hidden="true" />
      <Suspense fallback={<AuthHeading title="Check your email" />}>
        <CheckEmailContent searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function CheckEmailContent({ searchParams }: { searchParams: SearchParams }) {
  const { reason } = await searchParams
  const reset = reason === "reset"
  return (
    <>
      <AuthHeading title="Check your email">
        {reset
          ? "If an account exists for that address, a reset link is on its way."
          : "We sent a confirmation link. Open it on this device to finish creating your account."}
      </AuthHeading>
      <p className="text-sm text-[var(--text-secondary-alpha)]">
        Nothing after a few minutes? Check spam, or{" "}
        <Link href={reset ? "/forgot-password" : "/sign-up"} className="text-[var(--link)] underline underline-offset-4">
          try again
        </Link>
        .
      </p>
    </>
  )
}
