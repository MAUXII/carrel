# PROGRESS

## Current phase
**Phase 03 — Core CRM workflows: built and verified 2026-12-06, waiting for owner acceptance.** Committed as af30f10; Inbox posting preview in b8c79cf.

**Identity revision 2026-12-06 (owner):** mascot is the flat amber cat from `open-bot-avatar` (MIT). Accent is walnut, not Field Notes teal and not the Clay terracotta tried the same day. See `DESIGN.md` §9.

Last checkpoint: 2026-12-06 (Phase 03 complete locally; Phase 02 commit d950b3a).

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
- Not verified yet: real email confirmation and password-reset emails (need the owner's inbox; built-in SMTP only sends to team members), GitHub sign-in end to end (the button reaches GitHub's sign-in page), deployment.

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
D-01: formal trademark/domain check for "Carrel" pending before public launch. D-04, D-06 (before any deploy for others), D-07, D-08 in `docs/DECISIONS.md`.

## Next actions
1. Owner reviews and accepts Phase 03 (run `pnpm dev`, or `pnpm exec playwright test`).
2. Commit Phase 03 when the owner asks.
3. Re-run the Phase 02 pgTAP suite in the next read-write session.
4. Owner may turn Windows Developer Mode back off (only needed for the dropped OpenNext build).

## Phase 00 — completed (2026-12-03)
Docs, research, architecture, data model draft, 7 project subagents, `founder-mode` skill, MCP config (Playwright, shadcn, Supabase), `git init`.

## Supabase project
Name `career-workspace`, Free plan, `sa-east-1`, created 2026-12-04, $0. Organization `money maybe`.
Project ref: `vdmwjbjdknifgqhrxode` · API URL `https://vdmwjbjdknifgqhrxode.supabase.co`
Other project in the same org: `prospector-ai` — unrelated, never touch. The org uses both Free project slots.
MCP: `.mcp.json` scoped to this `project_ref`, `read_only=true`, features `database,docs,development,debugging`. Writes (migrations) require approval and a temporary read-write switch (D-13). Phase 02 migrations applied 2026-12-05 (4 migrations).
