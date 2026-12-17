# PROGRESS

## Current phase
**Phase 06 — Release: accepted by the owner 2026-12-07.** No phase is authorized after it. Launch with GitHub sign-in only is in progress (see below). Authorized 2026-12-06 with D-20, D-21 and D-22. Database step done: `phase06_delete_account` applied and every pgTAP suite green; `.mcp.json` is back to read-only. Do not reopen Phase 05. DNS stays with the owner.

## Phase 07 — Assistant writes: built 2026-12-17, pending the owner's look
D-19 opened; assistants file Applied claims that the user confirms, one at a time or in a batch (D-23).
- Database, applied to `vdmwjbjdknifgqhrxode` only through a temporary read-write MCP (back to read-only): `phase07_dispatch_split`, `phase07_claims`, `phase07_application_ops`, `phase07_task_contact_document_ops`. pgTAP `rls_phase07.test.sql` PASS 56/56 and `rls_phase05.test.sql` PASS 31/31, rolled back. Phases 02 to 04 and 06 were not re-run after these migrations.
- App: REST routes and MCP tools for stage moves, Applied claims, tasks, contacts and document metadata (13 MCP tools); Inbox lists pending claims above the jobs with batch confirm and reject; Today links to pending claims; `guide.ts` and `/llms.txt` updated. See `docs/ASSISTANTS.md` and `docs/DATA_MODEL.md` section 9.
- Checks: `pnpm check` green. Full Playwright suite 55/55 on desktop and mobile, including `e2e/claims.spec.ts`: Today link to pending claims, batch confirm, reject by keyboard, Applied guard, tasks, contacts, documents, MCP over HTTP (13 tools, an idempotent write, `/llms.txt`). Claims screen and confirm dialog looked at in light and dark, desktop and phone.
- Differs from the plan: `confirm_claims` and `reject_claims` are `security definer`, scoped to `carrel_require_user()`, instead of invoker functions with a definer status helper; one pgTAP file instead of two; claims show as a section at the top of Inbox instead of tabs; `/demo/inbox` has no sample claims.
- Not done: a real MCP client sending a claim and a task against production, then the owner confirming it (needs deploy approval).

