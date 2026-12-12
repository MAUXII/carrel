import { createHash, randomBytes } from "node:crypto"

/** Scopes a grant may carry. Only LIVE_SCOPES have an endpoint in this phase. */
export const AGENT_SCOPES = [
  "profile:read",
  "opportunities:read",
  "opportunities:write",
  "applications:read",
  "applications:write",
  "applications:confirm_applied",
  "calendar:read",
  "contacts:read",
  "contacts:write",
  "documents:read",
  "tasks:write",
] as const

export type AgentScope = (typeof AGENT_SCOPES)[number]

/** Endpoints that exist today. The rest are stored so later calls need no migration. */
export const LIVE_SCOPES = ["opportunities:write", "opportunities:read", "applications:read", "calendar:read", "contacts:read", "profile:read"] as const satisfies readonly AgentScope[]

export const SCOPE_LABEL: Record<(typeof LIVE_SCOPES)[number], string> = {
  "opportunities:write": "Add jobs to your Inbox",
  "opportunities:read": "Read your Inbox",
  "applications:read": "Read your Pipeline",
  "calendar:read": "Read your calendar",
  "contacts:read": "Read your contacts",
  "profile:read": "Read your profile",
}

const SCOPE_SET = new Set<string>(AGENT_SCOPES)

export function isAgentScope(value: string): value is AgentScope {
  return SCOPE_SET.has(value)
}

/** 32 random bytes, base64url, no padding. Same shape as a calendar feed token. */
export function newAgentToken() {
  const token = randomBytes(32).toString("base64url")
  return { token, hash: hashAgentToken(token), prefix: token.slice(0, 8) }
}

export function hashAgentToken(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

export const AGENT_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

/** Stable JSON so key order does not change the idempotency hash. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null"
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(",")}]`
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(",")}}`
}

export function requestHash(value: unknown) {
  return createHash("sha256").update(canonicalJson(value)).digest("hex")
}
