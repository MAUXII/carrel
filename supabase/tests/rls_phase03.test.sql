-- Carrel · Phase 03 · RLS, integrity and workflow-function tests (pgTAP)
--
-- Same harness as rls.test.sql: one script, run as `postgres` through a plain
-- SQL tool, everything rolled back at the end. TAP lines are collected in the
-- temp table tap_out.
--
-- Fixture ids
--   user A     11111111-1111-4111-8111-111111111111   user B 22222222-2222-4222-8222-222222222222
--   A company  a2000000-0000-4000-8000-000000000001
--   A opp      generated id, kept in scratch key 'opp' (https://jobs.northwind.example/backend)
--   A contact  a7000000-0000-4000-8000-000000000001
--   A import   a8000000-0000-4000-8000-000000000001
--   B contact  b7000000-0000-4000-8000-000000000001

begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

create temp table tap_out (
  n    serial primary key,
  line text
);
grant select, insert on tap_out to public;
grant usage, select on sequence tap_out_n_seq to public;

-- Scratch values shared between steps (ids returned by functions).
create temp table scratch (
  key   text primary key,
  value text
);
grant select, insert, update on scratch to public;

insert into tap_out (line) select plan(55);

-- ===========================================================================
-- 0. Users (signup trigger seeds 6 stages each)
-- ===========================================================================

insert into auth.users (
  instance_id, id, aud, role, email,
  raw_app_meta_data, raw_user_meta_data,
  email_confirmed_at, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111',
   'authenticated', 'authenticated', 'p3-a@example.test',
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222',
   'authenticated', 'authenticated', 'p3-b@example.test',
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), now());

-- ===========================================================================
-- 1. User A builds a small workspace
-- ===========================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

insert into tap_out (line) select lives_ok(
  $$ insert into public.companies (id, user_id, name, domain, industry)
     values ('a2000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
             'Northwind Labs', 'northwind.example', 'Robotics') $$,
  'A inserts a company'
);

insert into tap_out (line) select lives_ok(
  -- No explicit id: authenticated may not write opportunities.id (phase05_column_privileges).
  $$ insert into public.opportunities (user_id, company_id, title, source_url, source_url_normalized)
     values ('11111111-1111-4111-8111-111111111111',
             'a2000000-0000-4000-8000-000000000001', 'Backend Engineer',
             'https://jobs.northwind.example/backend', 'jobs.northwind.example/backend') $$,
  'A inserts an opportunity'
);

insert into scratch (key, value)
select 'opp', id::text from public.opportunities where source_url_normalized = 'jobs.northwind.example/backend';

insert into tap_out (line) select lives_ok(
  $$ insert into public.job_snapshots (user_id, opportunity_id, content_text, content_hash, source_url)
     values ('11111111-1111-4111-8111-111111111111', (select value::uuid from scratch where key = 'opp'),
             'We build robots. Postgres and TypeScript.', 'client-supplied-value',
             'https://jobs.northwind.example/backend') $$,
  'A inserts a job snapshot (client hash is ignored)'
);

insert into tap_out (line) select is(
  (select content_hash from public.job_snapshots where opportunity_id = (select value::uuid from scratch where key = 'opp')),
  encode(sha256(convert_to('We build robots. Postgres and TypeScript.', 'UTF8')), 'hex'),
  'snapshot content_hash is sha256(content_text), set by the trigger'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.job_snapshots (user_id, opportunity_id, content_text)
     values ('11111111-1111-4111-8111-111111111111', (select value::uuid from scratch where key = 'opp'),
             'We build robots. Postgres and TypeScript.') $$,
  '23505', null::text,
  'identical snapshot text for the same opportunity is rejected'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.contacts (id, user_id, company_id, full_name, role, email)
     values ('a7000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
             'a2000000-0000-4000-8000-000000000001', 'Grace Recruiter', 'Talent partner',
             'grace@northwind.example') $$,
  'A inserts a contact at own company'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.contacts (user_id, full_name, email)
     values ('11111111-1111-4111-8111-111111111111', 'Bad Email', 'not-an-email') $$,
  '23514', null::text,
  'contact email format is checked'
);

-- promote_opportunity --------------------------------------------------------

insert into scratch (key, value)
select 'app', public.promote_opportunity((select value::uuid from scratch where key = 'opp'))::text;

insert into tap_out (line) select is(
  (select s.kind from public.applications a join public.pipeline_stages s on s.id = a.stage_id
    where a.id = (select value::uuid from scratch where key = 'app')),
  'active',
  'promote_opportunity puts the application in the first active stage'
);

insert into tap_out (line) select is(
  (select status from public.opportunities where id = (select value::uuid from scratch where key = 'opp')),
  'converted',
  'promote_opportunity marks the opportunity converted'
);

insert into tap_out (line) select is(
  public.promote_opportunity((select value::uuid from scratch where key = 'opp'))::text,
  (select value from scratch where key = 'app'),
  'promote_opportunity is idempotent (returns the same application)'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.activity_events
    where subject_id = (select value::uuid from scratch where key = 'app') and action = 'application.created'),
  1,
  'promote_opportunity logs application.created once'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.application_contacts (application_id, contact_id, user_id, role)
     select value::uuid, 'a7000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'recruiter'
     from scratch where key = 'app' $$,
  'A links own contact to own application'
);