## Launch, GitHub sign-in only (started 2026-12-16, owner request)
The owner approved going public on `carrel.maumau.dev` with GitHub as the only way to create an account, until custom SMTP exists (D-06). The repo MAUXII/carrel was made public the same day, after every commit was rewritten to the GitHub noreply email.
- Done: `NEXT_PUBLIC_EMAIL_SIGNUP=off` hides the email form on `/sign-up` and makes the sign-up action refuse (unit test `src/lib/env.test.ts`; checked in the browser). Vercel: domain `carrel.maumau.dev` added to the project; Production env `NEXT_PUBLIC_APP_URL=https://carrel.maumau.dev` and `NEXT_PUBLIC_EMAIL_SIGNUP=off` (Preview has the flag too); production deploy `carrel-kk3ep6ibe`; Vercel Authentication switched from `all` to `all_except_custom_domains`. Checked with curl: the production alias `carrel-nine.vercel.app` answers 200, a per-deployment URL still answers 302 to the Vercel login.
- Live 2026-12-16: `CNAME carrel -> 3c8920d2d0e77e5d.vercel-dns-017.com.` added at Hostinger (TTL 300); certificate issued with `vercel certs issue`; Supabase Site URL `https://carrel.maumau.dev`, redirect URLs `https://carrel.maumau.dev/**` and `http://localhost:3000/**` (the list was empty before, despite the 2026-12-06 note); `carrel-nine.vercel.app` answers 308 to `https://carrel.maumau.dev`. Checked: `/`, `/demo`, `/demo/pipeline`, `/sign-up` (GitHub only) answer 200, `/today` redirects to sign-in, a per-deployment URL still answers 302, "Continue with GitHub" reaches GitHub's authorize page.
- Not verified yet: a full GitHub sign-in on the live domain (needs the owner's GitHub login); ICS subscribe in Google, Apple and Outlook (D-22). The GitHub OAuth app still shows the old name "Carrer Workspace".
- 2026-12-17: a real MCP client connected to production (profile and lists read, nothing submitted). Added MCP `instructions` and `/llms.txt` from one source (`src/features/agents/guide.ts`, test `guide.test.ts`) so an assistant learns the workflow and the rules on connect. No new scope or write.
- Still open: custom SMTP (D-06), trademark check (D-01), fresh self-host test (D-22). Email sign-up can still be called directly against the Supabase Auth API; such an account cannot sign in because no confirmation email reaches it.

## Harness (2026-12-12, owner request)
Every correction becomes a deterministic check when possible (`CLAUDE.md`). Added: `pnpm check` (types, lint with zero warnings, unit tests, `check:repo`), a pre-commit hook in `.githooks/` (`git config core.hooksPath .githooks`, set on this clone), ESLint bans on route segment configs in `src/app` and hard-coded hosts in `e2e/`, `scripts/check-repo.mjs` (unique migration names; pgTAP `begin`/`rollback` and plan = assertions), `pnpm pgtap:sql` (one batch ending in a PASS/FAIL verdict row), `.gitattributes` and `.editorconfig` for LF. See `docs/QUALITY.md` → Deterministic checks. After the owner restored the paused Free project, the verdict runner ran on 2026-12-16 through a temporary read-write MCP (owner-approved, back to `read_only=true`): Phase 02 PASS 111/111, Phase 03 PASS 55/55, Phase 04 PASS 16/16, Phase 05 PASS 31/31, Phase 06 PASS 10/10. All rolled back; no `@example.test` users left. The 17 migrations recorded in the database match `supabase/migrations` by name and order.

## Phase 06 — accepted (built 2026-12-06, accepted 2026-12-07)
- Landing page at `/` (signed-out; signed-in users still go to /today). Static.
- Demo (D-21): `/demo`, `/demo/inbox`, `/demo/pipeline`, `/demo/calendar`. Fixed fictional data (`src/features/demo/data.ts`), no account, no database. Inbox decisions change only page state. Static.
- Onboarding: Today shows a Get started card with four steps derived from real rows (time zone not UTC, a job, an application, a live calendar feed). Hide sets an httpOnly cookie. No migration.
- Account deletion (D-20): Settings → Your data → Delete account, confirmed by typing "delete my account". The server action removes the user's files with the Storage API, then calls `delete_my_account()` (`SECURITY DEFINER`, only `auth.uid()`, refuses while files remain), then signs out and shows `/account-deleted`. Migration `20261206001300_phase06_delete_account.sql` and pgTAP `supabase/tests/rls_phase06.test.sql` (10 tests). Applied 2026-12-06 to `vdmwjbjdknifgqhrxode` only, through a temporary read-write MCP the owner approved; `.mcp.json` is back to `read_only=true`. The file was renumbered from `001200` to `001300` because `001200` was already `phase05_contacts_list`.
- Security review: `SUPABASE_SECRET_KEY` was unused by the app; removed from `.env.example` and the docs (the owner's `.env.local` was not touched). Security headers on every route: CSP without nonces (keeps static shells; `connect-src` and `form-action` limited to the Supabase project and GitHub), `frame-ancestors 'none'`, `X-Frame-Options DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. Every server action checks the session (onboarding hide only sets a cookie). `pnpm audit --prod`: no known vulnerabilities. Production build checked: no CSP violations on the main screens; uploads and GitHub sign-in redirect still work.
- Accessibility audit: `e2e/a11y.spec.ts` runs axe (serious/critical) and an overflow check on every screen, signed in and out, light and dark, desktop and mobile. Fixed: Pipeline board scroller not keyboard-focusable; "or" divider on sign-in/sign-up below AA contrast.
- Docs: `docs/SELF_HOSTING.md`, `docs/FREE_TIER.md` (limits checked 2026-12-06 on supabase.com and vercel.com), `CHANGELOG.md` (0.1.0 unreleased), README rewritten around them (Marquee validator 0/0).
- Tests: Playwright adds a `mobile` project (Pixel 7). Full suite 49/49 on dev (desktop + mobile). CRM suite 37/37 over three repeats against `next start`. Vitest 74/74. `tsc`, `eslint`, `pnpm build` pass. Test fixes: hard-coded `localhost:3000` replaced by the page origin; J3 waits for toasts to leave before axe (fading toast read as low contrast).
- pgTAP on 2026-12-06, all rolled back, no leftover test users: Phase 02 111/111, Phase 03 55/55, Phase 04 16/16, Phase 06 10/10. Phase 05 was not re-run (31/31 after its last migration; nothing in Phase 06 touches its tables). Test drift fixed: since `phase05_column_privileges`, `authenticated` cannot insert `opportunities.id` or `activity_events.id`, so the Phase 02, 03 and 04 suites now let the database generate those ids and keep them in a `scratch` temp table.
- Supabase advisors on 2026-12-06. Security: `agent_dispatch`, `calendar_feed` and `delete_my_account` are `SECURITY DEFINER` and callable through the API. That is by design: the first two check a token hash (D-07, Phase 04), the third only acts on `auth.uid()`. Leaked password protection (HaveIBeenPwned) is off; it is a paid-plan feature, so it stays off at zero cost. Performance: info only (9 unindexed foreign keys, 5 unused indexes on an almost empty database); left as is.
- Not done, by D-22: live ICS subscribe in Google, Apple and Outlook; fresh self-host from the README on an empty Supabase project. Both happen with the public-deploy approval. D-06 custom SMTP is still open.

## Phase 05 — External assistants (built 2026-12-06)
Do not add assistant endpoints unless the owner asks. Owner moved the live calendar subscribe to Phase 06 (D-16).

Phase 04 checks that are done: ICS parses with `ical.js` (RFC 5545), DST and cross-timezone helpers in `src/lib/dates.test.ts`, revoked and unknown feed tokens return 404, pgTAP denies cross-tenant document reads, J3 passes in Playwright (13 tests on 2026-12-06). Not done, by D-16: a live subscribe in Google, Apple and Outlook.

Assistant path so far: Settings → Assistants creates a token (hash only). `POST /api/v1/opportunities` and MCP `submit_opportunity` add an Inbox item for approval. `GET /api/v1/opportunities` and MCP `list_opportunities` need `opportunities:read` and return that Inbox (up to 50, no posting text). `GET /api/v1/applications` and MCP `list_applications` need `applications:read` and return the live Pipeline (up to 50; title, company, stage and link; no notes). `GET /api/v1/calendar` and MCP `list_calendar` need `calendar:read` and return interviews, open tasks and deadlines from the past week through the next 90 days (no meeting link, place or notes). `GET /api/v1/contacts` and MCP `list_contacts` need `contacts:read` and return up to 50 people (name, role, company and related jobs; no email, phone, link or notes). `GET /api/v1/profile` and MCP `read_profile` need `profile:read`. Missing scope is 403, a replay is idempotent, the 61st call in a minute is 429. `agent_dispatch()` is the database boundary (D-07). Database applied to `vdmwjbjdknifgqhrxode` only: `phase05_schema`, `phase05_rls`, `phase05_dispatch_retry`, `phase05_column_privileges`, `phase05_inbox_list`, `phase05_pipeline_list`, `phase05_calendar_list`, `phase05_contacts_list`. pgTAP `supabase/tests/rls_phase05.test.sql` 31/31, rolled back, no leftover test users. Playwright: J4 passed (`e2e/agents.spec.ts`) and the CRM suite stayed green (13). Grok itself has not been run; browser and JSON import are the accepted fallback, and no template repo is published (D-18). Stored scopes with no endpoint stay that way (D-19): `applications:write`, `applications:confirm_applied`, `contacts:write`, `documents:read`, `tasks:write`. See `docs/ASSISTANTS.md`. After Phase 06 the owner wants a public subdomain of `maumau.dev` (candidate `carrel.maumau.dev`, hostname not locked). DNS at Hostinger, app stays on Vercel. Not a launch approval (D-17).

Database applied 2026-12-06 to `vdmwjbjdknifgqhrxode` only: `phase04_schema` and `phase04_rls`. pgTAP `supabase/tests/rls_phase04.test.sql` 16/16, rolled back, no leftover test users. Project `.mcp.json` stays read-only.

J3 in the app: schedule an interview with an interviewer and a prep line, attach a document, see the event on Calendar (week and month) and Today, save interview notes, mark it done, move the stage. The application and the interview brief print the interviewer name, those notes and the document sent. The public feed is `text/calendar`, parses with `ical.js` 2.2.1 (MPL-2.0, dev dependency, RFC 5545), hides the meeting link unless details are on, and a revoked or unknown token returns 404. A signed-out request for one event's `.ics` redirects to sign-in. On localhost the settings card shows `http://localhost:<port>/cal/<token>.ics` (the request host, so Apple Calendar and the Outlook app on this computer can subscribe while `pnpm dev` is running). The Google Calendar button stays hidden for localhost, `.local` and `*.vercel.app`. Document files upload from the browser straight into the private bucket (the 50 MB cap is not cut by the 3 MB server-action limit); the download is a 60-second signed URL, and a signed-out request redirects to sign-in. Playwright desktop suite passed on 2026-12-06 (13 tests). Live subscribe in Google, Apple and Outlook is deferred to Phase 06 (D-16): Vercel Authentication has no path exception, so calendar servers cannot fetch the preview URL until the owner approves a public host.

**Identity revision 2026-12-06 (owner):** mascot is the flat amber cat from `open-bot-avatar` (MIT). Accent is walnut, not Field Notes teal and not the Clay terracotta tried the same day. See `DESIGN.md` §9.

Last checkpoint: 2026-12-06 (Phase 06 built locally; Phases 03 to 06 not committed beyond 65accf0).

## Phase 03 — built, pending acceptance (2026-12-06)
Authorized 2026-12-06. Owner choices: migrations via temporary read-write MCP (D-13 extended), J2 partial now (D-14), one Inbox for every source (D-04), E2E on the current project with a dedicated test user (D-15).
- Database (applied to `vdmwjbjdknifgqhrxode`): `phase03_schema` (contacts, job_snapshots, application_contacts, imports; `companies.search`, `applications.position` and `notes_md`) and `phase03_rls` (RLS + grants; RPCs `promote_opportunity`, `move_application`, `commit_import`, `import_resolve_company`, `search_workspace`). pgTAP `supabase/tests/rls_phase03.test.sql` 55/55. MCP back to read-only. Details in `docs/DATA_MODEL.md` §6.
- Inbox: one list for manual, imported and assistant items with a source badge; Quick Add (Inbox button and Ctrl+K) with normalized links, exact-link duplicate warning and optional posting text saved as a Job Snapshot; Move to Pipeline; Dismiss with Undo. Show posting: an Inbox item with a Job Snapshot expands its saved posting text (loaded on demand, scrollable region) so it can be read before moving.
- Import (`/inbox/import`): upload or paste JSON (≤ 2 MB, schema_version 1, bare array or Carrel export); server-side preview with New / Duplicate / Possible duplicate / Invalid per row; possible duplicates opt-in; the server re-parses on commit (the browser never sends the payload); report after commit; every import kept in `imports`.
- Pipeline: kanban (dnd-kit, pointer + keyboard with screen-reader announcements), "Move to" menu per card as the keyboard alternative, list view, title/company filter, priority filter, stage settings (rename, re-type, reorder, add, delete when empty). Entering an applied stage always opens a date confirmation; after it, an optional follow-up task (default +7 days) that shows in Today.
- Application workspace (`/pipeline/[id]`): stage and priority, applied confirmation badge, facts, Job Snapshot versions, notes, tasks, linked contacts with role, activity timeline, archive/restore.
- Companies and contacts: list, create, edit, delete (with confirmation); company page lists its jobs and people; contact page lists linked applications.
- Search: Ctrl+K full-text search over jobs (also by company), companies and contacts.
- Export: Settings → Your data: full JSON (`/export/carrel.json`, import-compatible) and CSV per list (opportunities, applications, companies, contacts, tasks) with formula-injection protection.
- Tests: Vitest 45/45. Playwright 10/10 (`e2e/crm.spec.ts`): J1, J2 partial, keyboard drag and drop, Move-to menu, import dedupe + re-run, J5 export + round trip into the same and into an empty workspace, search, stages, contacts. axe (serious/critical) clean on Inbox, Pipeline, workspace, import preview, contact page.

### Verification (Playwright + axe-core, 2026-12-06)
- Screens checked at 1440 and 390 px, light and dark, reduced motion: Inbox, Pipeline board and list, workspace, import, companies, contacts, settings, dialogs, palette.
- Bugs found and fixed: forms lost typed values after a validation error (React 19 resets action forms; values now echoed back); `usePathname` outside Suspense broke prerendering of dynamic routes (`/pipeline/[id]` etc.); SegmentedControl hydration mismatch for reduced-motion users (goo layer now renders after hydration); dnd-kit `aria-describedby` id mismatch; account-menu and Inbox button names did not contain their visible text (WCAG 2.5.3); inline link without underline.
- `tsc`, `eslint`, `vitest`, `pnpm build` pass.
- Not verified: Phase 02 pgTAP suite after the Phase 03 migrations (needs a read-write session); deployment of Phase 03 to the Vercel preview (not done; needs approval).


## Phase 02 — completed (2026-12-06)
- Owner acceptance on the private preview (2026-12-06): GitHub sign-in, sign-out, sign-up with a real email (confirmation link to the preview), password reset: all pass. Supabase redirect URLs include `https://carrel-nine.vercel.app/**`.
- Decisions 2026-12-05: D-06 deferred (built-in SMTP for development); D-13 migrations via temporary read-write MCP; D-05 spike behind Cloudflare Access.
- D-05 resolved 2026-12-06: Vercel Hobby (see `docs/DECISIONS.md`). Project `mauxiis-projects/carrel`, production URL https://carrel-nine.vercel.app, functions in `gru1`, `ssoProtection: all` (anonymous requests redirect to Vercel login; verified with curl). Env: public Supabase URL/key and `NEXT_PUBLIC_APP_URL`. Authenticated smoke via `vercel curl`: /sign-in, /sign-up, /forgot-password, /design 200 (Cache Components work); /today redirects; bad callback goes to `/sign-in?error=link`. Incident: the first deploy used the default `all_except_custom_domains`, which left the production `.vercel.app` domain public for a few minutes; deployment removed, protection switched to `all`, no sign-ups in that window (auth.users checked). Cloudflare Worker `carrel-preview` deleted, OpenNext/wrangler removed, wrangler logged out.
- Database (`supabase/migrations/`, applied to `vdmwjbjdknifgqhrxode`): profiles, pipeline_stages, companies, opportunities, applications, tasks, activity_events; RLS on all; composite FKs; revoke-then-grant privileges; signup trigger (profile + 6 default stages); `today_*` security-invoker views; applied-status guards (check constraints + triggers). Deviations listed in `docs/DATA_MODEL.md` §5.
- RLS tests: `supabase/tests/rls.test.sql`, 111/111 pass (run inside a transaction that rolls back; verified nothing persisted). Supabase security advisor: 0 findings; performance advisor: only "unused index" (empty DB) and the expected opportunity FK note.
- Auth: email/password sign-up/sign-in, GitHub OAuth, email confirmation and recovery via PKCE `/auth/callback`, sign-out (POST only), safe `next` redirects, no account enumeration. `src/proxy.ts` refreshes sessions.
- Shell: sidebar (7 sections + Settings), mobile tab bar + More menu, Ctrl/Cmd+K command palette (navigation, theme, sign out), account menu. Sections for later phases show honest placeholders.
- Settings: name, headline, time zone (with detect), week start.
- Today: tasks due today/overdue (add, complete; each write logs `activity_events`), applications per stage, applications in interview stage (interview times arrive in Phase 04), opportunities to review or with a deadline within 7 days. Empty states first.
- Tests: Vitest 13/13 (time-zone/DST helpers, auth schemas, open-redirect guard).
- Dev test account `e2e-a@carrel.test` with demo data from `supabase/seed/today_demo.sql`; credentials only in the git-ignored `.env.test.local`.

### Verification (built-in browser + Playwright + axe-core, 2026-12-05)
- Sign-in error, sign-in, protected-route redirect, sign-out (redirects to `/sign-in`), invalid/expired callback links, open-redirect attempt, reset page without session: all behave as designed.
- Today on seeded data in America/Sao_Paulo: overdue and due-today buckets correct; added task stored at local midnight; completion and creation logged.
- Settings save; fixed a bug where the time-zone select reset to the first option after saving.
- axe: 0 violations on Today (light, dark, 375px), Settings (light), sign-in, sign-up, forgot-password, check-email (light/dark). Fixed: inline auth links now underlined; Field no longer references a hidden description.
- Keyboard: Ctrl+K palette filters and runs commands; account menu opens with Enter, arrows reach Sign out, Enter sends POST `/auth/sign-out` (303) and the session ends. (Radix moves menu focus in a `setTimeout`: zero-delay synthetic key presses, or a hidden browser pane with throttled timers, can drop arrow presses; human-speed input is not affected.) Mobile 375px: no overflow; More menu works.
- Reduced motion (Playwright emulation): Pebble stays still.
- `tsc`, `eslint`, `vitest`, `pnpm build` pass.
- Not verified yet: real email confirmation and password-reset emails (need a real inbox; built-in SMTP only sends to team members), GitHub sign-in end to end (the button reaches GitHub's sign-in page), deployment.

## Phase 01 — completed
- Decisions approved when the user started Phase 01 with the recommendations: D-02 (AGPL-3.0 app, MIT template/schema), D-03 (7 primary sections + Settings), D-09 (vertical-slice roadmap), D-11 (Impeccable), D-12 (Inter).
- `LICENSE` (AGPL-3.0).
- Impeccable 4.13.2 installed for Claude Code (project skill `.claude/skills/impeccable`, 5 `impeccable-*` subagents, hooks in `.claude/settings.local.json`, engine binary in the user profile). `/impeccable init` not run: `DESIGN.md` is the design context.
- Luma specs extracted from rendered pages (button, input, controls, overlay, text): see `DESIGN.md` §6b. Key finding: Luma uses `corner-shape: squircle` with doubled radii.
- Next.js 16.5.0 app at repo root (App Router, TypeScript strict, Tailwind 4.3, ESLint, `src/`), pnpm.
- shadcn 4.24 (Radix base) initialized; primitives rewritten to Luma specs: Button, Input, Textarea, Label, Field, Checkbox, RadioGroup, Switch, Pill (Badge), Card, Kbd, Avatar, DropdownMenu, Dialog, Tooltip, Toaster, SegmentedControl.
- Tokens in `src/app/globals.css` (light/dark, exact Luma shadows, squircle radii, motion, AA adaptations), `next-themes` light/dark/system, Inter via `next/font`.
- Adapted external interaction: gooey `SegmentedControl` (idea from MIT `liquid-gooey`, written from scratch) — registry in `DESIGN.md` §6.
- Mascot **Pebble** (D-01, 2026-12-05): `src/components/mascot/pebble.tsx` (moods idle/interview/offer/inbox/empty, blink, breathing, pointer-tracking eyes, reduced-motion still pose) and `mascot-launcher.tsx` (40px/44px touch, non-modal quick menu, honest stub actions, "Hide Pebble"). Spec in `DESIGN.md` §9. Page `/design/identity`.
- Identity options (names, visual directions, mascot concepts): `docs/IDENTITY.md` (Design Director).
- Routes: `/` (index), `/design` (gallery), `/design/identity`.
- **Identity (2026-12-05):** user chose name **Carrel** + direction **A · Field Notes** (D-01). Brand tokens (`--brand`, `--brand-fg`, `--brand-hover`, `--brand-pale`, `--link`), `brand` button variant, teal links; UI titles and `package.json` renamed. axe: 0 violations light/dark after darkening `--success-text` to #1d7016 (was 4.47:1).

### Verification (Playwright + axe-core 4.14, 2026-12-04)
- `/design` light and dark at 1440×900: 0 axe violations (WCAG 2.0/2.1/2.2 A/AA + best practice) after AA adaptations (`DESIGN.md` §6c).
- Menu and dialog open: 0 violations; dialog traps focus; Escape closes; focus returns to trigger.
- SegmentedControl: arrow keys move selection and focus; mid-transition frames show the goo trail; resting state matches the Luma switcher; reduced motion removes the filter.
- `/design/identity`: 0 violations with menu closed; launcher keyboard-operable.
- Mobile 390×844: no horizontal overflow.
- `tsc --noEmit` and `eslint` clean.
- Pebble (built-in browser + axe-core, 2026-12-05): `/design/identity` 0 violations light and dark; with the quick menu open only best-practice `region` (Radix portal outside landmarks). Keyboard: Enter opens, focus on first item, Escape closes and returns focus. 375px: no overflow, launcher 44px. Reduced motion: code path (`useReducedMotion`) gives still poses; not emulated in this pass (Playwright MCP offline).
- Known dev-only console error: hydration mismatch on `caret-color` injected by the Playwright browser, not by app code.

## Blockers
- **Custom SMTP (D-06):** needed before anyone other than the owner signs up (built-in SMTP: team addresses only, 2/hour). Candidate: Resend on a `mal.dev` subdomain (owner owns the domain).
- **21st MCP:** needs a free API key from the user (optional).
- Aceternity Gooey Input license not verified (candidate for the command-palette trigger).

## Decisions pending
D-01: trademark and domain check for "Carrel" before public launch. D-06: custom SMTP before anyone other than the owner signs up. D-17: public host is noted, not a launch approval.

## Next actions
1. Owner reconnects the Supabase MCP so it loads `read_only=true` again.
2. Launch steps, only when the owner says so (D-17, D-22): custom SMTP (D-06), trademark check (D-01), hostname, DNS at Hostinger, Vercel Authentication off for that domain only, `NEXT_PUBLIC_APP_URL` and Supabase redirects, live ICS subscribe in Google, Apple and Outlook, fresh self-host test.
3. Commit when the owner asks (Phases 03 to 06 are still uncommitted beyond 65accf0).

## Phase 00 — completed (2026-12-03)
Docs, research, architecture, data model draft, 7 project subagents, `founder-mode` skill, MCP config (Playwright, shadcn, Supabase), `git init`.

## Supabase project
Name `career-workspace`, Free plan, `sa-east-1`, created 2026-12-04, $0. Organization `money maybe`.
Project ref: `vdmwjbjdknifgqhrxode` · API URL `https://vdmwjbjdknifgqhrxode.supabase.co`
Other project in the same org: `prospector-ai` — unrelated, never touch. The org uses both Free project slots.
MCP: `.mcp.json` scoped to this `project_ref`, `read_only=true`, features `database,docs,development,debugging`. Writes (migrations) require approval and a temporary read-write switch (D-13). Phase 02 migrations applied 2026-12-05 (4 migrations).
