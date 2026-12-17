# Architecture

Status: Phase 00 proposal. Nothing is implemented yet.

## 1. Principles
- One Next.js application. No microservices.
- One shared service layer used by UI (server actions), REST and MCP. Validation, authorization, idempotency and audit happen there once.
- Postgres is the source of truth; RLS is the last line of tenant isolation, not the only one.
- Internal calendar is the source of truth; external calendars only subscribe.
- No background AI workers, no hosted inference.

## 2. Verified stack (npm, 2026-12-03)
| Package | Version | License | Notes |
|---|---|---|---|
| next | 16.5.0 | MIT | App Router |
| react | 19.3.1 | MIT | |
| tailwindcss | 4.3.5 | MIT | |
| shadcn (CLI) | 4.24.0 | MIT | copies source, not a runtime dependency |
| zod | 4.6.7 | MIT | |
| motion | 14.14.0 | MIT | |
| lucide-react | 1.87.0 | ISC | |
| @dnd-kit/core / @dnd-kit/react | 6.3.1 / 0.5.3 | MIT | choose in Phase 03 (`react` package is pre-1.0) |
| @supabase/supabase-js / @supabase/ssr | 2.120.0 / 0.12.7 | MIT | |
| @modelcontextprotocol/sdk | 1.32.2 | MIT | Streamable HTTP server |
| vitest | 5.1.2 | MIT | |
| @playwright/test | 1.65.2 | Apache-2.0 | |
| ics / ical-generator | 3.12.1 / 11.1.4 | ISC / MIT | pick one in Phase 04 |

Install each only when its phase needs it.

Installed in Phase 05: `@modelcontextprotocol/sdk` 1.32.2 (MIT). Assistant calls use `agent_dispatch()` rather than a minted user JWT (D-07).

Installed in Phase 03: `@dnd-kit/core` 6.3.1, `@dnd-kit/sortable` 10.0.0, `@dnd-kit/utilities` 3.2.2 (MIT; the stable 6.x line, not the pre-1.0 `@dnd-kit/react`); dev: `@playwright/test` 1.65.2 (Apache-2.0). `experimental.serverActions.bodySizeLimit` is 3 MB for JSON imports (2 MB of data).

Installed in Phase 02: `@supabase/supabase-js` 2.120.0, `@supabase/ssr` 0.12.7, `zod` 4.6.7, `cmdk` 1.1.1 (MIT), `server-only` 0.0.1; dev: `vitest` 5.1.2.

Next.js 16 notes: `src/proxy.ts` (formerly middleware) refreshes the Supabase session and makes optimistic redirects; it runs on the Node.js runtime (works on Vercel; OpenNext marks Node middleware experimental, see D-05). `cacheComponents` is on, so every request read (cookies, searchParams) sits behind `<Suspense>`, and the server Supabase client calls `io()` before supabase-js reads `Date.now()`.

Installed in Phase 01: next 16.5.0, react 19.3.1, tailwindcss 4.3.3, shadcn 4.24 (Radix base: `radix-ui`, `cn`, `class-variance-authority`, `tw-animate-css`), `next-themes`, `sonner`, `lucide-react`, `motion` 14.14.0; dev: `axe-core` 4.14.1 (MPL-2.0).

## 3. Repository layout (planned)
```
src/
  app/
    (marketing)/            landing (Phase 06)
    (auth)/                 sign-in, sign-up, verify, reset
    (workspace)/            today, inbox, pipeline, calendar, companies, contacts, documents, settings
    api/v1/                 REST route handlers (agents)
    api/mcp/                MCP Streamable HTTP endpoint
    cal/[token]/            ICS feed (token in path, never logged)
  features/<domain>/        components, actions, queries, schemas, tests
  server/
    services/<domain>.ts    shared application layer
    auth/                   session + agent-token resolution
    db/                     supabase clients (server-only)
    audit.ts, idempotency.ts, rate-limit.ts
  components/ui/            adapted shadcn primitives
  lib/                      pure utilities (dates, tz, ics)
supabase/
  migrations/  seed.sql  tests/ (pgTAP RLS tests)
e2e/                        Playwright
```
Domains: `profile`, `opportunities`, `applications`, `companies`, `contacts`, `interviews`, `tasks`, `notes`, `documents`, `calendar`, `activity`, `agents`, `imports`, `search`.

