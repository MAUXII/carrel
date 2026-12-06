import type { Metadata } from "next"
import { NotYet } from "@/features/shell/not-yet"

export const metadata: Metadata = { title: "Pipeline · Carrel" }

export default function Page() {
  return <NotYet title="Pipeline" description="Track every application across your stages." phase="Phase 03" />
}
