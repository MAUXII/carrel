import Link from "next/link"
import { Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Mascot } from "@/components/mascot/mascot"
import { DemoNav } from "@/features/demo/demo-nav"

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-secondary)]">
      <header className="border-b border-[var(--border-card)] bg-[var(--bg-primary)]">
        <div className="mx-auto flex w-full max-w-[64rem] flex-col gap-3 px-5 pt-4 pb-2 md:px-8">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="inline-flex items-center gap-2 rounded-[var(--r)] text-md font-semibold outline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]">
              <Mascot size={28} />
              Carrel
            </Link>
            <Button asChild variant="brand" size="sm">
              <Link href="/sign-up">Create account</Link>
            </Button>
          </div>
          <p className="text-sm text-[var(--text-secondary-alpha)]">
            Demo with fictional people and companies. Nothing here is saved.
          </p>
          <Suspense fallback={<div className="h-9" />}>
            <DemoNav />
          </Suspense>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-[64rem] flex-1 px-5 py-6 md:px-8 md:py-10">
        {children}
      </main>
    </div>
  )
}
