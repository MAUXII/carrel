import { contactUpdate } from "@/features/agents/schema"
import { agentWrite } from "@/server/agent-http"

/** An assistant changes the fields it sends. Notes stay with the user. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return agentWrite(request, "contact.update", contactUpdate, { params: { contact_id: id } })
}
