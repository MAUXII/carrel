import { z } from "zod"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js"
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

  const server = new McpServer({ name: "carrel", version: "0.1.0" })
  server.registerTool(
    "submit_opportunity",
    {
      description: "Add a job to the user's Inbox. It stays there until the user approves it. Send a new idempotency_key for each job, and the same key to retry safely.",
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
    { description: "Read the user's display name, headline and time zone.", inputSchema: {} },
    async () => toolResult(await dispatchAgent(token, "profile.read", {}, null)),
  )
  server.registerTool(
    "list_opportunities",
    { description: "List jobs waiting in the Inbox, newest first. Use this before adding another job with the same link.", inputSchema: {} },
    async () => toolResult(await dispatchAgent(token, "opportunities.list", {}, null)),
  )
  server.registerTool(
    "list_applications",
    { description: "List jobs already in the Pipeline, newest first. Titles, company, stage and link. No notes.", inputSchema: {} },
    async () => toolResult(await dispatchAgent(token, "applications.list", {}, null)),
  )
  server.registerTool(
    "list_calendar",
    { description: "List interviews, open tasks and deadlines in the next 90 days. No meeting links, places or notes.", inputSchema: {} },
    async () => toolResult(await dispatchAgent(token, "calendar.list", {}, null)),
  )
  server.registerTool(
    "list_contacts",
    { description: "List people the user knows, with their role, company and related jobs. No email, phone or notes.", inputSchema: {} },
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
