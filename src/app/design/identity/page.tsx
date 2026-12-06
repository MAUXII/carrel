import type { Metadata } from "next"
import { IdentityExplorations } from "./identity"

export const metadata: Metadata = { title: "Mascot · Carrel" }

export default function IdentityPage() {
  return <IdentityExplorations />
}
