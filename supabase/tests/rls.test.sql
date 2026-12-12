-- Carrel · Phase 02 · RLS and integrity tests (pgTAP)
--
-- Runs as ONE script through a plain SQL execution tool against the hosted
-- database (no `supabase test db`, no Docker). Everything, including the
-- pgtap extension and the two test users, is rolled back at the end.
--
-- Requirements: a role that can create the pgtap extension, insert into
-- auth.users and SET ROLE authenticated/anon (the `postgres` role on Supabase).
-- The connection must NOT be read-only (the script writes, then rolls back).
--
-- Output: every TAP line is captured into the temp table tap_out and returned
-- by the last SELECT (some SQL tools only show the last result set that has
-- rows). Any line starting with "not ok" is a failure; the last lines from
-- finish() report plan mismatches or the failure count.
--
-- Fixture ids
--   user A        11111111-1111-4111-8111-111111111111
--   user B        22222222-2222-4222-8222-222222222222
--   A stage       a1000000-0000-4000-8000-000000000001   B stage   b1000000-0000-4000-8000-000000000001
--   A company     a2000000-0000-4000-8000-000000000001   B company b2000000-0000-4000-8000-000000000001
--   A opp, A opp 2, B opp, B opp 2: generated ids, kept in scratch keys a_opp, a_opp2, b_opp, b_opp2
--   A application a4000000-0000-4000-8000-000000000001   B app     b4000000-0000-4000-8000-000000000001
--   A task        a5000000-0000-4000-8000-000000000001   B task    b5000000-0000-4000-8000-000000000001
--   A event       generated id, kept in scratch key a_event

begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

create temp table tap_out (
  n    serial primary key,
  line text
);
-- Tests run under SET ROLE authenticated/anon and still write here.
grant select, insert on tap_out to public;
grant usage, select on sequence tap_out_n_seq to public;

-- Opportunity and activity event ids have no insert grant (phase05_column_privileges),
-- so the generated ids are kept here.
create temp table scratch (
  key   text primary key,
  value text not null
);
grant select, insert, update on scratch to public;

insert into tap_out (line) select plan(111);

-- ===========================================================================
-- 1. Signup trigger (as the migration owner)
-- ===========================================================================

insert into auth.users (
  instance_id, id, aud, role, email,
  raw_app_meta_data, raw_user_meta_data,
  email_confirmed_at, created_at, updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111111',
    'authenticated', 'authenticated', 'rls-a@example.test',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Ada Tester"}'::jsonb,
    now(), now(), now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-4222-8222-222222222222',
    'authenticated', 'authenticated', 'rls-b@example.test',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(), now(), now()
  );

insert into tap_out (line) select is(
  (select count(*)::int from public.profiles
    where user_id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222')),
  2,
  'signup trigger creates one profile per user'
);

insert into tap_out (line) select is(
  (select display_name from public.profiles where user_id = '11111111-1111-4111-8111-111111111111'),
  'Ada Tester',
  'display_name comes from raw_user_meta_data.full_name'
);

insert into tap_out (line) select is(
  (select display_name from public.profiles where user_id = '22222222-2222-4222-8222-222222222222'),
  'rls-b',
  'display_name falls back to the email local part'
);

insert into tap_out (line) select is(
  (select timezone from public.profiles where user_id = '11111111-1111-4111-8111-111111111111'),
  'UTC',
  'new profiles default to UTC'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.pipeline_stages where user_id = '11111111-1111-4111-8111-111111111111'),
  6,
  'signup trigger seeds 6 stages for user A'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.pipeline_stages where user_id = '22222222-2222-4222-8222-222222222222'),
  6,
  'signup trigger seeds 6 stages for user B'
);

insert into tap_out (line) select is(
  (select array_agg(kind order by position) from public.pipeline_stages
    where user_id = '11111111-1111-4111-8111-111111111111'),
  array['active', 'applied', 'interviewing', 'offer', 'closed_won', 'closed_lost'],
  'default stages have the expected kinds in order'
);

