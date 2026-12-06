<div align="center">

  <img src="./.github/assets/pebble.svg" alt="Carrel" width="80">

  <h1>Carrel</h1>

  <p>An open-source career CRM: track jobs, applications, companies and contacts in one place.</p>

  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-5ec4b6" alt="AGPL-3.0 license"></a>
    <img src="https://img.shields.io/badge/status-early%20development-5ec4b6" alt="Status: early development">
  </p>

  <p>
    <a href="./PRODUCT.md">Product</a> ·
    <a href="./docs/ROADMAP.md">Roadmap</a> ·
    <a href="./docs/ARCHITECTURE.md">Architecture</a> ·
    <a href="./PROGRESS.md">Progress</a>
  </p>

</div>

## Run it locally

You need Node.js, pnpm 10 and a Supabase project of your own.

```bash
pnpm install
cp .env.example .env.local   # fill in your Supabase URL and keys
pnpm dev
```

Apply the SQL in [`supabase/migrations`](./supabase/migrations) to your Supabase project, in file order, before you sign in. Open http://localhost:3000.

The secret key in `.env.local` is server-only. Never expose it to the browser or commit it.

## What works today

- **Inbox.** Save a job with Quick Add (also from `Ctrl+K`) or import a JSON file. Duplicate links are detected. Read the saved posting text, then move the job to the Pipeline or dismiss it.
- **Pipeline.** A board and a list with stages you can rename, add and reorder. Cards move by drag and drop, by keyboard, or with a Move to menu. Moving a card to Applied asks for the date you applied and offers a follow-up task.
- **Application workspace.** Notes, a frozen Job Snapshot of the posting, tasks and linked contacts.
- **Companies and contacts.** Plain records you can link to applications.
- **Search and export.** Find jobs, companies and contacts from the command palette. Export everything as JSON or CSV; the JSON export imports back without loss.

Carrel is fully useful by hand. Planned work, including access for your own external AI assistant, is in the [roadmap](./docs/ROADMAP.md).

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the development server |
| `pnpm build` | Production build |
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
- [docs/DECISIONS.md](./docs/DECISIONS.md): decision log

## License

[AGPL-3.0](./LICENSE)
