import { z } from "zod"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js"
import { MCP_INSTRUCTIONS, MCP_TOOLS } from "@/features/agents/guide"
import { opportunitySubmission } from "@/features/agents/schema"
import { agentJson } from "@/server/agent-http"
import { bearerToken, dispatchAgent, prepareOpportunity, type AgentEnvelope, type PreparedOpportunity } from "@/server/services/agents"

const EMPTY: PreparedOpportunity = {
  title: "",
  source_url: null,
  source_url_normalized: null,
  company_name: null,
  location: null,
  work_mode: null,
  description: null,
}

const submitArgs = opportunitySubmission.extend({
  idempotency_key: z.string(),
})

function toolResult(result: AgentEnvelope) {
  if (!result.ok) {
    return { isError: true as const, content: [{ type: "text" as const, text: result.error ?? "unavailable" }] }
  }
  return { content: [{ type: "text" as const, text: JSON.stringify(result.body ?? {}) }] }
}

/** Streamable HTTP MCP. The bearer token is the same secret as the REST API. Stateless: one server per request. */
async function handle(request: Request) {
  const token = bearerToken(request.headers.get("authorization"))
  if (!token) return agentJson(401, "unauthorized")

  const server = new McpServer({ name: "carrel", version: "0.1.0" }, { instructions: MCP_INSTRUCTIONS })
  server.registerTool(
    "submit_opportunity",
    {
      description: MCP_TOOLS.submit_opportunity.description,
      inputSchema: {
        title: z.string(),
        url: z.string().optional(),
        company: z.string().optional(),
        location: z.string().optional(),
        work_mode: z.enum(["onsite", "hybrid", "remote"]).optional(),
        description: z.string().optional(),
        idempotency_key: z.string(),
      },
    },
    async (args) => {
      const parsed = submitArgs.safeParse(args)
      const key = parsed.success && /^[\x21-\x7e]{1,200}$/.test(parsed.data.idempotency_key) ? parsed.data.idempotency_key : null
      const prepared = parsed.success ? prepareOpportunity(parsed.data) : null
      return toolResult(await dispatchAgent(token, "opportunity.create", prepared ?? EMPTY, key))
    },
  )
  server.registerTool(
    "read_profile",
    { description: MCP_TOOLS.read_profile.description, inputSchema: {} },
    async () => toolResult(await dispatchAgent(token, "profile.read", {}, null)),
  )
  server.registerTool(
    "list_opportunities",
    { description: MCP_TOOLS.list_opportunities.description, inputSchema: {} },
    async () => toolResult(await dispatchAgent(token, "opportunities.list", {}, null)),
  )
  server.registerTool(
    "list_applications",
    { description: MCP_TOOLS.list_applications.description, inputSchema: {} },
    async () => toolResult(await dispatchAgent(token, "applications.list", {}, null)),
  )
  server.registerTool(
    "list_calendar",
    { description: MCP_TOOLS.list_calendar.description, inputSchema: {} },
    async () => toolResult(await dispatchAgent(token, "calendar.list", {}, null)),
  )
  server.registerTool(
    "list_contacts",
    { description: MCP_TOOLS.list_contacts.description, inputSchema: {} },
    async () => toolResult(await dispatchAgent(token, "contacts.list", {}, null)),
  )

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  await server.connect(transport)
  return transport.handleRequest(request)
}

export const GET = handle
export const POST = handle
export const DELETE = handle
