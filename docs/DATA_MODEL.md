# Data model and security

Status: Phase 02 tables (`profiles`, `pipeline_stages`, `companies`, `opportunities`, `applications`, `tasks`, `activity_events`) are implemented in `supabase/migrations/` (2026-12-05, files `20261205000100`–`0400`) with pgTAP tests in `supabase/tests/rls.test.sql`; deviations from this draft are listed in §5. All other tables remain a draft for later phases. Schema `public` unless noted. All ids `uuid default gen_random_uuid()`. All timestamps `timestamptz`.

## 1. Conventions
- Every user-owned table: `user_id uuid not null references auth.users(id) on delete cascade`, `created_at`, `updated_at` (trigger), RLS enabled.
- Default policies per table: `select/insert/update/delete using (user_id = (select auth.uid()))` and `with check (user_id = (select auth.uid()))`. `(select auth.uid())` form for planner caching.
- Child tables also carry `user_id` (denormalized) so policies never need joins. A trigger or composite FK guarantees the child's `user_id` matches its parent's.
- Composite FK pattern: parent has `unique (id, user_id)`; child references `(parent_id, user_id)`. This makes cross-tenant references impossible at the constraint level.
- Index every FK column and `(user_id, <common filter>)`.
- Enums as `text` + `check` constraints (easier migrations than Postgres enums).
- Soft delete only where restoring matters (`archived_at`); otherwise hard delete.

## 2. Tables

**profiles** — `user_id pk`, `display_name`, `headline`, `timezone text not null default 'UTC'` (IANA, validated), `locale`, `week_start smallint`, `theme`, `mascot_enabled bool`.

**pipeline_stages** — `id`, `user_id`, `name`, `position int`, `kind text check in ('active','applied','interviewing','offer','closed_won','closed_lost')`, `color_token`. Unique `(user_id, position)` deferrable. Seeded defaults on sign-up.

**companies** — `id`, `user_id`, `name`, `website`, `domain` (normalized, for dedupe), `location`, `size`, `industry`, `notes_md`. Unique `(user_id, lower(domain))` where domain not null.

**contacts** — `id`, `user_id`, `company_id → companies`, `full_name`, `role`, `email`, `phone`, `linkedin_url`, `relationship text`, `last_contacted_at`. Index `(user_id, company_id)`.

**opportunities** — a job the user may pursue. `id`, `user_id`, `company_id`, `title`, `source_url`, `source_url_normalized`, `source text` (`manual|import|agent|extension`), `status check in ('pending_review','saved','dismissed','converted')`, `location`, `work_mode check in ('onsite','hybrid','remote')`, `salary_min numeric`, `salary_max numeric`, `salary_currency char(3)`, `salary_period`, `posted_at`, `deadline_at`, `submitted_by_grant_id → agent_grants` null, `search tsvector generated`. Unique `(user_id, source_url_normalized)` where not null (duplicate detection).

**job_snapshots** — immutable JD capture. `id`, `user_id`, `opportunity_id`, `captured_at`, `content_text`, `content_hash`, `source_url`. No update policy.

**applications** — a confirmed pursuit. `id`, `user_id`, `opportunity_id unique`, `stage_id → pipeline_stages`, `applied_at` null, `applied_confirmed_by text check in ('user','agent_with_evidence')` null, `applied_evidence` jsonb null, `priority smallint`, `next_action_at`, `archived_at`. Check: `applied_at is null or applied_confirmed_by is not null`. Stage changes write `activity_events`.

**interviews** — `id`, `user_id`, `application_id`, `title`, `kind`, `starts_at`, `ends_at`, `timezone`, `location`, `meeting_url`, `status check in ('scheduled','completed','cancelled')`, `prep_md`, `outcome_md`, `ics_sequence int default 0`. Check `ends_at > starts_at`. Index `(user_id, starts_at)`.

**interview_participants** — `interview_id`, `contact_id`, `user_id`. PK `(interview_id, contact_id)`.

**application_contacts** — `application_id`, `contact_id`, `user_id`, `role`. PK pair.

**tasks** — `id`, `user_id`, `application_id` null, `kind check in ('todo','follow_up','prep','deadline')`, `title`, `due_at`, `all_day bool`, `completed_at`, `checklist jsonb` (validated by Zod), `ics_sequence`. Index `(user_id, completed_at, due_at)`.