-- move_application -----------------------------------------------------------

insert into tap_out (line) select throws_ok(
  $$ select public.move_application(
       (select value::uuid from scratch where key = 'app'),
       (select id from public.pipeline_stages where kind = 'applied' limit 1),
       2048, null) $$,
  '23514', null::text,
  'move_application into an applied stage without a confirmed date is rejected'
);

insert into tap_out (line) select lives_ok(
  $$ select public.move_application(
       (select value::uuid from scratch where key = 'app'),
       (select id from public.pipeline_stages where kind = 'applied' limit 1),
       2048, '2026-12-01T12:00:00Z') $$,
  'move_application into an applied stage with an explicit date succeeds'
);

insert into tap_out (line) select is(
  (select applied_confirmed_by || ' ' || to_char(applied_at at time zone 'UTC', 'YYYY-MM-DD')
     from public.applications where id = (select value::uuid from scratch where key = 'app')),
  'user 2026-12-01',
  'the move records applied_at and applied_confirmed_by = user'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.activity_events
    where subject_id = (select value::uuid from scratch where key = 'app')
      and action in ('application.applied_confirmed', 'application.stage_changed')),
  2,
  'the move logs applied_confirmed and stage_changed'
);

-- Import ------------------------------------------------------------------------

insert into tap_out (line) select lives_ok(
  $$ insert into public.imports (id, user_id, source, schema_version, payload)
     values ('a8000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'paste', 1,
       '{"companies": [{"include": true, "name": "Quarry Analytics", "domain": "quarry.example"}],
         "opportunities": [
           {"include": true, "title": "Backend Engineer (again)", "source_url": "https://jobs.northwind.example/backend",
            "source_url_normalized": "jobs.northwind.example/backend", "company": {"name": "Northwind Labs", "domain": "northwind.example"}},
           {"include": true, "title": "Data Analyst", "source_url": "https://quarry.example/jobs/42",
            "source_url_normalized": "quarry.example/jobs/42", "company": {"name": "quarry analytics"},
            "snapshot_text": "SQL every day.", "work_mode": "remote"},
           {"include": false, "title": "Skipped role"}
         ],
         "contacts": [
           {"include": true, "full_name": "Grace Recruiter", "email": "GRACE@northwind.example"},
           {"include": true, "full_name": "Quinn Manager", "role": "Hiring manager", "company": {"name": "Quarry Analytics", "domain": "quarry.example"}}
         ]}'::jsonb) $$,
  'A stores a previewed import'
);

insert into scratch (key, value)
select 'report', public.commit_import('a8000000-0000-4000-8000-000000000001')::text;

insert into tap_out (line) select is(
  (select value::jsonb from scratch where key = 'report'),
  '{"companies": 1, "opportunities": 1, "snapshots": 1, "contacts": 1, "duplicates": 2, "skipped": 1}'::jsonb,
  'commit_import report: 1 new opportunity, URL and email duplicates skipped'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.companies where lower(name) = 'quarry analytics'),
  1,
  'commit_import reuses the company by domain, then by case-insensitive name'
);

insert into tap_out (line) select is(
  (select o.source || ' ' || o.status || ' ' || c.name from public.opportunities o
     join public.companies c on c.id = o.company_id where o.source_url_normalized = 'quarry.example/jobs/42'),
  'import pending_review Quarry Analytics',
  'imported opportunity lands in Inbox (pending_review) linked to its company'
);

insert into tap_out (line) select is(
  (select status from public.imports where id = 'a8000000-0000-4000-8000-000000000001'),
  'committed',
  'commit_import marks the import committed'
);

insert into tap_out (line) select throws_ok(
  $$ select public.commit_import('a8000000-0000-4000-8000-000000000001') $$,
  '23514', null::text,
  'a committed import cannot be committed again'
);

insert into tap_out (line) select throws_ok(
  $$ update public.imports set status = 'discarded' where id = 'a8000000-0000-4000-8000-000000000001' $$,
  '23514', null::text,
  'a committed import cannot change status'
);

-- Search ------------------------------------------------------------------------

insert into tap_out (line) select is(
  (select count(*)::int from public.search_workspace('north')),
  3,
  'search "north" finds the company, its opportunity (by company name) and nothing else'
);

insert into tap_out (line) select ok(
  exists (select 1 from public.search_workspace('graC') where kind = 'contact'),
  'search is case-insensitive prefix search over contacts'
);

insert into tap_out (line) select lives_ok(
  $$ select * from public.search_workspace($q$') | !: & <-> * '$q$) $$,
  'tsquery operators in user input do not raise errors'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.search_workspace('')),
  0,
  'empty search returns nothing'
);

-- Immutability ------------------------------------------------------------------

insert into tap_out (line) select throws_ok(
  $$ update public.job_snapshots set content_text = 'changed' $$,
  '42501', null::text,
  'A cannot update a job snapshot (no update privilege)'
);

