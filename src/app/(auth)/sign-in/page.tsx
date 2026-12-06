import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { AuthHeading } from "@/features/auth/auth-heading"
import { SignInForm } from "@/features/auth/forms"
import { safeNext } from "@/features/auth/schemas"

export const metadata: Metadata = { title: "Sign in · Carrel" }

const ERRORS: Record<string, string> = {
  link: "That link is invalid or expired. Sign in, or request a new link.",
  reset_link: "That reset link is invalid or expired. Request a new one.",
  github: "Could not start GitHub sign-in. Try again.",
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export default function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <AuthHeading title="Sign in">Your job search, in one private workspace.</AuthHeading>
      <Suspense fallback={<SignInForm />}>
        <SignInWithParams searchParams={searchParams} />
      </Suspense>
      <p className="mt-5 text-center text-sm text-[var(--text-secondary-alpha)]">
        New to Carrel?{" "}
        <Link href="/sign-up" className="text-[var(--link)] underline underline-offset-4">Create an account</Link>
      </p>
    </>
  )
}

async function SignInWithParams({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const code = typeof params.error === "string" ? params.error : undefined
  const error = code ? ERRORS[code] : undefined
  return (
    <>
      {error ? (
        <p role="alert" className="mb-5 text-sm text-[var(--error-text)]">{error}</p>
      ) : null}
      <SignInForm next={safeNext(params.next)} />
    </>
  )
}
