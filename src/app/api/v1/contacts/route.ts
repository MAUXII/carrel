import { agentJson, toAgentResponse } from "@/server/agent-http"
import { bearerToken, dispatchAgent } from "@/server/services/agents"

/** People in the workspace. Email, phone, links and notes stay out. */
export async function GET(request: Request) {
  const token = bearerToken(request.headers.get("authorization"))
  if (!token) return agentJson(401, "unauthorized")
  return toAgentResponse(await dispatchAgent(token, "contacts.list", {}, null))
}
