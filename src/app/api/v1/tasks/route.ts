import { taskCreate } from "@/features/agents/schema"
import { agentWrite } from "@/server/agent-http"

/** An assistant adds a task or follow-up. */
export async function POST(request: Request) {
  return agentWrite(request, "task.create", taskCreate)
}
