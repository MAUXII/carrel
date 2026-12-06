import type { Metadata } from "next"
import { NotYet } from "@/features/shell/not-yet"

export const metadata: Metadata = { title: "Contacts · Carrel" }

export default function Page() {
  return <NotYet title="Contacts" description="Recruiters, interviewers and referrals." phase="Phase 03" />
}
