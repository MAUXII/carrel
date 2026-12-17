# Roadmap

Each phase ends with a checkpoint in `PROGRESS.md` and explicit user approval. "Verified" means checked in a real browser and by tests, not only a passing build.

## Proposed adjustments (D-09, pending approval)
1. Move authentication, the first migrations and RLS tests into Phase 02, so the first polished experience runs on real, isolated data.
2. Add a deployment spike to Phase 02 before building on top of the hosting choice (done: D-05 resolved to Vercel Hobby).
3. Bring the JSON import schema forward to Phase 03 (Inbox needs it anyway); REST/MCP stay in Phase 05.
4. Write the data export early (Phase 03) because Supabase Free has no backups.

## Phase 00 — Foundation
Research, architecture, data model draft, agents, Founder Mode, docs, Supabase provisioning (if authorized).
**Accept when:** docs exist and are consistent; agents and skill load; decisions and blockers listed; user approves Phase 01.

## Phase 01 — Design system, components, identity
- Extract full Luma specs for every component the MVP needs (Button incl. large/focus/active, Input, Select, Checkbox, Toggle, Segmented, Card, Dialog, Menu, Tooltip, Toast, Avatar, Pill, Datetime, list rows).
- Scaffold Next.js app (no product screens): Tailwind tokens, light/dark, adapted shadcn primitives, `/design` gallery route.
- Component research: shortlist ≤ 3 external components for gooey/morph/liquid interactions; adapt 1–2 through the protocol.
- Identity: 3–5 names, 2–3 visual directions, 2–3 mascot concepts (static + one animated prototype).
**Accept when:** every primitive in the gallery matches its Luma spec within tolerance (screenshots light/dark side by side with the style guide); axe has no serious violations; keyboard and reduced motion work; registry entries complete; user picks name/direction/mascot (or defers).

## Phase 02 — Shell, auth, Today (vertical slice)
- App shell (sidebar, command palette skeleton, mobile nav), auth flows (email/password, GitHub, verification, recovery) with custom SMTP, profile + timezone.
- Migrations: profiles, pipeline_stages, companies, opportunities, applications, tasks, activity_events + RLS + pgTAP tests.
- Today dashboard on real data (empty states first).
- Deployment spike (private preview, not public). Done 2026-12-06: Workers Free tried, Vercel Hobby chosen (D-05).
**Accept when:** a new user signs up, verifies email, signs in with GitHub, resets password; cross-tenant tests pass; Today answers the four questions with seeded data; spike reports CPU/bundle numbers and D-05 is resolved.

## Phase 03 — Core CRM workflows
Inbox (manual Quick Add, JSON import preview/dedupe/commit), Pipeline (kanban with keyboard alternative + list, filters, configurable stages), application workspace with Job Snapshot, companies, contacts, search, JSON/CSV export.
**Accept when:** J1, J2 and J5 run end to end in Playwright; duplicate import detected; drag-and-drop works by keyboard; export round-trips through import.

## Phase 04 — Calendar, interviews, tasks, documents
Calendar (Agenda/Week/Month), interviews with timezone handling, tasks and follow-ups, ICS feed + per-event .ics + add-to-calendar links, documents in private storage with per-application versions, Interview Brief.
**Accept when:** ICS validates (RFC 5545 validator) and subscribes in Google, Apple and Outlook; DST and cross-timezone tests pass; revoked feed returns 404; document access denied cross-tenant; J3 passes. Owner decision D-16 (2026-12-06): the live subscribe in Google, Apple and Outlook is checked in Phase 06, because it needs a public host. The other checks are done.

## Phase 05 — External assistants
Connections settings, agent grants, REST v1, MCP endpoint, idempotency, rate limits, audit log, approval flow in Inbox, public JSON schema, Grok assistant template (separate repo, MIT), integration docs.
**Accept when:** J4 passes with a real MCP client and a REST client; scope violations return 403; replayed writes are idempotent; rate limit returns 429; Grok template tested end to end before it is advertised (browser/JSON fallback documented otherwise). Built 2026-12-06, pending the owner's look: J4, 403, replay and 429 passed. The Grok clause is the documented fallback (D-18). Stored scopes with no route stay unused (D-19).

## Phase 06 — Release
Onboarding, demo mode, landing page, account deletion, self-hosting guide, security review, visual refinement, accessibility audit, release notes.
**Accept when:** fresh self-host from README succeeds; full Playwright suite green on desktop + mobile; no serious axe issues; free-tier safeguards documented; the ICS feed subscribes in Google, Apple and Outlook (D-16); user approves public deploy.

## Phase 07 — Assistant writes (D-19 opened, D-23)
Assistants move stages (never into Applied), claim an application with evidence, create and complete tasks, create and update contacts, and list document metadata. The user confirms or rejects Applied claims one at a time or in a batch from Inbox.
**Accept when:** pgTAP isolation, scope, idempotency and Applied-guard tests pass for every new operation; Playwright covers batch confirm and reject on desktop and mobile, keyboard only, light and dark; the MCP guide test covers the new tools; a real MCP client sends one claim and one task, and a user confirms the claim in the app.
Built 2026-12-17, pending the owner's look. pgTAP Phase 07 56/56 and Phase 05 31/31. Full Playwright suite 55/55 on desktop and mobile: claims (Today link, batch confirm, reject by keyboard, axe), agent writes over REST, and MCP over HTTP (13 tools, idempotent write, `/llms.txt`). Light and dark checked by screenshot. Not done yet: the real MCP client run against production.
