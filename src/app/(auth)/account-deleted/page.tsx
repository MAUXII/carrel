import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = { title: "Account deleted · Carrel" }

export default function AccountDeleted() {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-2xl font-semibold">Your account is deleted</h1>
      <p className="text-md text-[var(--text-secondary-alpha)]">
        Your data was removed from Carrel. Thanks for trying it.
      </p>
      <Link href="/" className="text-md text-[var(--link)] underline underline-offset-4">
        Back to the home page
      </Link>
    </div>
  )
}
