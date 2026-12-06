import type { Metadata } from "next"
import { NotYet } from "@/features/shell/not-yet"

export const metadata: Metadata = { title: "Inbox · Carrel" }

export default function Page() {
  return <NotYet title="Inbox" description="Review opportunities you add, import or receive from your assistant." phase="Phase 03" />
}