**notes** — `id`, `user_id`, `subject_type`, `subject_id`, `body_md`. Polymorphic subject validated in service layer + check on `subject_type`.

**documents** — `id`, `user_id`, `kind check in ('resume','cover_letter','portfolio','other')`, `title`, `storage_path` (in private bucket `documents/{user_id}/{uuid}`) null, `external_url` null, `mime_type`, `size_bytes`, `checksum`. Check: exactly one of `storage_path`, `external_url`.

**application_documents** — `application_id`, `document_id`, `user_id`, `role` (`sent_resume`, …), `attached_at`. Records the exact version sent.

**activity_events** — append-only. `id`, `user_id`, `occurred_at`, `actor_type check in ('user','agent','system','import')`, `actor_grant_id`, `subject_type`, `subject_id`, `action`, `changes jsonb`. No update/delete policies for users (deletion only via account deletion cascade). Index `(user_id, occurred_at desc)`, `(subject_type, subject_id)`.

**agent_grants** — `id`, `user_id`, `name`, `token_prefix` (first 8 chars for display), `token_hash bytea unique`, `scopes text[]`, `requires_approval bool default true`, `last_used_at`, `expires_at`, `revoked_at`.

**idempotency_keys** — `grant_id`, `key`, `request_hash`, `response jsonb`, `created_at`. PK `(grant_id, key)`. Purge > 24 h on access (no cron needed).

**rate_limit_buckets** — `grant_id`, `window_start`, `count`. PK `(grant_id, window_start)`.

**imports** — `id`, `user_id`, `source`, `schema_version`, `status check in ('previewed','committed','discarded')`, `payload jsonb`, `report jsonb` (creates, duplicates, errors). Preview first, commit second.

**calendar_feeds** — `id`, `user_id`, `token_hash bytea unique`, `include_details bool default false`, `created_at`, `revoked_at`, `last_fetched_at`.

## 3. Security strategy
- **Tenant isolation:** RLS on every table + composite FKs + pgTAP tests that a second user cannot read, insert into, update or reference another user's rows.
- **Storage:** private bucket `documents`; policies restrict object paths to `{auth.uid()}/…`; downloads through short-lived signed URLs; max size enforced in service + bucket config (Supabase Free: 50 MB).
- **Secrets:** agent and feed tokens shown once; stored as SHA-256 hashes; constant-time compare; never logged (redact `/cal/*` and `Authorization` in logs).
- **Agents:** scopes, approval-by-default for sensitive writes, idempotency, rate limits, audit trail, revocation takes effect on next request.
- **Applied status:** only via explicit user action or agent with evidence and the `applications:confirm_applied` scope; Inbox shows the evidence.
- **Validation:** Zod at every boundary; DB checks as backstop.
- **Account deletion:** delete storage objects, then `auth.users` row (cascade). Export offered first.
- **Admin access:** Supabase MCP in development scoped to the CRM project ref, read-only by default.

## 4. Search
`tsvector` generated columns on opportunities, companies, contacts, notes; GIN indexes; one `search_workspace(q text)` SQL function (`security invoker`) so RLS applies.

## 5. Phase 02 implementation notes (deviations and additions)
Migrations: `20261205000100_core_schema.sql` (tables, checks, indexes, triggers), `20261205000200_rls.sql` (RLS, policies, grants), `20261205000300_signup_defaults.sql` (profile + default stages on sign-up), `20261205000400_today_view.sql` (Today helper views). Demo data: `supabase/seed/today_demo.sql` (dev only, not a migration).

Deferred columns
- `opportunities.submitted_by_grant_id` and `activity_events.actor_grant_id` are not created yet; Phase 05 adds them with FKs to `agent_grants`. Reason: no dangling references to a table that does not exist, and no unverifiable grant ids in the audit log before grants exist.
- `companies.search` is deferred to Phase 03 together with `search_workspace`. Only `opportunities.search` exists now.

