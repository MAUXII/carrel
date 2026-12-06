import type { Metadata } from "next"
import { NotYet } from "@/features/shell/not-yet"

export const metadata: Metadata = { title: "Companies · Carrel" }

export default function Page() {
  return <NotYet title="Companies" description="Companies you are watching or applying to." phase="Phase 03" />
}
