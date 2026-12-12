# Self-hosting Carrel

Carrel runs on two free services: a Supabase project (Postgres, Auth, Storage) and a Node.js host for the Next.js app. This guide uses Vercel Hobby; any host that runs `next start` on Node.js 22 works.

Carrel needs no paid API and runs no AI of its own. It has no service-role key: every request runs as the signed-in user under row-level security.

## 1. Create the Supabase project

1. Create a project at [supabase.com](https://supabase.com). The Free plan is enough for one person (see [FREE_TIER.md](./FREE_TIER.md)).
2. Open **SQL Editor** and run every file in [`supabase/migrations`](../supabase/migrations), one at a time, in file-name order. Do not skip any. The Phase 04 migration creates the private `documents` storage bucket.
3. Optional check: run each file in [`supabase/tests`](../supabase/tests) in the SQL Editor. Every line of output should start with `ok`. The tests roll back, so they leave no data behind.
4. Open **Project Settings → API Keys** and copy the project URL and the **publishable** key. You do not need the secret key.

## 2. Configure Auth

In **Authentication → URL Configuration**:

- **Site URL**: your app's address, for example `https://carrel.example.com` (or `http://localhost:3000` while you try it).
- **Redirect URLs**: add `<your app address>/**`.

Email confirmation and password reset send email. Supabase's built-in email service only delivers to your project's team members, two messages an hour. That is enough for a personal instance where you are the only user. **Before anyone else signs up, set up your own SMTP server** in **Authentication → SMTP Settings**.

GitHub sign-in is optional: create a GitHub OAuth app whose callback is `https://<project-ref>.supabase.co/auth/v1/callback`, then turn on the GitHub provider in **Authentication → Providers**.

## 3. Run it locally

You need Node.js 22 and pnpm 10.

```bash
pnpm install
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the publishable key |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` |

```bash
pnpm dev
```

Open http://localhost:3000, create an account, confirm the email, and sign in. Today opens with a **Get started** list.

## 4. Deploy

On Vercel: import the repository, keep the defaults (framework Next.js, `pnpm build`), and add the three variables above with `NEXT_PUBLIC_APP_URL` set to the deployed address. Then put that address in the Supabase **Site URL** and **Redirect URLs**.

Vercel Hobby is for non-commercial use. If you charge for your instance, read Vercel's terms first.

## 5. Calendar feed

Settings → Account → Calendar feed creates a private `.ics` address. Google Calendar, Apple Calendar and Outlook fetch it from their own servers, so the app must be reachable from the internet without a login wall (Vercel Authentication off for that domain). On `localhost`, only calendar apps on the same computer can subscribe. Google Calendar refreshes subscribed calendars on its own schedule, often every few hours.

## 6. Your data

Settings → Your data exports everything as JSON or CSV. The Supabase Free plan has no automatic backups, so download the JSON export now and then. Settings → Delete account removes your account and all of its data.

## Updating

Pull the new code, run any new files in `supabase/migrations` in order, then redeploy. Migrations are never edited after release; each change is a new file.
