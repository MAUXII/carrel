import "server-only"
import type { z } from "zod"
import { bearerToken, dispatchAgent, type AgentEnvelope, type AgentOp } from "@/server/services/agents"

/** JSON response for an assistant call. Never includes a token or a database message. */
export function toAgentResponse(result: AgentEnvelope) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "private, no-store",
  })
  if (result.retry_after) headers.set("retry-after", String(Math.ceil(result.retry_after)))
  if (result.replayed) headers.set("idempotent-replayed", "true")
  const body = result.ok ? (result.body ?? {}) : { error: result.error ?? "unavailable" }
  return new Response(JSON.stringify(body), { status: result.status, headers })
}

export function agentJson(status: number, error: string) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" },
  })
}

/** A usable key, or null so the database can reject it after it has checked the token. */
export function idempotencyKey(request: Request) {
  const raw = request.headers.get("idempotency-key")
  if (!raw || !/^[\x21-\x7e]{1,200}$/.test(raw)) return null
  return raw
}

/** Token from the Authorization header, or the 401 response to send. */
export function requireAgentToken(request: Request): { token: string } | { response: Response } {
  const token = bearerToken(request.headers.get("authorization"))
  return token ? { token } : { response: agentJson(401, "unauthorized") }
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    return null
  }
}

/**
 * One assistant write over REST: token, JSON body checked by `schema`, path params merged in,
 * then agent_dispatch with the Idempotency-Key header. An invalid body is a 400 before the database.
 */
export async function agentWrite<T extends z.ZodType>(
  request: Request,
  op: AgentOp,
  schema: T,
  options: { params?: Record<string, string>; prepare?: (input: z.infer<T>) => Record<string, unknown> | null } = {},
) {
  const auth = requireAgentToken(request)
  if ("response" in auth) return auth.response
  const body = await readJson(request)
  const merged = body && typeof body === "object" && !Array.isArray(body) ? { ...body, ...options.params } : options.params ?? body
  const parsed = schema.safeParse(merged)
  if (!parsed.success) return agentJson(400, "invalid_input")
  const prepared = options.prepare ? options.prepare(parsed.data) : (parsed.data as Record<string, unknown>)
  if (!prepared) return agentJson(400, "invalid_input")
  return toAgentResponse(await dispatchAgent(auth.token, op, prepared, idempotencyKey(request)))
}

/** One assistant read over REST. */
export async function agentRead(request: Request, op: AgentOp) {
  const auth = requireAgentToken(request)
  if ("response" in auth) return auth.response
  return toAgentResponse(await dispatchAgent(auth.token, op, {}, null))
}