insert into tap_out (line) select is(
  has_function_privilege('authenticated', 'public.handle_new_user()', 'execute'),
  false,
  'authenticated cannot execute handle_new_user()'
);

insert into tap_out (line) select is(
  has_function_privilege('anon', 'public.handle_new_user()', 'execute'),
  false,
  'anon cannot execute handle_new_user()'
);

-- ===========================================================================
-- 2. User A creates own rows
-- ===========================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

insert into tap_out (line) select lives_ok(
  $$ insert into public.pipeline_stages (id, user_id, name, position, kind)
     values ('a1000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Test stage A', 6, 'active') $$,
  'A can insert own stage'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.companies (id, user_id, name, domain)
     values ('a2000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Northwind Labs', 'northwind.example') $$,
  'A can insert own company'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.opportunities (user_id, company_id, title, source_url, source_url_normalized)
     values
       ('11111111-1111-4111-8111-111111111111',
        'a2000000-0000-4000-8000-000000000001', 'Backend Engineer',
        'https://jobs.northwind.example/backend', 'jobs.northwind.example/backend'),
       ('11111111-1111-4111-8111-111111111111',
        null, 'Data Analyst', null, null) $$,
  'A can insert own opportunities (with and without company)'
);

insert into scratch (key, value)
select case title when 'Backend Engineer' then 'a_opp' else 'a_opp2' end, id::text
from public.opportunities where title in ('Backend Engineer', 'Data Analyst');

insert into tap_out (line) select lives_ok(
  $$ insert into public.applications (id, user_id, opportunity_id, stage_id)
     values ('a4000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
             (select value::uuid from scratch where key = 'a_opp'), 'a1000000-0000-4000-8000-000000000001') $$,
  'A can insert own application'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.tasks (id, user_id, application_id, kind, title, due_at)
     values ('a5000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
             'a4000000-0000-4000-8000-000000000001', 'follow_up', 'Follow up with Northwind', now()) $$,
  'A can insert own task'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.activity_events (user_id, actor_type, subject_type, subject_id, action)
     values ('11111111-1111-4111-8111-111111111111',
             'user', 'application', 'a4000000-0000-4000-8000-000000000001', 'application.created') $$,
  'A can insert own activity event'
);

insert into scratch (key, value)
select 'a_event', id::text from public.activity_events
where subject_id = 'a4000000-0000-4000-8000-000000000001' and action = 'application.created'
order by created_at desc limit 1;

insert into tap_out (line) select lives_ok(
  $$ update public.profiles set timezone = 'America/Sao_Paulo'
     where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'A can set a valid IANA time zone'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.profiles),
  1,
  'A sees exactly one profile (own)'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.companies),
  1,
  'A sees own company'
);

-- ===========================================================================
-- 3. User B creates own rows
-- ===========================================================================

set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';

