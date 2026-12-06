# PRODUCT.md

Status: Phase 00 draft. Items marked **[approval]** need user approval before they change scope.

## 1. Vision
A personal career workspace that organizes an entire job search: opportunities, applications, interviews, people, documents and next actions. It is fully useful by hand, and it is the best place for a user's own external AI assistant to read and write career data safely.

It is a data and productivity platform, not an AI execution platform and not a generic admin dashboard.

### The Today dashboard answers four questions
1. What do I need to do today?
2. How are my applications progressing?
3. What interviews are coming up?
4. Which opportunities require my attention?

## 2. Users and journeys
No user research has been done. Journeys below are design hypotheses, not validated behavior.

**J1 — Capture an opportunity (manual).** User finds a posting → pastes URL and job description into Quick Add (command palette or Inbox) → item lands in Inbox as an *opportunity* with a frozen Job Snapshot → user reviews → promotes to Pipeline (stage `Interested`) or archives.

**J2 — Apply and follow up.** User opens the application workspace → attaches the resume version sent → marks `Applied` with date (explicit confirmation) → system proposes a follow-up task N days later → task appears in Today and in the calendar feed.

**J3 — Interview.** User adds an interview (time, timezone, meeting link, interviewers from Contacts) → event appears in Calendar and the subscribed external calendar → day before, Today shows it with the prep checklist → after, user logs notes and moves the stage.

**J4 — Delegate to an external agent.** User creates a scoped, revocable agent token in Connections → configures their own agent (e.g. Grok-based template) with MCP or REST → agent submits found opportunities → they land in Inbox tagged with the agent's name → user approves or rejects → every agent write appears in the activity log.

**J5 — Leave with my data.** User exports everything as JSON/CSV, or deletes the account and all stored documents.

## 3. Prioritization framework
Each feature is scored 1–3 on: **Value** (problem solved), **Frequency** (how often used), **Effort** (3 = cheap), **Risk** (3 = low cost/privacy/maintenance risk), plus two gates:
- *AI gate:* can conventional software solve it? If yes, no AI.
- *Boundary gate:* does it belong in the CRM, or in the user's external agent?

Priority score = Value + Frequency + Effort + Risk (max 12). ≥10 MVP candidate, 8–9 next, ≤7 later or rejected. Scores are judgment, not data.

## 4. Confirmed requirements (from the brief)
Today · Inbox · Pipeline (kanban + list, filters, configurable stages) · Calendar · Companies · Contacts · Documents · Tasks · Assistants · Integrations · Settings · per-application workspace · email/password + GitHub OAuth + email verification + password recovery · private revocable ICS feed + per-event ICS export + add-to-external-calendar links · timezone-aware scheduling · JSON import with preview, duplicate detection and confirmation · REST + MCP for agents · scoped revocable agent auth, idempotency, rate limiting, audit logs · opportunity ≠ application · light/dark, keyboard, reduced motion · JSON/CSV export · account deletion · open source, self-hostable · zero infra cost at launch.

## 5. Feature evaluation

| Feature | V | F | E | R | Score | Verdict | Notes |
|---|---|---|---|---|---|---|---|
| Application workspace | 3 | 3 | 2 | 3 | 11 | MVP | Core object. Unifies what competitors scatter. |
| Job Snapshot (frozen JD at capture) | 3 | 3 | 3 | 3 | 12 | MVP | Postings disappear. Plain text + source URL + captured_at. |
| Global search + command palette | 3 | 3 | 3 | 3 | 12 | MVP | Postgres full-text search; cmdk. Also Quick Add entry point. |
| Quick actions | 3 | 3 | 3 | 3 | 12 | MVP | Through command palette and contextual menus. |
| Data portability (JSON/CSV export) | 2 | 1 | 3 | 3 | 9 | MVP | Required: release principle + Supabase free has no backups. |
| Interview Brief | 3 | 2 | 2 | 3 | 10 | MVP-lite (Phase 04) | Printable page assembled from existing data. No AI. |
| Career Passport | 2 | 2 | 2 | 2 | 8 | Next **[approval]** | Reusable profile facts (history, links, preferences) readable by agents. Sensitive data: opt-in per field. |
| Weekly Review | 2 | 1 | 3 | 3 | 9 | Next | Generated summary of the week's changes; no AI needed. |
| Agent Review Center | 3 | 2 | 2 | 3 | 10 | Merge into Inbox **[approval]** | Agent submissions are Inbox items with source badge. Avoids a second review queue. |
| Mascot launcher | 1 | 2 | 1 | 2 | 6 | Later, optional | Explore in Phase 01; ship only if it earns its place. |
| Native Google Calendar OAuth sync | 2 | 2 | 1 | 1 | 6 | Later | ICS covers MVP. |
| In-app AI resume tailoring | — | — | — | — | — | Rejected | Belongs to the user's agent; violates zero-inference constraint. |
| Auto-apply / mass autofill | — | — | — | — | — | Rejected | ToS and reliability risk. |
| Job board scraping | — | — | — | — | — | Rejected | ToS risk; agent's responsibility under its own terms. |
| Full resume builder | 2 | 1 | 1 | 2 | 6 | Rejected for MVP | Large scope; documents module stores files instead. |
| Vanity analytics / gamification | 1 | 1 | 2 | 3 | 7 | Rejected for MVP | Pipeline counts on Today are enough. |

## 6. Proposed improvements to the brief **[approval]**
1. **Navigation: 11 sections → 7 primary + Settings.** Primary: Today, Inbox, Pipeline, Calendar, Companies, Contacts, Documents. Tasks live in Today, Calendar and each application, with a filterable list reachable from Today. Assistants and Integrations become **Settings → Connections** (agents, tokens, ICS feed, activity). Reason: fewer top-level destinations for features used weekly, not daily.
2. **Agent Review Center merged into Inbox** (see table).
3. **Calendar views: Agenda, Week, Month.** Agenda replaces Day: more useful for interviews and deadlines, cheaper on mobile.
4. **License: AGPL-3.0 for the app, MIT for the agent template and the public JSON schema.** AGPL keeps hosted forks open; MIT keeps the agent ecosystem frictionless.
5. **Vertical slice earlier** (see `docs/ROADMAP.md`): auth and one real persisted entity in Phase 02, not only a shell.

## 7. MVP scope (proposed)
Auth · Today · Inbox (manual + JSON import + agent submissions) · Pipeline · Application workspace with Job Snapshot · Companies · Contacts · Tasks/follow-ups · Calendar (Agenda/Week/Month, ICS feed, .ics export, add-to-calendar links) · Documents (private storage, version-per-application link) · Search + command palette · Connections (agent tokens, REST, MCP, audit log) · Export + account deletion · Interview Brief (lite).

## 8. Later opportunities
Career Passport · Weekly Review · mascot launcher · demo mode with seeded data · native calendar providers · CSV import from other trackers (verify their export formats first) · localization beyond English.

## 9. Differentiation (hypotheses, not validated demand)
- Agent-safe operations as a first-class product: versioned JSON schema, dry-run import, idempotency, approval queue, audit log. (MCP alone is not unique: JobSync already ships MCP + REST.)
- Calendar-first with private ICS subscription (not found in JobSync's README; not verified for commercial tools).
- Zero-infra hosting on free tiers vs Docker-only self-hosting.
- One unified workspace per application.
- No paywalled caps; full export.
