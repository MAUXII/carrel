# Decisions

Format: ID · decision · status · alternatives · trade-offs. Only the user approves. Pending items list a recommendation.

## Confirmed by the project brief (2026-12-03)
- C-01 Stack: Next.js App Router, TypeScript strict, React, Tailwind CSS, shadcn/ui. Preferred: Supabase, Motion, Lucide, dnd kit, Zod, Vitest, Playwright, MCP TS SDK, Cloudflare Workers via compatible adapter (superseded by D-05: Vercel).
- C-02 Zero recurring infrastructure cost at launch (optional custom domain excepted). No hosted AI.
- C-03 Luma Style Guide is the component-level design authority; original identity.
- C-04 Auth: email/password, GitHub OAuth, email verification, password recovery. No Google Sign-In initially.
- C-05 Calendar-first; internal calendar is source of truth; ICS subscription + export; no bidirectional sync claims.
- C-06 Bring Your Own Agent: browser, JSON import, REST + MCP. CRM fully useful without agents.
- C-07 Opportunity ≠ application; `applied` needs reliable confirmation.
- C-08 Development subagents in `.claude/agents/`; Founder Mode skill.

## Pending — need user approval
| ID | Topic | Recommendation | Alternatives | Trade-off |
|---|---|---|---|---|
| D-01 | Product name and identity | **Revised 2026-12-06:** name **Carrel** stays. Visual direction is walnut (#6E4632 light / #D7B39A dark), a desk brown. Clay terracotta was chosen the same day and replaced: it shared an orange family with the amber cat, warning and error. Mascot is the flat amber cat from `open-bot-avatar` (MIT, not fluffy, not glass). The 2026-12-05 choice was A · Field Notes + Pebble. Formal trademark (INPI/USPTO/EUIPO, classes 9/42) and domain checks still pending before public launch. | Keep teal; keep Clay; fluffy or glass cat; bunny | Walnut can fill one brand button per view because it is not next to error red. It still never marks destructive or overdue states. The cat reads as a character; it must not use the package's thinking or blocked marks. |
| D-02 | License | **Approved 2026-12-04** (user started Phase 01 with the recommendations): AGPL-3.0 for the app; MIT for agent template and public JSON schema | MIT everywhere; AGPL everywhere | AGPL keeps hosted forks open but deters some contributors/companies; MIT maximizes adoption but allows closed SaaS forks. |
| D-03 | Navigation | **Approved 2026-12-04** (user started Phase 01 with the recommendations): 7 primary sections + Settings; Tasks inside Today/Calendar/application; Assistants + Integrations → Settings › Connections | Keep 11 sections | Fewer destinations, less chrome; Tasks loses a top-level slot (a filter view remains). |
| D-04 | Agent Review Center | **Approved 2026-12-06:** Merge into Inbox (source badge + approval actions) | Separate page | One review queue vs clearer separation of agent work. |
| D-05 | Hosting | **Resolved 2026-12-06: Vercel Hobby.** Spike results on Cloudflare Workers Free (OpenNext 1.20.20, wrangler 4.171.0): build only with Windows symlinks enabled; with `cacheComponents` every PPR page hung in workerd ("Worker's code had hung", 500) — fix is the open, self-described brittle opennextjs-cloudflare PR #1318; without `cacheComponents` all routes worked locally; bundle 8379.91 KiB / 1786.15 KiB gzip (Free limit 3 MiB gzip), startup 152 ms; Node `proxy.ts` support experimental and unmaintained; Cloudflare Access needs a card on file (Zero Trust Free checkout). Owner chose Vercel: runs the app unchanged, Vercel Authentication protects all deployments for free with no card. Hobby terms are non-commercial: if Carrel takes money beyond voluntary support, move to Pro (US$20/month) or revisit Workers once OpenNext supports Cache Components. CPU per request was not measured on Workers. | Workers without Cache Components; Netlify free; self-host | Owner accepted the Hobby terms risk for small voluntary support payments. |
| D-06 | Transactional email (verification, recovery) | **Deferred 2026-12-05:** develop and test with Supabase built-in SMTP (2/hour, team addresses only); choose custom SMTP before any deploy for other users. Custom SMTP is mandatory (Supabase built-in: 2/hour, team-only). Resend free tier likely needs a verified domain (verify): buy the optional domain for the hosted instance; self-hosters bring their own SMTP. | Gmail SMTP with app password (personal instance only); Brevo/other free SMTP | Domain is the only allowed recurring cost; without it, email verification cannot work for real users. |
| D-07 | Agent database identity | Mint a short-lived JWT for the grant's user so RLS applies to agent requests (verify support with Supabase's current JWT signing keys in Phase 05) | Service-role client + manual `user_id` scoping; `SECURITY DEFINER` RPC per operation | JWT keeps RLS as the single enforcement point; service-role path is simpler but bypasses RLS. |
| D-08 | Calendar views | Agenda, Week, Month (Day dropped) | Day, Week, Month | Agenda is more useful for interviews/deadlines and works on mobile. |
| D-09 | Phase sequence | **Approved 2026-12-04** (user started Phase 01 with the recommendations): Adopt vertical-slice adjustments in `docs/ROADMAP.md` | Keep original 00–06 | Earlier real data and security; same total scope. |
| D-10 | Supabase project | **Approved 2026-12-03, done 2026-12-04:** `career-workspace`, sa-east-1, Free, ref `vdmwjbjdknifgqhrxode` | — | Org Free slots now both used (2/2). |
| D-11 | Impeccable | **Approved 2026-12-04** (user started Phase 01 with the recommendations): Install via `npx impeccable install` at Phase 01 start after user approval (it adds a design-check hook and subagents) | Vendor only the skill markdown; skip | Strongest design critique tool found; installer changes Claude settings/hooks. |
| D-12 | UI font | **Approved 2026-12-04** (user started Phase 01 with the recommendations): Self-host Inter (variable, OFL) for cross-OS consistency, matching Luma's stack order | System stack exactly as Luma | Windows renders Segoe UI otherwise; Inter adds ~100 KB once. |

| D-13 | Applying migrations | **Approved 2026-12-05:** (extended to Phase 03 on 2026-12-06) Supabase MCP switched to read-write only while applying Phase 02 migrations (still scoped to the project ref), then back to read-only. RLS tests run as pgTAP inside a transaction that always rolls back. | Supabase CLI `db push`; local Docker stack | No Docker on this machine; CLI needs the database password in a terminal. |
| D-14 | J2 scope in Phase 03 | **Approved 2026-12-06:** Phase 03 covers marking Applied (explicit confirmation + date) and the proposed follow-up task shown in Today. Attaching the resume version sent and the calendar feed complete J2 in Phase 04. | Bring documents/storage into Phase 03 | Keeps Phase 03 focused; documents and ICS belong together in Phase 04. |
| D-15 | E2E test data | **Approved 2026-12-06:** Playwright runs against the single Supabase project with dedicated `@carrel.test` users; each test cleans only its own rows. RLS isolates them from real accounts. | Mocked backend only | Free org has no project slot left and there is no Docker; real RLS and queries must be exercised. |

## Rejected tools (2026-12-03)
- `nextlevelbuilder/ui-ux-pro-max-skill` (MIT, very popular): overlaps Impeccable; one design-critique skill is enough.
- `rithvikx/design-loop` (MIT, 1 star): unproven; Founder Mode + Playwright cover the loop.
- `uditgoenka/autoresearch` (MIT): "repeat forever" loop conflicts with bounded improvement cycles.
- `anthropics/skills` frontend-design: useful but redundant with Impeccable for now; revisit if Impeccable is rejected.