insert into tap_out (line) select lives_ok(
  $$ insert into public.pipeline_stages (id, user_id, name, position, kind)
     values ('b1000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'Test stage B', 6, 'active') $$,
  'B can insert own stage'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.companies (id, user_id, name, domain)
     values ('b2000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'Fernhill Studio', 'northwind.example') $$,
  'B can insert a company with the same domain as A (dedupe is per user)'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.opportunities (user_id, company_id, title, source_url_normalized)
     values
       ('22222222-2222-4222-8222-222222222222',
        'b2000000-0000-4000-8000-000000000001', 'Product Designer', 'jobs.northwind.example/backend'),
       ('22222222-2222-4222-8222-222222222222',
        null, 'UX Researcher', null) $$,
  'B can insert own opportunities (same normalized URL as A is allowed)'
);

insert into scratch (key, value)
select case title when 'Product Designer' then 'b_opp' else 'b_opp2' end, id::text
from public.opportunities where title in ('Product Designer', 'UX Researcher');

insert into tap_out (line) select lives_ok(
  $$ insert into public.applications (id, user_id, opportunity_id, stage_id)
     values ('b4000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222',
             (select value::uuid from scratch where key = 'b_opp'), 'b1000000-0000-4000-8000-000000000001') $$,
  'B can insert own application'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.tasks (id, user_id, application_id, title, due_at)
     values ('b5000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222',
             'b4000000-0000-4000-8000-000000000001', 'Send portfolio', now()) $$,
  'B can insert own task'
);

-- ===========================================================================
-- 4. Cross-tenant: B against A's rows
-- ===========================================================================

-- profiles ------------------------------------------------------------------

insert into tap_out (line) select is_empty(
  $$ select 1 from public.profiles where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot select A''s profile'
);

with u as (
  update public.profiles set display_name = 'pwned'
  where user_id = '11111111-1111-4111-8111-111111111111'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot update A''s profile') from u;

insert into tap_out (line) select throws_ok(
  $$ delete from public.profiles where user_id = '11111111-1111-4111-8111-111111111111' $$,
  '42501', null::text,
  'B cannot delete profiles (no delete privilege)'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.profiles (user_id, display_name) values ('11111111-1111-4111-8111-111111111111', 'pwned') $$,
  '42501', null::text,
  'B cannot insert a profile for A'
);

-- pipeline_stages -----------------------------------------------------------

insert into tap_out (line) select is_empty(
  $$ select 1 from public.pipeline_stages where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot select A''s stages'
);

with u as (
  update public.pipeline_stages set name = 'pwned'
  where user_id = '11111111-1111-4111-8111-111111111111'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot update A''s stages') from u;

with d as (
  delete from public.pipeline_stages
  where user_id = '11111111-1111-4111-8111-111111111111'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot delete A''s stages') from d;

insert into tap_out (line) select throws_ok(
  $$ insert into public.pipeline_stages (user_id, name, position, kind)
     values ('11111111-1111-4111-8111-111111111111', 'pwned', 50, 'active') $$,
  '42501', null::text,
  'B cannot insert a stage with user_id = A'
);

-- companies -----------------------------------------------------------------

insert into tap_out (line) select is_empty(
  $$ select 1 from public.companies where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot select A''s companies'
);

with u as (
  update public.companies set name = 'pwned'
  where id = 'a2000000-0000-4000-8000-000000000001'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot update A''s company') from u;

with d as (
  delete from public.companies
  where id = 'a2000000-0000-4000-8000-000000000001'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot delete A''s company') from d;

insert into tap_out (line) select throws_ok(
  $$ insert into public.companies (user_id, name) values ('11111111-1111-4111-8111-111111111111', 'pwned') $$,
  '42501', null::text,
  'B cannot insert a company with user_id = A'
);

-- opportunities -------------------------------------------------------------

insert into tap_out (line) select is_empty(
  $$ select 1 from public.opportunities where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot select A''s opportunities'
);

insert into tap_out (line) select is_empty(
  $$ select 1 from public.opportunities
     where search @@ to_tsquery('simple'::regconfig, 'backend')
       and user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot find A''s opportunities through full-text search'
);

with u as (
  update public.opportunities set title = 'pwned'
  where user_id = '11111111-1111-4111-8111-111111111111'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot update A''s opportunities') from u;

with d as (
  delete from public.opportunities
  where user_id = '11111111-1111-4111-8111-111111111111'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot delete A''s opportunities') from d;

insert into tap_out (line) select throws_ok(
  $$ insert into public.opportunities (user_id, title) values ('11111111-1111-4111-8111-111111111111', 'pwned') $$,
  '42501', null::text,
  'B cannot insert an opportunity with user_id = A'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.opportunities (user_id, company_id, title)
     values ('22222222-2222-4222-8222-222222222222', 'a2000000-0000-4000-8000-000000000001', 'Leech') $$,
  '23503', null::text,
  'B cannot create an opportunity referencing A''s company (composite FK)'
);

insert into tap_out (line) select throws_ok(
  $$ update public.opportunities set company_id = 'a2000000-0000-4000-8000-000000000001'
     where id = (select value::uuid from scratch where key = 'b_opp') $$,
  '23503', null::text,
  'B cannot re-point own opportunity at A''s company (composite FK)'
);

-- applications --------------------------------------------------------------

insert into tap_out (line) select is_empty(
  $$ select 1 from public.applications where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot select A''s applications'
);

with u as (
  update public.applications set priority = 3
  where user_id = '11111111-1111-4111-8111-111111111111'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot update A''s applications') from u;

with d as (
  delete from public.applications
  where user_id = '11111111-1111-4111-8111-111111111111'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot delete A''s applications') from d;

insert into tap_out (line) select throws_ok(
  $$ insert into public.applications (user_id, opportunity_id, stage_id)
     values ('11111111-1111-4111-8111-111111111111', (select value::uuid from scratch where key = 'a_opp2'),
             'a1000000-0000-4000-8000-000000000001') $$,
  '42501', null::text,
  'B cannot insert an application with user_id = A'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.applications (user_id, opportunity_id, stage_id)
     values ('22222222-2222-4222-8222-222222222222', (select value::uuid from scratch where key = 'a_opp2'),
             'b1000000-0000-4000-8000-000000000001') $$,
  '23503', null::text,
  'B cannot create an application for A''s opportunity (composite FK)'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.applications (user_id, opportunity_id, stage_id)
     values ('22222222-2222-4222-8222-222222222222', (select value::uuid from scratch where key = 'b_opp2'),
             'a1000000-0000-4000-8000-000000000001') $$,
  '23503', null::text,
  'B cannot place an application in A''s stage (composite FK)'
);

-- tasks ---------------------------------------------------------------------

insert into tap_out (line) select is_empty(
  $$ select 1 from public.tasks where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot select A''s tasks'
);

with u as (
  update public.tasks set completed_at = now()
  where user_id = '11111111-1111-4111-8111-111111111111'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot update A''s tasks') from u;

with d as (
  delete from public.tasks
  where user_id = '11111111-1111-4111-8111-111111111111'
  returning 1
)
insert into tap_out (line) select is(count(*)::int, 0, 'B cannot delete A''s tasks') from d;

insert into tap_out (line) select throws_ok(
  $$ insert into public.tasks (user_id, title) values ('11111111-1111-4111-8111-111111111111', 'pwned') $$,
  '42501', null::text,
  'B cannot insert a task with user_id = A'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.tasks (user_id, application_id, title)
     values ('22222222-2222-4222-8222-222222222222', 'a4000000-0000-4000-8000-000000000001', 'Leech') $$,
  '23503', null::text,
  'B cannot create a task on A''s application (composite FK)'
);

-- activity_events -----------------------------------------------------------

insert into tap_out (line) select is_empty(
  $$ select 1 from public.activity_events where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot select A''s activity events'
);

insert into tap_out (line) select throws_ok(
  $$ update public.activity_events set action = 'pwned'
     where user_id = '11111111-1111-4111-8111-111111111111' $$,
  '42501', null::text,
  'B cannot update activity events'
);

insert into tap_out (line) select throws_ok(
  $$ delete from public.activity_events where user_id = '11111111-1111-4111-8111-111111111111' $$,
  '42501', null::text,
  'B cannot delete activity events'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.activity_events (user_id, subject_type, action)
     values ('11111111-1111-4111-8111-111111111111', 'profile', 'profile.updated') $$,
  '42501', null::text,
  'B cannot insert an activity event with user_id = A'
);

-- Today views ---------------------------------------------------------------

insert into tap_out (line) select is_empty(
  $$ select 1 from public.today_tasks where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot see A''s rows in today_tasks'
);

insert into tap_out (line) select is_empty(
  $$ select 1 from public.today_stage_counts where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot see A''s rows in today_stage_counts'
);

insert into tap_out (line) select is_empty(
  $$ select 1 from public.today_opportunities where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'B cannot see A''s rows in today_opportunities'
);

-- ===========================================================================
-- 5. anon sees and writes nothing
-- ===========================================================================

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

insert into tap_out (line) select throws_ok(
  $$ select 1 from public.profiles $$, '42501', null::text, 'anon cannot select profiles');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.pipeline_stages $$, '42501', null::text, 'anon cannot select pipeline_stages');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.companies $$, '42501', null::text, 'anon cannot select companies');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.opportunities $$, '42501', null::text, 'anon cannot select opportunities');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.applications $$, '42501', null::text, 'anon cannot select applications');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.tasks $$, '42501', null::text, 'anon cannot select tasks');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.activity_events $$, '42501', null::text, 'anon cannot select activity_events');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.today_tasks $$, '42501', null::text, 'anon cannot select today_tasks');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.today_stage_counts $$, '42501', null::text, 'anon cannot select today_stage_counts');
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.today_opportunities $$, '42501', null::text, 'anon cannot select today_opportunities');
insert into tap_out (line) select throws_ok(
  $$ insert into public.companies (user_id, name) values ('11111111-1111-4111-8111-111111111111', 'anon') $$,
  '42501', null::text, 'anon cannot insert companies');

-- ===========================================================================
-- 6. Owner-side integrity rules (as A)
-- ===========================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

-- A's rows survived B's attempts.
insert into tap_out (line) select is(
  (select name from public.companies where id = 'a2000000-0000-4000-8000-000000000001'),
  'Northwind Labs',
  'A''s company is unchanged after B''s attempts'
);

insert into tap_out (line) select is(
  (select display_name from public.profiles where user_id = '11111111-1111-4111-8111-111111111111'),
  'Ada Tester',
  'A''s profile is unchanged after B''s attempts'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.pipeline_stages),
  7,
  'A still has all 7 stages after B''s attempts'
);

-- Today views on A's own data.
insert into tap_out (line) select is(
  (select bucket from public.today_tasks where id = 'a5000000-0000-4000-8000-000000000001'),
  'today',
  'today_tasks lists A''s task due now in bucket today'
);

insert into tap_out (line) select is(
  (select application_count from public.today_stage_counts where stage_id = 'a1000000-0000-4000-8000-000000000001'),
  1,
  'today_stage_counts counts A''s application in its stage'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.today_stage_counts),
  7,
  'today_stage_counts returns every stage of A, including empty ones'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.today_opportunities where needs_review),
  2,
  'today_opportunities lists A''s two pending_review opportunities'
);

