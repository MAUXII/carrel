import { taskComplete } from "@/features/agents/schema"
import { agentWrite } from "@/server/agent-http"

/** An assistant marks a task done. Repeating it is safe. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return agentWrite(request, "task.complete", taskComplete, { params: { task_id: id } })
}
