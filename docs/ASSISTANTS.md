# Assistants

An assistant is a token the user creates in Settings → Assistants. The CRM stays useful with no assistant at all. Carrel does not run a model. The user's own client calls the REST API or the MCP endpoint.

The token is shown once. Only its SHA-256 hash is stored. Revoking it takes effect on the next request. Do not log the token or the `Authorization` header.

## What a token can do today

| Call | Scope | Effect |
|---|---|---|
| `POST /api/v1/opportunities` | `opportunities:write` | Creates an Inbox item (`pending_review`, source `agent`). Never creates an application and never marks Applied. |
| `GET /api/v1/opportunities` | `opportunities:read` | Lists up to 50 Inbox jobs, newest first. Titles, company names and links. No posting text. |
| `GET /api/v1/applications` | `applications:read` | Lists up to 50 Pipeline jobs, newest first. Title, company, stage, link, `opportunity_id` and `claim_pending`. No notes. Also returns the user's stages with their `kind`. |
| `POST /api/v1/applications/{id}/stage` | `applications:write` | Moves a Pipeline job to another stage. Moving into a stage of kind `applied` returns `409 applied_needs_user` unless the user already confirmed that job as Applied. |
| `POST /api/v1/applications/claims` | `applications:confirm_applied` | Files an Applied claim with evidence for an Inbox or Pipeline job (by `opportunity_id` or `url`). Changes nothing until the user confirms it. `409 already_applied` or `409 claim_pending` when it would duplicate. |
| `POST /api/v1/tasks` | `tasks:write` | Adds a task (`todo`, `follow_up`, `prep` or `deadline`), optionally linked to a Pipeline job and due at a time. |
| `POST /api/v1/tasks/{id}/complete` | `tasks:write` | Marks a task done. A second call returns `already_completed`. |
| `POST /api/v1/contacts` | `contacts:write` | Adds a person. The company is reused by name or created. The same email returns `exists` with the existing id. |
| `PATCH /api/v1/contacts/{id}` | `contacts:write` | Updates role, company, email, phone, link, relationship or last contact date. Notes are never read or written. |
| `GET /api/v1/documents` | `documents:read` | Lists up to 50 documents: kind, title, type, size, date and linked jobs. Never the file, its storage path or an external link. |
| `GET /api/v1/calendar` | `calendar:read` | Lists interviews, open tasks and deadlines from the past week through the next 90 days, soonest first, up to 50. No meeting links, places or notes. |
| `GET /api/v1/contacts` | `contacts:read` | Lists up to 50 people, by name. Role, company, relationship and the jobs they are linked to. No email, phone, link or notes. |
| `GET /api/v1/profile` | `profile:read` | Returns display name, headline and time zone. |
| MCP `submit_opportunity` | `opportunities:write` | Same write as the REST call. |
| MCP `list_opportunities` | `opportunities:read` | Same list as the REST call. |
| MCP `list_applications` | `applications:read` | Same Pipeline list as the REST call. |
| MCP `list_calendar` | `calendar:read` | Same calendar list as the REST call. |
| MCP `list_contacts` | `contacts:read` | Same people list as the REST call. |
| MCP `read_profile` | `profile:read` | Same read as the REST call. |
| MCP `move_application`, `claim_applied` | `applications:write`, `applications:confirm_applied` | Same writes as the REST calls. |
| MCP `create_task`, `complete_task` | `tasks:write` | Same writes as the REST calls. |
| MCP `create_contact`, `update_contact` | `contacts:write` | Same writes as the REST calls. |
| MCP `list_documents` | `documents:read` | Same list as the REST call. |

Every agent write is recorded in the job's activity with the assistant's name.

## Applied claims (D-23)

No call marks a job Applied. After the user applies, an assistant that saw the proof (a confirmation email, a confirmation page, an ATS portal) files a claim:

```json
{
  "url": "https://initech.example/jobs/7",
  "applied_at": "2026-12-16T14:05:00-03:00",
  "evidence": {
    "kind": "confirmation_email",
    "observed_at": "2026-12-16T14:20:00-03:00",
    "source": "jobs@initech.example",
    "reference": "REQ-4411",
    "summary": "Thanks for applying to Staff Engineer at Initech."
  }
}
```

`kind` is `confirmation_email`, `confirmation_page`, `ats_portal` or `other`. `source` and `summary` are 1 to 500 characters, `reference` up to 200. `applied_at` cannot be in the future. Claims wait in Inbox → Applied claims, and Today shows how many are pending. The user confirms or rejects them one at a time or in a batch; nothing is selected by default. Confirming moves the job into the first stage of kind `applied`, with the claimed date and the evidence, as confirmed by the user. A claim whose job was deleted, or a user with no Applied stage, is skipped with the reason shown.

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

The MCP server sends `instructions` on connect: what each tool does, the workflow for a found job (check Inbox and Pipeline, submit with a key derived from the link, tell the user it waits for review) and the rules (only the user confirms Applied, file a claim with real evidence, no invented facts, limits, conflicts). `/llms.txt` serves the same text with the endpoints, for assistants that read the site first. Both come from `src/features/agents/guide.ts`; `guide.test.ts` fails when a tool registered in the MCP route is missing there.

MCP is Streamable HTTP at `/api/mcp`, stateless, JSON responses, bearer token. There is no OAuth in this phase. Grok and Claude can use a bearer token or, if a client requires OAuth, the user still has the browser and the JSON import.

## Grok

No template repository is published (D-18). On 2026-12-17 a real MCP client connected to `https://carrel.maumau.dev/api/mcp` with a token: it listed the tools, read the profile and the empty lists, and planned to dedupe by link before submitting. The same job can still be added by hand or by JSON import.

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
