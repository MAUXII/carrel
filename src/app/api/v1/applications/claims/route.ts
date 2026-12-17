import { appliedClaim } from "@/features/agents/schema"
import { agentWrite } from "@/server/agent-http"
import { prepareClaim } from "@/server/services/agents"

/** An assistant says the user applied, with evidence. The claim waits for the user to confirm it. */
export async function POST(request: Request) {
  return agentWrite(request, "application.claim", appliedClaim, { prepare: prepareClaim })
}
