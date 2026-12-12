# Free-tier limits and safeguards

Carrel is built to cost nothing to run for one person. This page lists the free limits it depends on, what happens when one is reached, and what Carrel does to stay inside them. Figures were checked on 2026-12-06; the providers can change them, so check their pages before you rely on a number.

## Supabase Free

| Limit | Value | What happens at the limit |
| --- | --- | --- |
| Database size | 500 MB per project | Near the 2 GB disk cap the database turns read-only. |
| File storage | 1 GB | New uploads fail. |
| Monthly active users | 50,000 | Not a concern for a personal instance. |
| Free projects | 2 per account, across all organizations you own or administer | A third project needs a paid plan. |
| Inactivity | A project with too little activity for a week is paused | Data is kept. Restore it from the dashboard (within 90 days). |
| Backups | None on the Free plan | Use the JSON export. |
| Built-in email | Team members only, 2 per hour | Set up your own SMTP before anyone else signs up. |

Sources: [Supabase pricing](https://supabase.com/pricing), [database size](https://supabase.com/docs/guides/platform/database-size), [project pausing](https://supabase.com/kb/faqs/platform/free-project-pausing).

## Vercel Hobby

| Limit (per month) | Value |
| --- | --- |
| Function invocations | 1,000,000 |
| Active CPU | 4 CPU-hours |
| Fast Data Transfer | 100 GB |
| Fast Origin Transfer | 10 GB |

If a Hobby team goes over an allowance, Vercel can pause that feature, usually for 30 days. Hobby is for non-commercial use. Source: [Vercel Hobby plan](https://vercel.com/docs/plans/hobby).

## What Carrel does to stay inside them

- **No paid services.** No hosted AI, no vector database, no background workers, no billing. Assistants run on their owners' own accounts and call Carrel's API.
- **Uploads.** One document file is at most 50 MB, enforced by the database and by the storage bucket. Files go from the browser straight to Storage, so they never use function time.
- **Imports.** A JSON import is at most 2 MB; server actions accept at most 3 MB.
- **Assistant API.** Each assistant token gets at most 60 calls a minute (429 after that). Writes are idempotent, so retries do not create duplicates. Lists return at most 50 items.
- **Posting text.** The Inbox loads a posting only when you open it, so the list stays small.
- **Calendar feed.** One live feed per account; revoking it makes the address return 404.
- **Export.** JSON and CSV export are always available, because the Free plan keeps no backups.
- **Account deletion.** Deleting an account removes its files and rows, which frees storage and database space.