-- activity_events is append-only, even for the owner.
insert into tap_out (line) select throws_ok(
  $$ update public.activity_events set action = 'application.edited'
     where id = (select value::uuid from scratch where key = 'a_event') $$,
  '42501', null::text,
  'owner cannot update own activity event'
);

insert into tap_out (line) select throws_ok(
  $$ delete from public.activity_events where id = (select value::uuid from scratch where key = 'a_event') $$,
  '42501', null::text,
  'owner cannot delete own activity event'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.activity_events (user_id, actor_type, subject_type, action)
     values ('11111111-1111-4111-8111-111111111111', 'robot', 'application', 'application.created') $$,
  '23514', null::text,
  'activity_events.actor_type is constrained'
);

-- Applied requires reliable confirmation.
insert into tap_out (line) select throws_ok(
  $$ update public.applications set applied_at = now()
     where id = 'a4000000-0000-4000-8000-000000000001' $$,
  '23514', null::text,
  'applied_at without applied_confirmed_by is rejected'
);

insert into tap_out (line) select throws_ok(
  $$ update public.applications set applied_confirmed_by = 'user'
     where id = 'a4000000-0000-4000-8000-000000000001' $$,
  '23514', null::text,
  'applied_confirmed_by without applied_at is rejected'
);

insert into tap_out (line) select throws_ok(
  $$ update public.applications set applied_at = now(), applied_confirmed_by = 'agent_with_evidence'
     where id = 'a4000000-0000-4000-8000-000000000001' $$,
  '23514', null::text,
  'agent_with_evidence confirmation without applied_evidence is rejected'
);

