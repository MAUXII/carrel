import "server-only"
import type { AgentEnvelope } from "@/server/services/agents"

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
