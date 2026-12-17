import { agentRead } from "@/server/agent-http"

/** Document titles and types. Files and links never reach an assistant. */
export async function GET(request: Request) {
  return agentRead(request, "documents.list")
}
