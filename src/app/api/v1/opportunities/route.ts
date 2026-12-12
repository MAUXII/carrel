import { opportunitySubmission } from "@/features/agents/schema"
import { agentJson, idempotencyKey, toAgentResponse } from "@/server/agent-http"
import { bearerToken, dispatchAgent, prepareOpportunity, type PreparedOpportunity } from "@/server/services/agents"

const EMPTY: PreparedOpportunity = {
  title: "",
  source_url: null,
  source_url_normalized: null,
  company_name: null,
  location: null,
  work_mode: null,
  description: null,
}

/** Jobs waiting in the Inbox. The assistant uses this before sending another one. */
export async function GET(request: Request) {
  const token = bearerToken(request.headers.get("authorization"))
  if (!token) return agentJson(401, "unauthorized")
  return toAgentResponse(await dispatchAgent(token, "opportunities.list", {}, null))
}

/** An assistant submits a job. It always lands in the Inbox for the user to approve. */
export async function POST(request: Request) {
  const token = bearerToken(request.headers.get("authorization"))
  if (!token) return agentJson(401, "unauthorized")

  let json: unknown = null
  try {
    json = await request.json()
  } catch {
    json = null
  }
  const parsed = opportunitySubmission.safeParse(json)
  const prepared = parsed.success ? prepareOpportunity(parsed.data) : null
  const result = await dispatchAgent(token, "opportunity.create", prepared ?? EMPTY, idempotencyKey(request))
  return toAgentResponse(result)
}
