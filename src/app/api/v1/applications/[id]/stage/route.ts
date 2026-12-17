import { applicationMove } from "@/features/agents/schema"
import { agentWrite } from "@/server/agent-http"

/** An assistant moves an application to another stage. Moving into Applied stays with the user. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return agentWrite(request, "application.move", applicationMove, { params: { application_id: id } })
}
