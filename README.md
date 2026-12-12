<div align="center">

  <img src="./.github/assets/cat.svg" alt="Carrel" width="80">

  <h1>Carrel</h1>

  <p>An open-source career CRM: track jobs, applications, companies and contacts in one place.</p>

  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-6E4632" alt="AGPL-3.0 license"></a>
    <img src="https://img.shields.io/badge/status-early%20development-6E4632" alt="Status: early development">
  </p>

  <p>
    <a href="./PRODUCT.md">Product</a> ·
    <a href="./docs/ROADMAP.md">Roadmap</a> ·
    <a href="./docs/ARCHITECTURE.md">Architecture</a> ·
    <a href="./PROGRESS.md">Progress</a>
  </p>

</div>

## Run it locally

You need Node.js 22, pnpm 10 and a free Supabase project of your own.

```bash
pnpm install
cp .env.example .env.local   # your Supabase URL and publishable key
pnpm dev
```

Before you sign in, run the SQL files in [`supabase/migrations`](./supabase/migrations) in your Supabase project, in file order. The full guide, including Auth settings, email and deployment, is in [docs/SELF_HOSTING.md](./docs/SELF_HOSTING.md). Free-plan limits are in [docs/FREE_TIER.md](./docs/FREE_TIER.md).

Want to look first? Run `pnpm dev` and open http://localhost:3000/demo: fictional data, no account.

## What it does

- **Today.** What is due, how applications are moving, which interviews are coming and which jobs need attention. New accounts get a short Get started list.
- **Inbox.** Save a job with Quick Add (also from `Ctrl+K`), import JSON, or receive it from your assistant. Duplicate links are caught. Read the saved posting, then move the job to the Pipeline or dismiss it.
- **Pipeline.** Board and list with stages you control. Cards move by drag and drop, by keyboard, or with a Move to menu. Applied always asks for the date you applied.
- **Calendar and documents.** Interviews, tasks and deadlines in agenda, week and month views, with a private feed for Google, Apple or Outlook Calendar. Resumes and letters in private storage.
- **Assistants.** Scoped, revocable tokens for REST and MCP. Assistants send jobs to your Inbox; you approve them. See [docs/ASSISTANTS.md](./docs/ASSISTANTS.md).
- **Your data.** Export everything as JSON or CSV, or delete your account and all of its data.

Carrel is fully useful by hand and runs no AI of its own. Changes are listed in [CHANGELOG.md](./CHANGELOG.md).

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the development server |
| `pnpm build` | Production build |
| `pnpm check` | Types, lint, unit tests and repository checks; run before every commit |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm typecheck` | TypeScript check |
| `pnpm lint` | ESLint |
| `pnpm exec playwright test` | End-to-end tests; needs a test account, see [docs/QUALITY.md](./docs/QUALITY.md) |

## Stack

Next.js (App Router), React, TypeScript, Tailwind CSS, Supabase (Postgres with row-level security on every user table), Zod, dnd kit, Vitest and Playwright.

## Documentation

- [PRODUCT.md](./PRODUCT.md): vision, user journeys and priorities
- [DESIGN.md](./DESIGN.md): design tokens and component rules
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md): modules, layers and deployment
- [docs/DATA_MODEL.md](./docs/DATA_MODEL.md): schema and security
- [docs/SELF_HOSTING.md](./docs/SELF_HOSTING.md): run your own instance
- [docs/FREE_TIER.md](./docs/FREE_TIER.md): free-plan limits and safeguards
- [docs/ASSISTANTS.md](./docs/ASSISTANTS.md): REST and MCP for your own assistant
- [docs/DECISIONS.md](./docs/DECISIONS.md): decision log

## License

[AGPL-3.0](./LICENSE)
