# Assistants

An assistant is a token the user creates in Settings → Assistants. The CRM stays useful with no assistant at all. Carrel does not run a model. The user's own client calls the REST API or the MCP endpoint.

The token is shown once. Only its SHA-256 hash is stored. Revoking it takes effect on the next request. Do not log the token or the `Authorization` header.

## What a token can do today

| Call | Scope | Effect |
|---|---|---|
| `POST /api/v1/opportunities` | `opportunities:write` | Creates an Inbox item (`pending_review`, source `agent`). Never creates an application and never marks Applied. |
| `GET /api/v1/opportunities` | `opportunities:read` | Lists up to 50 Inbox jobs, newest first. Titles, company names and links. No posting text. |
| `GET /api/v1/applications` | `applications:read` | Lists up to 50 Pipeline jobs, newest first. Title, company, stage and link. No notes. |
| `GET /api/v1/calendar` | `calendar:read` | Lists interviews, open tasks and deadlines from the past week through the next 90 days, soonest first, up to 50. No meeting links, places or notes. |
| `GET /api/v1/contacts` | `contacts:read` | Lists up to 50 people, by name. Role, company, relationship and the jobs they are linked to. No email, phone, link or notes. |
| `GET /api/v1/profile` | `profile:read` | Returns display name, headline and time zone. |
| MCP `submit_opportunity` | `opportunities:write` | Same write as the REST call. |
| MCP `list_opportunities` | `opportunities:read` | Same list as the REST call. |
| MCP `list_applications` | `applications:read` | Same Pipeline list as the REST call. |
| MCP `list_calendar` | `calendar:read` | Same calendar list as the REST call. |
| MCP `list_contacts` | `contacts:read` | Same people list as the REST call. |
| MCP `read_profile` | `profile:read` | Same read as the REST call. |

`applications:write`, `applications:confirm_applied`, `contacts:write`, `documents:read` and `tasks:write` can be stored on a grant. They have no endpoint. That is intentional (D-19). Nothing in this API marks a job Applied.

A missing or revoked token is `401`. A live token without the scope is `403`. Writes require an `Idempotency-Key` header (REST) or `idempotency_key` argument (MCP). The same key and the same body return the stored response for 24 hours, with `Idempotent-Replayed: true` on REST. The same key and a different body return `409`. Each grant allows 60 calls per minute; the next one returns `429` and `Retry-After`.

The public body shape is [`/schemas/opportunity-submission.json`](../public/schemas/opportunity-submission.json).

```http
POST /api/v1/opportunities
Authorization: Bearer <token>
Idempotency-Key: 3f1c0a5e-7b14-4e2a-9c0d-1a2b3c4d5e6f
Content-Type: application/json

{"title":"Staff Engineer","company":"Initech","url":"https://initech.example/jobs/7"}
```

## How an assistant learns the workflow

The MCP server sends `instructions` on connect: what each tool does, the workflow for a found job (check Inbox and Pipeline, submit with a key derived from the link, tell the user it waits for review) and the rules (nothing marks Applied, no invented facts, limits, conflicts). `/llms.txt` serves the same text with the endpoints, for assistants that read the site first. Both come from `src/features/agents/guide.ts`; `guide.test.ts` fails when a tool registered in the MCP route is missing there.

MCP is Streamable HTTP at `/api/mcp`, stateless, JSON responses, bearer token. There is no OAuth in this phase. Grok and Claude can use a bearer token or, if a client requires OAuth, the user still has the browser and the JSON import.

## Grok

No template repository is published (D-18). On 2026-12-17 the owner connected a Grok agent to `https://carrel.maumau.dev/api/mcp` with a token: it listed the tools, read the profile and the empty lists, and planned to dedupe by link before submitting. The same job can still be added by hand or by JSON import.

When you try it, point the client at your Carrel origin:

```json
{
  "mcpServers": {
    "carrel": {
      "url": "https://carrel.maumau.dev/api/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

A separate MIT template repository is not part of this phase.

## Identity

Assistant calls do not mint a user JWT (D-07). There is no signing secret in the app environment, and the service-role key is not used. `agent_dispatch()` checks the token hash and writes only that grant's user. Grant management in the browser still goes through RLS.
