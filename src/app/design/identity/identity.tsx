"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, CalendarCheck, Inbox, PartyPopper, Sun } from "lucide-react"
import { Pebble, type PebbleMood } from "@/components/mascot/pebble"
import { MascotLauncher } from "@/components/mascot/mascot-launcher"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

// Each reaction is paired with the text that states the same fact (honesty rule, docs/IDENTITY.md).
const reactions: Record<PebbleMood, { label: string; fact: string; icon: React.ReactNode }> = {
  idle: { label: "Idle", fact: "2 tasks due today", icon: null },
  interview: { label: "Interview", fact: "Panel interview with Northwind tomorrow at 14:00", icon: <CalendarCheck /> },
  offer: { label: "Offer", fact: "Offer received from Northwind", icon: <PartyPopper /> },
  inbox: { label: "Inbox", fact: "3 from Research Agent in Inbox", icon: <Inbox /> },
  empty: { label: "Empty", fact: "Nothing scheduled today", icon: <Sun /> },
}

export function IdentityExplorations() {
  const [mood, setMood] = React.useState<PebbleMood>("idle")
  const current = reactions[mood]

  return (
    <main className="mx-auto flex w-full max-w-[60rem] flex-col gap-10 px-5 py-10 md:px-8 md:py-14">
      <header className="flex flex-col gap-3">
        <Link href="/design" className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)]">
          <ArrowLeft className="size-4" /> Design system
        </Link>
        <h1 className="text-3xl font-semibold">Pebble</h1>
        <p className="max-w-[38rem] text-md text-[var(--text-secondary-alpha)]">
          Carrel&apos;s mascot: a flat river stone with ink-pill eyes. It is an object, not an assistant. It breathes,
          blinks and follows the pointer, and it reacts only to real events that are also stated in text.
        </p>
      </header>

      <section aria-labelledby="reactions" className="flex flex-col gap-5">
        <h2 id="reactions" className="border-b border-[var(--divider)] pb-4 text-xl font-semibold">Reactions</h2>
        <SegmentedControl
          label="Pebble reaction"
          value={mood}
          onValueChange={setMood}
          className="self-start"
          options={(Object.keys(reactions) as PebbleMood[]).map((value) => ({ value, label: reactions[value].label }))}
        />
        <Card className="flex flex-col items-center gap-5 py-10 sm:flex-row sm:justify-center sm:gap-8">
          <Pebble size={120} mood={mood} />
          <p className="flex items-center gap-2 text-md [&_svg]:size-4 [&_svg]:text-[var(--text-muted)]" aria-live="polite">
            {current.icon}
            {mood === "inbox" ? (
              <>
                <Badge tone="info" variant="outline">Agent</Badge> {current.fact}
              </>
            ) : (
              current.fact
            )}
          </p>
        </Card>
      </section>

      <section aria-labelledby="sizes" className="flex flex-col gap-5">
        <h2 id="sizes" className="border-b border-[var(--divider)] pb-4 text-xl font-semibold">Sizes</h2>
        <div className="flex items-end gap-8">
          {[24, 32, 40, 64].map((s) => (
            <div key={s} className="flex flex-col items-center gap-2">
              <Pebble size={s} />
              <span className="text-xs text-[var(--text-muted)]">{s}px</span>
            </div>
          ))}
        </div>
        <p className="text-sm text-[var(--text-muted)]">
          The launcher (bottom right) opens the quick menu. Reduced motion shows still poses.
        </p>
      </section>

      <MascotLauncher />
    </main>
  )
}