## 4. Request paths
| Caller | Entry | Identity | Database client |
|---|---|---|---|
| Browser UI | Server Components + Server Actions | Supabase session cookie (`@supabase/ssr`) | user-scoped client → RLS applies |
| External agent (REST) | `/api/v1/*` | Bearer agent token → hash lookup → grant (user, scopes) | `agent_dispatch()` security definer; no user JWT is minted (D-07) |
| External agent (MCP) | `/api/mcp` | same agent token | same as REST |
| Calendar app | `/cal/{token}.ics` | feed token → hash lookup | `SECURITY DEFINER` function returning only feed fields |

The service-role key is used only for account deletion and storage cleanup, in server-only code, never in agent or UI request paths.

## 5. Agent interface rules
- Every stored scope has an endpoint since Phase 07 (D-23). `agent_dispatch()` checks the token, scope, idempotency key and rate limit once, then hands the operation to a private helper.
- Agent writes to opportunities land in Inbox (`status = pending_review`). No agent call marks a job Applied: an assistant files an Applied claim with evidence and the user confirms it (`confirm_claims`). Moving into an `applied` stage is refused until the user has confirmed that job. Assistants never delete, never read or write notes, and never read document files.
- `Idempotency-Key` header (REST) / `idempotency_key` arg (MCP) required on writes; stored 24 h per grant.
- Rate limit per grant with a Postgres counter (free; no paid service). Return 429 with `Retry-After`.
- Every agent call that writes creates an `activity_events` row with `actor_type = 'agent'`, grant id and request summary (no secrets).
- MCP auth: bearer token. OAuth was not added. Browser and JSON import remain the fallback when a client cannot call localhost (D-18).
- The development Supabase MCP (admin) and the product MCP are unrelated systems.

## 6. Calendar
- Events derive from interviews, tasks with due times, follow-ups and deadlines; stored with `timestamptz` plus the user's IANA timezone.
- Stable UID: `{entity_type}-{uuid}@{host}`; `SEQUENCE` increments on change; cancelled items emit `STATUS:CANCELLED` for a retention window.
- Feed content is privacy-conscious by default (title + company; notes and links opt-in).
- Feed tokens: 32 random bytes, base64url; only SHA-256 hash stored; revocable; regenerable.
- UI copy: subscribed calendars are read-only; refresh interval is controlled by the calendar app and is not instant.
- Extension point: `CalendarProvider` interface (export/import of events) with one implementation (`ics`). No speculative provider code.

## 7. Deployment and free-tier constraints
| Service | Free limits (2026-12-03, verify before launch) | Risk | Mitigation |
|---|---|---|---|
| Vercel Hobby (D-05) | Non-commercial use only; Fluid compute free allowance (verify current numbers before launch); functions pinned to `gru1` (São Paulo, next to Supabase sa-east-1) via `vercel.json` | Terms if Carrel takes money; usage caps pause the project instead of billing | Vercel Authentication on every deployment except the production custom domain (`all_except_custom_domains`, since launch on 2026-12-16; before that `all`); Pro (US$20/month) or Workers later |
| Supabase Free | 2 projects; 500 MB DB; 1 GB storage (50 MB max file); 5 GB egress; 50k MAU; paused after 1 week inactivity; no backups; 1-day logs | Data loss, pausing | User-facing export; document pausing; self-hosters run their own backups |
| Supabase Auth email | Built-in SMTP: 2 emails/hour, team addresses only | Email verification unusable without custom SMTP | Custom SMTP **[decision D-06]** |

Graceful degradation: when Supabase is paused or over quota, show a clear maintenance state; agent endpoints return 503 with `Retry-After`.

## 8. Localization
Strings in `messages/en.json` from Phase 02, with a tiny typed `t()` helper. No i18n library until a second locale is approved.