Foreign-key semantics (composite FKs)
- `opportunities (company_id, user_id) → companies`: `on delete set null (company_id)` (PG 15+), so `user_id` stays intact.
- `applications (opportunity_id, user_id) → opportunities`: `on delete cascade`.
- `applications (stage_id, user_id) → pipeline_stages`: `on delete no action`. A stage holding applications cannot be deleted (move them first). NO ACTION rather than RESTRICT so the account-deletion cascade, which removes stages and applications in the same statement, still succeeds.
- `tasks (application_id, user_id) → applications`: `on delete cascade` (a task attached to an application is about it).

Applied-status rule (stricter than the draft)
- Checks: `applied_at is null or applied_confirmed_by is not null` (draft) plus `applied_confirmed_by` requires `applied_at`, `agent_with_evidence` requires `applied_evidence`, `applied_evidence` must be a JSON object.
- Trigger `applications_enforce_applied_stage`: an application can only be in a stage of kind `applied` when `applied_at` is set (so dragging to Applied must confirm in the same write).
- Trigger `pipeline_stages_enforce_applied_kind`: a stage holding unconfirmed applications cannot be re-typed to `applied`.

Value choices the draft left open
- `profiles`: `locale` default `en` (BCP 47-like format check); `week_start` 0 = Sunday … 6 = Saturday, default 1; `theme in ('system','light','dark')` default `system`; `mascot_enabled` default true. `timezone` validated against `pg_timezone_names` by trigger (exact, case-sensitive IANA name; error `22023`).
- `opportunities`: `status` default `pending_review`, `source` default `manual`; `salary_period in ('hour','day','week','month','year')`; salaries `numeric(14,2)`, non-negative, `min <= max`; `salary_currency` `^[A-Z]{3}$`. `search` uses the `simple` text-search config (language-neutral; titles are often Portuguese or mixed) over title (weight A) and location (C).
- `applications.priority`: `not null default 0`, 0 = none … 3 = high.
- `tasks`: `kind` default `todo`; `all_day` requires `due_at` (all-day = local midnight in the profile time zone); `checklist` must be a JSON array; `ics_sequence not null default 0`, ≥ 0.
- `pipeline_stages.color_token`: optional, `^[a-z][a-z0-9-]{0,39}$` (design token name, no colors stored).
- `activity_events`: no `updated_at` (append-only) but has `created_at` besides `occurred_at`; `actor_type` default `user`; `subject_type` check lists every planned subject (`profile`, `pipeline_stage`, `company`, `contact`, `opportunity`, `job_snapshot`, `application`, `interview`, `task`, `note`, `document`, `agent_grant`, `import`, `calendar_feed`) so later phases need no constraint change; `action` format `^[a-z][a-z0-9_.]{0,63}$` (e.g. `application.stage_changed`); `changes jsonb not null default '{}'`, object, ≤ 16 KB.
- Backstop checks: URLs (`website`, `source_url`) must be `http(s)://` (blocks `javascript:` links), `companies.domain` must already be normalized (lowercase, no scheme/path), length caps on free-text fields (`notes_md` 100k chars).

Privileges
- Supabase's default privileges grant ALL (including TRUNCATE, which bypasses RLS) to `anon` and `authenticated`. Every Phase 02 table and view revokes all from both, then grants only what is needed to `authenticated`. Later migrations must repeat this for each new table.
- `profiles`: select, insert, update (no delete; removed only by account deletion).
- `activity_events`: select, insert. No update/delete grant, so attempts fail with `42501` even for the owner.
- Signup function `public.handle_new_user()` is the only `security definer` function in Phase 02; execute revoked from `public`, `anon`, `authenticated`. Phase 04 adds `calendar_feed` (section 7).

Today helper views (`security_invoker = true`, select for `authenticated` only)
- `today_tasks`: open tasks overdue or due today in `profiles.timezone` (`bucket` = `overdue` | `today`, `is_past_due`, opportunity and company names).
- `today_stage_counts`: non-archived applications per stage, including empty stages.
- `today_opportunities`: `pending_review`, or deadline within 7 days with no applied/archived application and not dismissed.
- `today_interviews` (Phase 04): scheduled interviews whose start falls today or tomorrow in the profile time zone.

## 6. Phase 03 implementation notes
Migrations: `20261206000100_phase03_schema.sql` (tables, columns, checks, indexes, triggers) and `20261206000200_phase03_rls.sql` (RLS, grants, RPCs). Tests: `supabase/tests/rls_phase03.test.sql` (55 pgTAP assertions).

