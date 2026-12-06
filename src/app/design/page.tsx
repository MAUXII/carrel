import type { Metadata } from "next"
import { DesignGallery } from "./gallery"

export const metadata: Metadata = { title: "Design system · Carrel" }

export default function DesignPage() {
  return <DesignGallery />
}