insert into tap_out (line) select throws_ok(
  $$ delete from public.job_snapshots $$,
  '42501', null::text,
  'A cannot delete a job snapshot directly (no delete privilege)'
);

-- ===========================================================================
-- 2. User B against A's rows
-- ===========================================================================

set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';

insert into tap_out (line) select lives_ok(
  $$ insert into public.contacts (id, user_id, full_name, email)
     values ('b7000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222',
             'Grace Recruiter', 'grace@northwind.example') $$,
  'B can store a contact with the same email as A (per-user data)'
);

insert into tap_out (line) select is_empty(
  $$ select 1 from public.contacts where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot select A''s contacts'
);

with u as (
  update public.contacts set full_name = 'pwned'
  where id = 'a7000000-0000-4000-8000-000000000001'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot update A''s contact') from u;

with d as (
  delete from public.contacts where id = 'a7000000-0000-4000-8000-000000000001' returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot delete A''s contact') from d;

insert into tap_out (line) select throws_ok(
  $$ insert into public.contacts (user_id, full_name)
     values ('11111111-1111-4111-8111-111111111111', 'planted') $$,
  '42501', null::text,
  'B cannot insert a contact owned by A'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.contacts (user_id, company_id, full_name)
     values ('22222222-2222-4222-8222-222222222222', 'a2000000-0000-4000-8000-000000000001', 'cross') $$,
  '23503', null::text,
  'B cannot attach a contact to A''s company (composite FK)'
);

insert into tap_out (line) select is_empty(
  $$ select 1 from public.job_snapshots $$,
  'B cannot select A''s job snapshots'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.job_snapshots (user_id, opportunity_id, content_text)
     values ('22222222-2222-4222-8222-222222222222', (select value::uuid from scratch where key = 'opp'), 'planted') $$,
  '23503', null::text,
  'B cannot add a snapshot to A''s opportunity (composite FK)'
);

insert into tap_out (line) select is_empty(
  $$ select 1 from public.application_contacts $$,
  'B cannot select A''s application contacts'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.application_contacts (application_id, contact_id, user_id)
     select value::uuid, 'b7000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222'
     from scratch where key = 'app' $$,
  '23503', null::text,
  'B cannot link a contact to A''s application (composite FK)'
);

insert into tap_out (line) select is_empty(
  $$ select 1 from public.imports $$,
  'B cannot select A''s imports'
);

insert into tap_out (line) select throws_ok(
  $$ select public.commit_import('a8000000-0000-4000-8000-000000000001') $$,
  'P0002', null::text,
  'B cannot commit A''s import'
);

insert into tap_out (line) select throws_ok(
  $$ select public.promote_opportunity((select value::uuid from scratch where key = 'opp')) $$,
  'P0002', null::text,
  'B cannot promote A''s opportunity'
);

insert into tap_out (line) select throws_ok(
  $$ select public.move_application(
       (select value::uuid from scratch where key = 'app'),
       (select id from public.pipeline_stages limit 1), 1, null) $$,
  'P0002', null::text,
  'B cannot move A''s application'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.search_workspace('north')),
  1,
  'B''s search only returns B''s own rows (own contact by email)'
);

-- ===========================================================================
-- 3. anon
-- ===========================================================================

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

insert into tap_out (line) select throws_ok(
  $$ select 1 from public.contacts $$, '42501', null::text, 'anon cannot select contacts');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.job_snapshots $$, '42501', null::text, 'anon cannot select job_snapshots');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.application_contacts $$, '42501', null::text, 'anon cannot select application_contacts');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.imports $$, '42501', null::text, 'anon cannot select imports');
insert into tap_out (line) select throws_ok(
  $$ select * from public.search_workspace('north') $$, '42501', null::text, 'anon cannot call search_workspace');
insert into tap_out (line) select throws_ok(
  $$ select public.promote_opportunity((select value::uuid from scratch where key = 'opp')) $$,
  '42501', null::text, 'anon cannot call promote_opportunity');

-- ===========================================================================
-- 4. A's data survived, cascades work
-- ===========================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

insert into tap_out (line) select is(
  (select full_name from public.contacts where id = 'a7000000-0000-4000-8000-000000000001'),
  'Grace Recruiter',
  'A''s contact is unchanged after B''s attempts'
);

insert into tap_out (line) select lives_ok(
  $$ delete from public.companies where id = 'a2000000-0000-4000-8000-000000000001' $$,
  'A can delete own company'
);

insert into tap_out (line) select is(
  (select company_id from public.contacts where id = 'a7000000-0000-4000-8000-000000000001'),
  null::uuid,
  'deleting a company keeps its contacts and clears company_id'
);

insert into tap_out (line) select lives_ok(
  $$ delete from public.opportunities where id = (select value::uuid from scratch where key = 'opp') $$,
  'A can delete own opportunity'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.job_snapshots where opportunity_id = (select value::uuid from scratch where key = 'opp'))
  + (select count(*)::int from public.application_contacts),
  0,
  'deleting an opportunity removes its snapshots, application and application contacts'
);

-- ===========================================================================
-- Finish
-- ===========================================================================

reset role;

insert into tap_out (line) select * from finish();

select n, line from tap_out order by n;

rollback;
