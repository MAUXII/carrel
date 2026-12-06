import { Card } from "@/components/ui/card"
import { PageContainer, PageHeader } from "./page-header"

/** Honest placeholder for sections scheduled in later phases. */
export function NotYet({ title, description, phase }: { title: string; description: string; phase: string }) {
  return (
    <PageContainer>
      <PageHeader title={title} />
      <Card className="flex flex-col gap-1.5 py-8 text-center">
        <p className="text-md font-medium">{description}</p>
        <p className="text-sm text-[var(--text-muted)]">Planned for {phase}. Nothing here yet.</p>
      </Card>
    </PageContainer>
  )
}
