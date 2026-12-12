import { agentJson, toAgentResponse } from "@/server/agent-http"
import { bearerToken, dispatchAgent } from "@/server/services/agents"

/** Interviews, open tasks and deadlines. Meeting links, places and notes stay out. */
export async function GET(request: Request) {
  const token = bearerToken(request.headers.get("authorization"))
  if (!token) return agentJson(401, "unauthorized")
  return toAgentResponse(await dispatchAgent(token, "calendar.list", {}, null))
}
