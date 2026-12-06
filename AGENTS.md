# AGENTS.md

Cross-agent guidance for Claude Code, Codex, Cursor and other coding agents working on this repository.

## Start
- Read `PROGRESS.md` for the current phase, then `CLAUDE.md` for non-negotiable constraints. They apply to every agent.
- Only work inside the currently authorized phase.

## Conventions
- TypeScript strict. No `any` without a comment explaining why.
- Feature modules: `src/features/<domain>/` (components, server actions, queries, schemas, tests).
- Shared application layer: `src/server/services/<domain>.ts`. UI, REST and MCP all call services; services own validation (Zod), authorization and auditing.
- UI primitives: `src/components/ui/` (shadcn, adapted per `DESIGN.md`).
- Database changes only through new files in `supabase/migrations/`.
- Tests next to code (`*.test.ts`) and end-to-end in `e2e/`.
- Conventional commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`).

## Security
- Never commit secrets. Use `.env.local`; keep `.env.example` updated without real values.
- Never expose the Supabase service-role key to client code or logs.
- Treat iCalendar feed URLs and agent tokens as credentials: store hashes, never log raw values.

## Product boundaries
- No hosted AI inference. Agent features expose data and operations; the user's own agent does the thinking.
- Opportunities are not applications. Status `applied` requires explicit confirmation.

## Design
- Follow `DESIGN.md`. Use tokens; never hard-code colors, radii, shadows or font sizes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
