# PROGRESS

## Current phase
**Phase 02 — Shell, auth, Today: in progress (authorized 2026-12-05).** Built and verified locally; D-05 resolved (Vercel Hobby, private preview live behind Vercel Authentication). Remaining: real email/GitHub sign-in by the owner on the preview.

Last checkpoint: 2026-12-06 (D-05 resolved; private preview deployed).

## Phase 02 — in progress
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
- **Custom SMTP (D-06):** needed before Phase 02 auth. Requires the optional domain or another free SMTP decision.
- **21st MCP:** needs a free API key from the user (optional).
- Aceternity Gooey Input license not verified (candidate for the command-palette trigger).

## Decisions pending
D-01: formal trademark/domain check for "Carrel" pending before public launch. D-04, D-06 (before any deploy for others), D-07, D-08 in `docs/DECISIONS.md`.

## Next actions
1. Owner tests sign-up with a real email, password reset and GitHub sign-in.
2. Owner adds `https://carrel-nine.vercel.app/**` to Supabase Auth redirect URLs, then tests GitHub and email flows on the preview. Owner may turn Windows Developer Mode back off (only needed for the OpenNext build).
3. Close Phase 02; Phase 03 only after authorization.

## Phase 00 — completed (2026-12-03)
Docs, research, architecture, data model draft, 7 project subagents, `founder-mode` skill, MCP config (Playwright, shadcn, Supabase), `git init`.

## Supabase project
Name `career-workspace`, Free plan, `sa-east-1`, created 2026-12-04, $0. Organization `money maybe`.
Project ref: `vdmwjbjdknifgqhrxode` · API URL `https://vdmwjbjdknifgqhrxode.supabase.co`
Other project in the same org: `prospector-ai` — unrelated, never touch. The org uses both Free project slots.
MCP: `.mcp.json` scoped to this `project_ref`, `read_only=true`, features `database,docs,development,debugging`. Writes (migrations) require approval and a temporary read-write switch (D-13). Phase 02 migrations applied 2026-12-05 (4 migrations).
