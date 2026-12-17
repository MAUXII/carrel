/**
 * What an assistant reads before it acts: the MCP `instructions` and `/llms.txt`.
 * One source, so the two never drift. `guide.test.ts` fails if a tool registered in
 * `src/app/api/mcp/route.ts` is missing here.
 */

export const MCP_TOOLS = {
  read_profile: {
    scope: "profile:read",
    description: "Read the user's display name, headline and time zone.",
  },
  list_opportunities: {
    scope: "opportunities:read",
    description: "List jobs waiting in the Inbox, newest first. Use this before adding another job with the same link.",
  },
  list_applications: {
    scope: "applications:read",
    description: "List jobs already in the Pipeline, newest first. Titles, company, stage and link. No notes.",
  },
  list_calendar: {
    scope: "calendar:read",
    description: "List interviews, open tasks and deadlines in the next 90 days. No meeting links, places or notes.",
  },
  list_contacts: {
    scope: "contacts:read",
    description: "List people the user knows, with their role, company and related jobs. No email, phone or notes.",
  },
  submit_opportunity: {
    scope: "opportunities:write",
    description:
      "Add a job to the user's Inbox. It stays there until the user approves it. Send a new idempotency_key for each job, and the same key to retry safely.",
  },
} as const

export type McpToolName = keyof typeof MCP_TOOLS

const toolLines = (Object.keys(MCP_TOOLS) as McpToolName[])
  .map((name) => `- \`${name}\` (${MCP_TOOLS[name].scope}): ${MCP_TOOLS[name].description}`)
  .join("\n")

/** Sent as the MCP server `instructions`. Plain rules, no marketing. */
export const MCP_INSTRUCTIONS = `Carrel is the user's personal job-search CRM. You work for that one user, with a token they created in Settings > Assistants.

What you can do:
${toolLines}

A call without the token's scope fails with "forbidden". Ask the user to add the scope; do not work around it.

Workflow for a job you found:
1. Call list_opportunities and list_applications. If the same link (ignore tracking parameters) or the same title at the same company is already there, do not add it again.
2. Call submit_opportunity with the title, the link, the company and, if you have it, the posting text in description. Use an idempotency_key derived from the link, so a retry or a second run cannot create a duplicate.
3. Tell the user the job is waiting in their Inbox. The user reviews it and decides whether it moves to the Pipeline.

Rules:
- Nothing you do marks a job as Applied, moves a Pipeline stage, creates tasks or edits contacts. Those stay with the user in the app. Never tell the user a job is applied in Carrel.
- Do not invent facts. Send only what the posting or the user said.
- Lists return at most 50 items, newest first. Each token allows 60 calls per minute; on "rate_limited", wait and retry with the same idempotency_key.
- The same idempotency_key with a different body fails with "idempotency_conflict". Use a new key only for a different job.
- Do not import a history of old jobs unless the user asks: each one lands in the Inbox as new.

More: /llms.txt on this site, and docs/ASSISTANTS.md in https://github.com/MAUXII/carrel.`

/** Body of `/llms.txt` (llmstxt.org format). `origin` is the site URL, without a trailing slash. */
export function llmsTxt(origin: string) {
  return `# Carrel

> Open-source personal career CRM. One person tracks jobs, applications, interviews, contacts and documents. Fully useful without AI; an assistant the user connects can read the workspace and add jobs to the Inbox for review.

## For assistants

- MCP endpoint: ${origin}/api/mcp (Streamable HTTP, stateless, JSON responses). Header: \`Authorization: Bearer <token>\`. The user creates the token in Settings > Assistants; it is shown once.
- REST API: ${origin}/api/v1 (same token, same scopes). Writes need an \`Idempotency-Key\` header.
- Body schema for a new job: ${origin}/schemas/opportunity-submission.json

${MCP_INSTRUCTIONS}

## Links

- [Demo with fictional data](${origin}/demo): no account needed
- [Assistant guide](https://github.com/MAUXII/carrel/blob/main/docs/ASSISTANTS.md)
- [Source code](https://github.com/MAUXII/carrel)
`
}
