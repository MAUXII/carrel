/** Every operation agent_dispatch knows. Keep in step with public.agent_op_spec(). */
export const AGENT_OPS = [
  "opportunity.create",
  "opportunities.list",
  "applications.list",
  "application.move",
  "application.claim",
  "task.create",
  "task.complete",
  "contact.create",
  "contact.update",
  "documents.list",
  "calendar.list",
  "contacts.list",
  "profile.read",
] as const

export type AgentOp = (typeof AGENT_OPS)[number]

/** Writes need an Idempotency-Key; the database replays the stored response for 24h. */
export const WRITE_OPS: ReadonlySet<AgentOp> = new Set<AgentOp>([
  "opportunity.create",
  "application.move",
  "application.claim",
  "task.create",
  "task.complete",
  "contact.create",
  "contact.update",
])
