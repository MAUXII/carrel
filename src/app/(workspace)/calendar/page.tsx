import type { Metadata } from "next"
import { NotYet } from "@/features/shell/not-yet"

export const metadata: Metadata = { title: "Calendar · Carrel" }

export default function Page() {
  return <NotYet title="Calendar" description="Interviews, follow-ups and deadlines, with a private calendar feed." phase="Phase 04" />
}
