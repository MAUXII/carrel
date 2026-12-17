import { z } from "zod"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js"
import { MCP_INSTRUCTIONS, MCP_TOOLS } from "@/features/agents/guide"
import {
  applicationMove,
  appliedClaim,
  contactCreate,
  contactUpdate,
  opportunitySubmission,
  taskComplete,
  taskCreate,
} from "@/features/agents/schema"
import { agentJson } from "@/server/agent-http"
import {
  bearerToken,
  dispatchAgent,
  prepareClaim,
  prepareOpportunity,
  type AgentEnvelope,
  type AgentOp,
  type PreparedOpportunity,
} from "@/server/services/agents"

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

const KEY = /^[\x21-\x7e]{1,200}$/
const idempotency_key = z.string().describe("New for each change; the same key retries safely.")
const evidenceShape = z.object({
  kind: z.enum(["confirmation_email", "confirmation_page", "ats_portal", "other"]),
  observed_at: z.string().describe("ISO 8601 time you saw the evidence."),
  source: z.string().describe("Sender address or page URL."),
  reference: z.string().optional().describe("Message id or application id, if any."),
  summary: z.string().describe("One or two sentences of what you saw. Max 500 characters."),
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

  /** Checks args with the REST schema, then sends one write with the tool's idempotency_key. */
  async function write<T extends z.ZodType>(
    op: AgentOp,
    schema: T,
    args: Record<string, unknown>,
    prepare?: (input: z.infer<T>) => Record<string, unknown> | null,
  ) {
    const { idempotency_key: rawKey, ...rest } = args
    const key = typeof rawKey === "string" && KEY.test(rawKey) ? rawKey : null
    const parsed = schema.safeParse(rest)
    if (!parsed.success) return toolResult({ ok: false, status: 400, error: "invalid_input" })
    const prepared = prepare ? prepare(parsed.data) : (parsed.data as Record<string, unknown>)
    if (!prepared) return toolResult({ ok: false, status: 400, error: "invalid_input" })
    return toolResult(await dispatchAgent(token!, op, prepared, key))
  }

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

  server.registerTool(
    "move_application",
    {
      description: MCP_TOOLS.move_application.description,
      inputSchema: { application_id: z.string(), stage_id: z.string(), idempotency_key },
    },
    async (args) => write("application.move", applicationMove, args),
  )
  server.registerTool(
    "claim_applied",
    {
      description: MCP_TOOLS.claim_applied.description,
      inputSchema: {
        opportunity_id: z.string().optional(),
        url: z.string().optional(),
        applied_at: z.string().describe("ISO 8601 time the user applied."),
        evidence: evidenceShape,
        idempotency_key,
      },
    },
    async (args) => write("application.claim", appliedClaim, args, prepareClaim),
  )
  server.registerTool(
    "create_task",
    {
      description: MCP_TOOLS.create_task.description,
      inputSchema: {
        title: z.string(),
        kind: z.enum(["todo", "follow_up", "prep", "deadline"]).optional(),
        application_id: z.string().optional(),
        due_at: z.string().optional().describe("ISO 8601 with offset."),
        all_day: z.boolean().optional(),
        idempotency_key,
      },
    },
    async (args) => write("task.create", taskCreate, args),
  )
  server.registerTool(
    "complete_task",
    { description: MCP_TOOLS.complete_task.description, inputSchema: { task_id: z.string(), idempotency_key } },
    async (args) => write("task.complete", taskComplete, args),
  )
  server.registerTool(
    "create_contact",
    {
      description: MCP_TOOLS.create_contact.description,
      inputSchema: {
        full_name: z.string(),
        role: z.string().optional(),
        company: z.string().optional(),
        email: z.string().optional(),
        phone: z.string().optional(),
        linkedin_url: z.string().optional(),
        relationship: z.string().optional(),
        idempotency_key,
      },
    },
    async (args) => write("contact.create", contactCreate, args),
  )
  server.registerTool(
    "update_contact",
    {
      description: MCP_TOOLS.update_contact.description,
      inputSchema: {
        contact_id: z.string(),
        role: z.string().nullable().optional(),
        company: z.string().nullable().optional(),
        email: z.string().nullable().optional(),
        phone: z.string().nullable().optional(),
        linkedin_url: z.string().nullable().optional(),
        relationship: z.string().nullable().optional(),
        last_contacted_at: z.string().nullable().optional(),
        idempotency_key,
      },
    },
    async (args) => write("contact.update", contactUpdate, args),
  )
  server.registerTool(
    "list_documents",
    { description: MCP_TOOLS.list_documents.description, inputSchema: {} },
    async () => toolResult(await dispatchAgent(token, "documents.list", {}, null)),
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