New tables
- `contacts`: optional company (composite FK, `on delete set null (company_id)`), `search` over name (A), role (B), email split on `@ . _ + -` (C).
- `job_snapshots`: insert/select only (immutable). `content_hash` is set by trigger (sha256 of the text); unique `(opportunity_id, user_id, content_hash)`, so saving the same text twice is a no-op.
- `application_contacts`: PK `(application_id, contact_id)`, optional `role` (≤ 100).
- `imports`: audit of every import. `payload` (object, ≤ 4 MB) holds the normalized rows the app built, `report` the counts. Status `previewed → committed | discarded`; a trigger blocks any change after a terminal status.

Deviations from the draft
- No `notes` table yet: `notes_md` lives on `applications` (new) and `contacts`. A separate notes table returns if notes need history or several per record.
- `applications.position` (double precision) orders cards inside a stage (fractional ranking: new position = midpoint of neighbours; new cards go to max + 1024).
- `companies.search` added (name A, domain split on `. -` B, industry and location C).

Functions (all `security invoker`, `search_path = ''`, execute for `authenticated` only)
- `promote_opportunity(id, stage?)`: creates the application in the first `active` stage, marks the opportunity `converted`, logs `application.created`. Idempotent.
- `move_application(id, stage, position, applied_at?)`: one transaction for drag and drop. `applied_at` is the user's explicit confirmation (`applied_confirmed_by = 'user'`); the applied-stage trigger still rejects an unconfirmed move into an applied stage. Logs `application.applied_confirmed` and `application.stage_changed`.
- `commit_import(import_id)`: writes companies, then opportunities (link duplicates skipped by the `(user_id, source_url_normalized)` unique index), snapshots and contacts (dedupe by email, else name + company), honouring each row's `include`; events use `actor_type = 'import'`.
- `search_workspace(q, limit)`: prefix full-text search (`simple` config, ≤ 8 tokens) over opportunities (also matching their company), companies and contacts; limit clamped to 1–50.

Import format (schema_version 1)
- Accepted: a bare array of opportunities, or `{ format?, schema_version?, companies?, opportunities?, contacts? }` (≤ 2 MB; ≤ 500 opportunities, 1000 companies, 1000 contacts). Unknown keys are ignored, so a Carrel export (which adds `stages`, `applications`, `tasks`) imports as-is.
- Links are normalized (scheme, `www`, fragment, trailing slash and tracking parameters removed) into `source_url_normalized`. Exact link = duplicate; same title + company = possible duplicate (excluded unless the user ticks it).
- A bare company name never gets a guessed domain (job boards rarely match the employer). Date-only deadlines mean the end of that day in the profile time zone.
- The server parses and checks duplicates on preview and again on commit; the browser never sends the normalized payload.

## 7. Phase 04 implementation notes
Migrations: `20261206000300_phase04_schema.sql` and `20261206000400_phase04_rls.sql`. Tests: `supabase/tests/rls_phase04.test.sql`.

- `interviews` and `interview_participants` follow the composite FK pattern. `ends_at > starts_at`. `timezone` reuses `validate_profile_timezone()`. `ics_sequence` increments when the title, time, place, link or status changes.
- `documents`: exactly one of `storage_path` and `external_url`. A stored path must be `{user_id}/{id}`. The browser uploads the bytes straight to the private `documents` bucket (50 MB; PDF, Word, text, Markdown); the server only records the row after the object is there. Downloads are 60-second signed URLs.
- `application_documents.role` is `sent_resume`, `sent_cover_letter`, `portfolio` or `other`.
- `calendar_feeds.token_hash` is SHA-256 (32 bytes). One live row per user. Users may update `include_details` and `revoked_at` only.
- `calendar_feed(hex)` is `security definer`, granted to `anon`. It returns null for an unknown or revoked hash, and omits location and meeting links unless `include_details`. Cancelled interviews stay in the feed for 30 days as `STATUS:CANCELLED`.
- `today_interviews` is `security_invoker`: scheduled interviews whose start falls today or tomorrow in the profile time zone.

