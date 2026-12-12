import type { Metadata } from "next"
import { PageHeader } from "@/features/shell/page-header"
import { DemoInbox } from "@/features/demo/demo-inbox"
import { inbox } from "@/features/demo/data"

export const metadata: Metadata = { title: "Demo · Inbox · Carrel" }

export default function DemoInboxPage() {
  return (
    <>
      <PageHeader title="Inbox" description="Jobs you add, import or receive from your own assistant wait here until you decide." />
      <DemoInbox items={inbox} />
    </>
  )
}
