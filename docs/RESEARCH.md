# Research

Accessed 2026-12-03. Facts marked *(third-party)* come from search snippets of review/affiliate sites because vendor sites blocked automated fetching; re-verify on vendor pages before relying on them. No user research has been done.

## Competitors
| | Teal | Huntr | Simplify |
|---|---|---|---|
| Core | Extension saves jobs from LinkedIn, Indeed and 40+ boards to a tracker; resume builder; contacts | Kanban board, clipper, autofill, AI resume tailoring | Autofill extension ("Copilot"), tracker, resume builder, Gmail integration |
| Free tier *(third-party)* | Tracker described as unlimited | Caps tracked jobs (~100) and AI resumes | Autofill, tracker, resume builder |
| Paid *(third-party)* | Teal+ ~$29/mo | Pro ~$40/mo | Simplify+ ~$39.99/mo; no public price page found |
| Sourced friction | No custom columns (Trustpilot); extension misses some sites | Free caps and price | Brittle on some ATS, Firefox slowdowns (AMO reviews) |

## Open-source alternatives
- **JobSync** — https://github.com/Gsync/jobsync · MIT · TypeScript · ~1.6k stars · active. Docker + Postgres. Tracker, dashboard, AI resume review (Ollama etc.), tasks, timeline, interviews, contacts, companies, backup/restore, REST API, **MCP server**, Chrome extension. No calendar/ICS mentioned in README. Closest competitor.
- **waddington/job-application-tracker** — Apache-2.0 · local-first SQLite + Markdown, kanban, recruiter CRM, reminders. No AI, no agent interface. Linux/macOS.
- **Muatasim-Aswad/job-tracker** — MIT · self-hosted SQLite/Turso, browser capture, kanban, one record per job across reposts.

## Implications
- MCP alone is not a differentiator. Agent-*safe* operations (schema, dry run, idempotency, approvals, audit) are.
- Calendar subscription and a unified per-application workspace look like gaps (unverified for commercial tools).
- Do not copy: in-app AI tailoring, auto-apply, scraping, usage caps, full resume builder, vanity analytics.

## Design reference: Luma
Style guide pages are client-rendered; values extracted from computed styles in a browser (see `DESIGN.md`). vasa.works page returned 403 to automated fetch.

## Tools verified (GitHub/npm metadata)
| Tool | License | Activity | Verdict |
|---|---|---|---|
| pbakaus/impeccable | Apache-2.0 | very active, ~121k stars | Recommend (D-11); installer adds hooks + subagents |
| nextlevelbuilder/ui-ux-pro-max-skill | MIT | active | Skip — redundant |
| anthropics/skills frontend-design | own LICENSE.txt | active | Skip for now — redundant |
| rithvikx/design-loop | MIT | 1 star | Reject — unproven |
| uditgoenka/autoresearch | MIT | active | Reject — unbounded loop |
| microsoft/playwright-mcp (`@playwright/mcp` 0.0.86) | Apache-2.0 | active | Configured in `.mcp.json` |
| supabase/mcp (remote `https://mcp.supabase.com/mcp`) | Apache-2.0 | active | Configure after project exists, scoped with `project_ref`, `read_only=true` by default |
| shadcn MCP (`shadcn@4.24.0 mcp`) | MIT | active | Configured in `.mcp.json` |
| 21st MCP (formerly Magic) | ISC | active | Needs a free API key from the user; the `21st` Claude plugin is already available in this environment |
| Shoogle MCP | unknown | unknown | Unverified — site blocked automated fetch; Component Researcher to verify manually |
| jeremy-prt/bloub | MIT | ~2k stars | Technique reference only (recreates another brand's avatar) |
| DominikScholz/open-bot-avatar | MIT | active | Candidate base for mascot spec/renderer |
| vwakesahu/liquid-components | MIT | 8 stars | Idea source; young |
| liquid-gooey (npm 0.2.2) | MIT | — | Idea source |

## Free-tier facts
See `docs/ARCHITECTURE.md` §7. Sources: supabase.com/pricing, supabase.com/docs/guides/platform/billing-on-free-plan, supabase.com/docs/guides/auth/auth-smtp, developers.cloudflare.com/workers/platform/limits, developers.cloudflare.com/kv/platform/limits, developers.cloudflare.com/r2/pricing, opennext.js.org/cloudflare (+ /caching, /known-issues). Not retrieved: Resend pricing, Supabase MCP docs page (README used instead).

## Sources
github.com/Gsync/jobsync · github.com/waddington/job-application-tracker · github.com/Muatasim-Aswad/job-tracker · trustpilot.com/review/tealhq.com · chromewebstore.google.com (Teal reviews) · addons.mozilla.org (Simplify reviews) · bestjobsearchapps.com (third-party comparison) · academy.techpresso.co (third-party pricing) · luma.com/style-guide.