## 8. Phase 05 implementation notes
Migrations: `20261206000500_phase05_schema.sql`, `20261206000600_phase05_rls.sql`, `20261206000700_phase05_dispatch_retry.sql`, `20261206000800_phase05_column_privileges.sql`, `20261206000900_phase05_inbox_list.sql`, `20261206001000_phase05_pipeline_list.sql`, `20261206001100_phase05_calendar_list.sql`, and `20261206001200_phase05_contacts_list.sql` (the last one replaces the dispatch function). Tests: `supabase/tests/rls_phase05.test.sql`.

- `agent_grants` stores the SHA-256 of a 32-byte token, a display prefix, and a scope list. Users select, insert, delete and revoke their own rows. They cannot update the hash.
- `opportunities.submitted_by_grant_id` and `activity_events.actor_grant_id` point at the grant (`on delete set null`). Table-level insert and update are replaced by a column list that omits those two, so a user cannot forge an assistant write (`20261206000800`).
- `idempotency_keys` and `rate_limit_buckets` carry `user_id` so the owner can delete them. Only `agent_dispatch()` inserts them.
- `agent_dispatch(hash, key, request_hash, op, input)` is `security definer`, granted to `anon`. Unknown, revoked and expired tokens return 401. A missing scope returns 403. Writes require an idempotency key (replay 24h, conflict 409) and every call counts toward 60 per minute (429). `opportunity.create` always inserts `pending_review` / `source = agent`. `opportunities.list` returns up to 50 Inbox rows (title, company, link; no posting text). `applications.list` returns up to 50 live Pipeline rows (title, company, stage, link; no notes). `calendar.list` returns interviews, open tasks and deadlines in a 90-day window (no meeting link, place or notes). `contacts.list` returns up to 50 people (name, role, company, related jobs; no email, phone, link or notes). `profile.read` returns the profile. D-07.

## 9. Phase 07 implementation notes
Migrations: `20261217000100_phase07_dispatch_split.sql`, `20261217000200_phase07_claims.sql`, `20261217000300_phase07_application_ops.sql` and `20261217000400_phase07_task_contact_document_ops.sql`. Tests: `supabase/tests/rls_phase07.test.sql`.

- `agent_dispatch()` is now a dispatcher. It keeps the token check, scope check, idempotency and rate limit, and hands each operation to a private helper `agent_op_<name>(user, grant, grant_name, input)`. Helpers are `security invoker` with execute revoked from `public`, `anon` and `authenticated`, so they only run inside the dispatcher. `agent_op_spec(op)` maps each operation to its scope and whether it writes; every write needs an idempotency key.
- **application_claims** — `user_id`, `opportunity_id` (FK `(opportunity_id, user_id)`, cascade), `grant_id` (`on delete set null`), `grant_name`, `claimed_applied_at`, `evidence jsonb` (object, at most 8 KB), `status` (`pending`, `confirmed`, `rejected`), `decided_at` (set exactly when not pending). One pending claim per opportunity (partial unique index). RLS: users select their own rows; nobody inserts, updates or deletes directly.
- `confirm_claims(ids)` and `reject_claims(ids)` take up to 100 ids and return `{confirmed or rejected: [ids], skipped: [{id, reason}]}` with reasons `not_found`, `not_pending` and `no_applied_stage`. They are `security definer` so the table stays closed to direct writes, and every statement is scoped to `carrel_require_user()`; another user's id comes back as `not_found`. Confirming promotes an Inbox job or moves the existing application into the user's first stage of kind `applied`, with `applied_at` from the claim, `applied_confirmed_by = 'user'` and the evidence copied with the claim id and assistant name. Activity: `application.applied_confirmed` or `application.claim_rejected`, actor `user`.
- Agent operations: `application.move` (never into an `applied` stage unless the user already confirmed that job), `application.claim`, `task.create`, `task.complete`, `contact.create` (company reused by case-insensitive name, same email returns `exists`), `contact.update` (only listed fields; never `notes_md`; nothing recognised is `400`), `documents.list` (metadata only; never `storage_path`, `external_url` or `checksum`). `applications.list` rows add `opportunity_id` and `claim_pending`. Each write adds an `activity_events` row with `actor_type = 'agent'` and the assistant's name.
- `activity_events.subject_type` accepts `application_claim`.
