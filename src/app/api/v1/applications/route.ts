import { agentJson, toAgentResponse } from "@/server/agent-http"
import { bearerToken, dispatchAgent } from "@/server/services/agents"

/** Jobs already in the Pipeline. The assistant uses this to avoid sending one again. */
export async function GET(request: Request) {
  const token = bearerToken(request.headers.get("authorization"))
  if (!token) return agentJson(401, "unauthorized")
  return toAgentResponse(await dispatchAgent(token, "applications.list", {}, null))
}