insert into tap_out (line) select throws_ok(
  $$ update public.applications set applied_at = now(), applied_confirmed_by = 'someone'
     where id = 'a4000000-0000-4000-8000-000000000001' $$,
  '23514', null::text,
  'applied_confirmed_by only accepts user or agent_with_evidence'
);

insert into tap_out (line) select throws_ok(
  $$ update public.pipeline_stages set kind = 'applied'
     where id = 'a1000000-0000-4000-8000-000000000001' $$,
  '23514', null::text,
  'a stage holding unconfirmed applications cannot be re-typed as applied'
);

insert into tap_out (line) select throws_ok(
  $$ update public.applications
     set stage_id = (select id from public.pipeline_stages
                     where user_id = '11111111-1111-4111-8111-111111111111' and kind = 'applied')
     where id = 'a4000000-0000-4000-8000-000000000001' $$,
  '23514', null::text,
  'moving to an applied stage without confirmation is rejected'
);

insert into tap_out (line) select lives_ok(
  $$ update public.applications
     set stage_id = (select id from public.pipeline_stages
                     where user_id = '11111111-1111-4111-8111-111111111111' and kind = 'applied'),
         applied_at = now(),
         applied_confirmed_by = 'user'
     where id = 'a4000000-0000-4000-8000-000000000001' $$,
  'moving to an applied stage with user confirmation succeeds'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.applications (user_id, opportunity_id, stage_id, applied_at, applied_confirmed_by, applied_evidence)
     values ('11111111-1111-4111-8111-111111111111', (select value::uuid from scratch where key = 'a_opp2'),
             'a1000000-0000-4000-8000-000000000001', now(), 'agent_with_evidence',
             '{"kind":"confirmation_email","received_at":"2026-12-05T12:00:00Z"}') $$,
  'agent_with_evidence confirmation with evidence is accepted'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.applications (user_id, opportunity_id, stage_id)
     values ('11111111-1111-4111-8111-111111111111', (select value::uuid from scratch where key = 'a_opp2'),
             'a1000000-0000-4000-8000-000000000001') $$,
  '23505', null::text,
  'an opportunity can have only one application'
);

