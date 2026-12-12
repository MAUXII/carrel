import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Mascot } from "@/components/mascot/mascot"

export const metadata: Metadata = {
  title: "Carrel · A calm place for your job search",
  description: "Carrel is an open-source career CRM: save jobs, track applications, plan interviews and keep the people you meet in one place.",
}

const points = [
  {
    title: "One Inbox for every job",
    body: "Save a posting with Quick Add, import a JSON file, or let your own assistant send one. Duplicate links are caught. The posting text is kept even if the page goes away.",
  },
  {
    title: "A Pipeline you can trust",
    body: "Move applications by drag and drop or by keyboard. Carrel never marks a job as applied until you confirm the date, then offers a follow-up.",
  },
  {
    title: "Interviews in your own calendar",
    body: "Interviews, tasks and deadlines share one agenda. A private feed adds them to the calendar you already use, and you can revoke it at any time.",
  },
  {
    title: "Your data, your assistant",
    body: "Export everything as JSON or CSV. Connect an assistant you already use through REST or MCP, with tokens you scope and revoke. Carrel runs no AI of its own.",
  },
]

export default function Landing() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-[64rem] items-center justify-between gap-3 px-5 py-5 md:px-8">
        <Link href="/" className="inline-flex items-center gap-2 rounded-[var(--r)] text-md font-semibold outline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]">
          <Mascot size={28} />
          Carrel
        </Link>
        <nav aria-label="Account" className="flex items-center gap-2">
          <Button asChild variant="naked" size="sm">
            <Link href="/sign-in">Sign in</Link>
          </Button>
          <Button asChild variant="light" size="sm">
            <Link href="/sign-up">Create account</Link>
          </Button>
        </nav>
      </header>

      <main id="main" className="mx-auto flex w-full max-w-[64rem] flex-1 flex-col gap-16 px-5 pt-[10vh] pb-20 md:px-8">
        <section aria-labelledby="hero" className="flex max-w-[40rem] flex-col items-start gap-5">
          <Mascot size={64} />
          <h1 id="hero" className="text-3xl leading-tight font-semibold text-balance md:text-4xl">
            A calm place for your job search.
          </h1>
          <p className="text-lg text-[var(--text-secondary-alpha)] text-pretty">
            Carrel is an open-source career CRM. Save jobs, track applications, plan interviews and keep the people you meet in one place. It works fully by hand.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild variant="brand" size="lg">
              <Link href="/sign-up">Create your workspace</Link>
            </Button>
            <Button asChild variant="light" size="lg">
              <Link href="/demo">Try the demo</Link>
            </Button>
          </div>
        </section>

        <section aria-labelledby="what" className="flex flex-col gap-6">
          <h2 id="what" className="text-xl font-semibold">
            What you get
          </h2>
          <dl className="grid gap-x-10 gap-y-8 md:grid-cols-2">
            {points.map((p) => (
              <div key={p.title} className="flex flex-col gap-1.5 border-t border-[var(--border-card)] pt-4">
                <dt className="text-md font-semibold">{p.title}</dt>
                <dd className="text-md text-[var(--text-secondary-alpha)]">{p.body}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t border-[var(--border-card)]">
        <div className="mx-auto flex w-full max-w-[64rem] flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-[var(--text-secondary-alpha)] md:px-8">
          <span>Carrel is free software under the AGPL-3.0 license. You can host it yourself.</span>
          <span className="flex gap-4">
            <Link href="/demo" className="underline underline-offset-4 hover:text-[var(--text-primary)]">
              Demo
            </Link>
            <Link href="/sign-in" className="underline underline-offset-4 hover:text-[var(--text-primary)]">
              Sign in
            </Link>
          </span>
        </div>
      </footer>
    </div>
  )
}
