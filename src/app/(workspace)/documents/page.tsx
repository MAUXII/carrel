import type { Metadata } from "next"
import { NotYet } from "@/features/shell/not-yet"

export const metadata: Metadata = { title: "Documents · Carrel" }

export default function Page() {
  return <NotYet title="Documents" description="Resumes and cover letters, with the exact version sent." phase="Phase 04" />
}