-- Time zone validation.
insert into tap_out (line) select throws_ok(
  $$ update public.profiles set timezone = 'Mars/Olympus_Mons'
     where user_id = '11111111-1111-4111-8111-111111111111' $$,
  '22023', null::text,
  'an unknown time zone is rejected'
);

insert into tap_out (line) select throws_ok(
  $$ update public.profiles set timezone = 'america/sao_paulo'
     where user_id = '11111111-1111-4111-8111-111111111111' $$,
  '22023', null::text,
  'time zone names are matched exactly (canonical IANA spelling)'
);

insert into tap_out (line) select is(
  (select timezone from public.profiles where user_id = '11111111-1111-4111-8111-111111111111'),
  'America/Sao_Paulo',
  'profile keeps the last valid time zone'
);

-- Other check constraints.
insert into tap_out (line) select throws_ok(
  $$ insert into public.opportunities (user_id, title, source_url)
     values ('11111111-1111-4111-8111-111111111111', 'XSS', 'javascript:alert(1)') $$,
  '23514', null::text,
  'opportunities.source_url must be http(s)'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.opportunities (user_id, title, salary_min, salary_max)
     values ('11111111-1111-4111-8111-111111111111', 'Inverted salary', 200, 100) $$,
  '23514', null::text,
  'salary_min cannot exceed salary_max'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.opportunities (user_id, title, source_url_normalized)
     values ('11111111-1111-4111-8111-111111111111', 'Duplicate', 'jobs.northwind.example/backend') $$,
  '23505', null::text,
  'duplicate source_url_normalized is rejected per user'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.companies (user_id, name, domain)
     values ('11111111-1111-4111-8111-111111111111', 'Northwind again', 'northwind.example') $$,
  '23505', null::text,
  'duplicate company domain is rejected per user'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.companies (user_id, name, domain)
     values ('11111111-1111-4111-8111-111111111111', 'Bad domain', 'https://Northwind.example/') $$,
  '23514', null::text,
  'company domain must be normalized'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.tasks (user_id, title, all_day) values ('11111111-1111-4111-8111-111111111111', 'No date', true) $$,
  '23514', null::text,
  'all-day tasks need a due date'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.opportunities
    where search @@ to_tsquery('simple'::regconfig, 'backend')),
  1,
  'full-text search finds A''s opportunity by title'
);

