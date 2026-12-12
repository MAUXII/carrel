# Carrel — Claude instructions

**Carrel** — open-source personal career CRM for individuals and their external AI assistants. Name approved (D-01); formal trademark/domain check pending before public launch.

## Resume here
1. Read `PROGRESS.md` first. Do not restart research or regenerate completed work.
2. Execute only the phase the user has authorized. Stop at phase end and wait for approval.

## Communication
- Talk to the user in Brazilian Portuguese.
- Code, filenames, technical docs and product UI in English.

## Non-negotiables
- Zero recurring infrastructure cost at launch. No paid APIs, hosted AI inference, vector DBs, RAG, hosted browser automation or background AI workers. Never enable billing.
- The CRM is fully useful without any AI assistant. External agents run on their users' own accounts.
- Luma Style Guide is the component-level visual spec. See `DESIGN.md`.
- Tenant isolation with RLS on every user table. Service-role keys, admin MCP and refresh tokens never reach the client.
- Never mark a job as applied without reliable confirmation.
- No LinkedIn automation, no collection of external account passwords, no bypassing platform protections.
- Never touch Supabase projects other than the dedicated CRM project in `PROGRESS.md`.
- Do not deploy publicly without approval.

## Decision rules
- Small, reversible improvements: do them.
- Scope, architecture, visual direction, cost, security, branding, feature removal, new paid dependency: ask first.
- Never silently reinterpret an explicit requirement.
- Install a dependency only when needed; verify version, license and compatibility first.
- Every correction becomes a deterministic check when possible: a lint rule, a test (Vitest, Playwright, pgTAP), a script or a stricter config. Ask "what check would have caught this?" and add it in the same change; name it as a follow-up if it is large.

## Stack
Next.js (App Router) · TypeScript strict · React · Tailwind CSS · shadcn/ui · Supabase · Zod · Motion · Lucide · dnd kit · Vitest · Playwright · MCP TypeScript SDK · Vercel (Hobby; D-05).

## Where things live
- `PRODUCT.md` — vision, journeys, priorities
- `DESIGN.md` — tokens, Luma mapping, component adaptation protocol
- `docs/ARCHITECTURE.md` — modules, layers, deployment
- `docs/DATA_MODEL.md` — schema and security
- `docs/DECISIONS.md` — approved and pending decisions
- `docs/ROADMAP.md` — phases and acceptance criteria
- `docs/QUALITY.md` — testing standards
- `docs/RESEARCH.md` — competitors and sources
- `docs/IDENTITY.md` — name, visual direction and mascot options
- `/design`, `/design/identity` — live design gallery (`pnpm dev`)
- `.claude/agents/` — focused subagents; `.claude/skills/founder-mode/` — improvement loop

## Quality bar
A passing build is not proof. Verify features in a real browser (desktop, mobile, light, dark, keyboard, reduced motion) before reporting done.