-- Deferrable stage positions.
insert into tap_out (line) select lives_ok(
  $$ update public.pipeline_stages
     set position = case position when 0 then 1 else 0 end
     where user_id = '11111111-1111-4111-8111-111111111111' and position in (0, 1) $$,
  'two stages can swap positions in one statement (deferrable unique)'
);

set constraints public.pipeline_stages_user_id_position_key immediate;

insert into tap_out (line) select throws_ok(
  $$ update public.pipeline_stages set position = 2
     where user_id = '11111111-1111-4111-8111-111111111111' and position = 3 $$,
  '23505', null::text,
  'duplicate stage positions are rejected'
);

set constraints public.pipeline_stages_user_id_position_key deferred;

-- Delete semantics of the composite FKs.
insert into tap_out (line) select throws_ok(
  $$ delete from public.pipeline_stages
     where user_id = '11111111-1111-4111-8111-111111111111' and kind = 'applied' $$,
  '23503', null::text,
  'a stage that still holds applications cannot be deleted'
);

insert into tap_out (line) select lives_ok(
  $$ delete from public.companies where id = 'a2000000-0000-4000-8000-000000000001' $$,
  'A can delete own company'
);

insert into tap_out (line) select is(
  (select company_id from public.opportunities where id = (select value::uuid from scratch where key = 'a_opp')),
  null::uuid,
  'deleting a company sets opportunities.company_id to null'
);

insert into tap_out (line) select is(
  (select user_id from public.opportunities where id = (select value::uuid from scratch where key = 'a_opp')),
  '11111111-1111-4111-8111-111111111111'::uuid,
  'deleting a company keeps opportunities.user_id'
);

insert into tap_out (line) select lives_ok(
  $$ delete from public.opportunities where id = (select value::uuid from scratch where key = 'a_opp') $$,
  'A can delete own opportunity'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.applications where id = 'a4000000-0000-4000-8000-000000000001'),
  0,
  'deleting an opportunity cascades to its application'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.tasks where id = 'a5000000-0000-4000-8000-000000000001'),
  0,
  'deleting an application cascades to its tasks'
);

-- ===========================================================================
-- 7. Account deletion cascade (as the migration owner)
-- ===========================================================================

reset role;

insert into tap_out (line) select lives_ok(
  $$ delete from auth.users where id = '22222222-2222-4222-8222-222222222222' $$,
  'deleting an auth user succeeds (stages and applications removed together)'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.pipeline_stages where user_id = '22222222-2222-4222-8222-222222222222')
  + (select count(*)::int from public.applications where user_id = '22222222-2222-4222-8222-222222222222')
  + (select count(*)::int from public.profiles where user_id = '22222222-2222-4222-8222-222222222222'),
  0,
  'account deletion removes all of the user''s rows'
);

-- ===========================================================================
-- Finish
-- ===========================================================================

insert into tap_out (line) select * from finish();

select n, line from tap_out order by n;

rollback;
