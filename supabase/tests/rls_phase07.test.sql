-- Carrel - Phase 07 - assistant writes and Applied claims (pgTAP)
-- Run as postgres. The transaction rolls back, including the auth.users rows.

begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

create temp table tap_out (
  n    serial primary key,
  line text
);
grant select, insert on tap_out to public;
grant usage, select on sequence tap_out_n_seq to public;

create temp table ids (
  name text primary key,
  id   uuid
);
grant select, insert, update on ids to public;

-- d(token, key, op, input): one assistant call. The request hash is the input text hash.
create function pg_temp.d(p_token text, p_key text, p_op text, p_input jsonb)
returns jsonb
language sql
as $$
  select public.agent_dispatch(
    encode(sha256(convert_to(p_token, 'UTF8')), 'hex'),
    p_key,
    case when p_key is null then null else encode(sha256(convert_to(p_input::text, 'UTF8')), 'hex') end,
    p_op,
    p_input
  )
$$;

create function pg_temp.id(p_name text)
returns uuid
language sql
as $$ select id from ids where name = p_name $$;

insert into tap_out (line) select plan(56);

insert into auth.users (
  instance_id, id, aud, role, email,
  raw_app_meta_data, raw_user_meta_data,
  email_confirmed_at, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000000', '71717171-7171-4171-8171-717171717171',
   'authenticated', 'authenticated', 'p7-a@example.test',
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '72727272-7272-4272-8272-727272727272',
   'authenticated', 'authenticated', 'p7-b@example.test',
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), now());

-- Fixtures, written as postgres.
insert into public.agent_grants (user_id, name, token_prefix, token_hash, scopes)
values
  ('71717171-7171-4171-8171-717171717171', 'Helper', 'p7helper',
   sha256(convert_to('p7-helper-token', 'UTF8')),
   array['applications:read', 'applications:write', 'applications:confirm_applied',
         'tasks:write', 'contacts:write', 'documents:read']),
  ('71717171-7171-4171-8171-717171717171', 'Narrow', 'p7narrow',
   sha256(convert_to('p7-narrow-token', 'UTF8')), array['applications:read']),
  ('72727272-7272-4272-8272-727272727272', 'Other', 'p7other0',
   sha256(convert_to('p7-other-token', 'UTF8')),
   array['applications:write', 'applications:confirm_applied', 'tasks:write', 'contacts:write', 'documents:read']);

with o as (
  insert into public.opportunities (user_id, title, source, status, source_url, source_url_normalized)
  values
    ('71717171-7171-4171-8171-717171717171', 'Inbox job', 'manual', 'pending_review',
     'https://jobs.example.test/1', 'jobs.example.test/1'),
    ('71717171-7171-4171-8171-717171717171', 'Pipeline job', 'manual', 'converted', null, null),
    ('71717171-7171-4171-8171-717171717171', 'Second inbox job', 'manual', 'pending_review', null, null),
    ('72727272-7272-4272-8272-727272727272', 'B job', 'manual', 'pending_review', null, null)
  returning id, title
)
insert into ids select title, id from o;

insert into ids
select 'stage:' || s.kind || ':' || case when s.user_id = '71717171-7171-4171-8171-717171717171' then 'a' else 'b' end, s.id
from public.pipeline_stages s
where s.user_id in ('71717171-7171-4171-8171-717171717171', '72727272-7272-4272-8272-727272727272');

with a as (
  insert into public.applications (user_id, opportunity_id, stage_id, position)
  values ('71717171-7171-4171-8171-717171717171', pg_temp.id('Pipeline job'), pg_temp.id('stage:active:a'), 1024)
  returning id
)
insert into ids select 'app', id from a;

with d as (
  insert into public.documents (user_id, kind, title, external_url)
  values ('71717171-7171-4171-8171-717171717171', 'resume', 'Resume 2026', 'https://files.example.test/resume')
  returning id
)
insert into ids select 'doc', id from d;

insert into public.contacts (user_id, full_name, email, notes_md)
values ('71717171-7171-4171-8171-717171717171', 'Dana Recruiter', 'dana@example.test', 'private note');
insert into ids select 'contact', id from public.contacts where full_name = 'Dana Recruiter';

-- Assistant calls run as postgres: agent_dispatch is SECURITY DEFINER, so the caller role
-- does not change what it can reach. Checks that a role is refused switch to anon.
set local role anon;
select set_config('request.jwt.claims', '', true);

-- ---------------------------------------------------------------------------
-- Task 1: the split dispatcher still answers the old operations.
-- ---------------------------------------------------------------------------

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', null, 'nope.op', '{}'::jsonb) ->> 'error',
  'unknown_operation',
  'an unknown operation is refused'
);

insert into tap_out (line) select throws_ok(
  $$ select public.agent_op_profile_read(gen_random_uuid(), null, 'x', '{}'::jsonb) $$,
  '42501', null::text,
  'anon cannot call an operation helper directly'
);
reset role;

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', null, 'applications.list', '{}'::jsonb) #>> '{body,applications,0,opportunity_id}',
  pg_temp.id('Pipeline job')::text,
  'applications.list returns opportunity_id'
);

insert into tap_out (line) select is(
  jsonb_array_length(pg_temp.d('p7-helper-token', null, 'applications.list', '{}'::jsonb) #> '{body,stages}'),
  6,
  'applications.list returns the user stages'
);

-- ---------------------------------------------------------------------------
-- Task 3: application.move
-- ---------------------------------------------------------------------------

insert into tap_out (line) select is(
  pg_temp.d('p7-narrow-token', 'm0', 'application.move',
    jsonb_build_object('application_id', pg_temp.id('app'), 'stage_id', pg_temp.id('stage:interviewing:a'))) ->> 'status',
  '403',
  'move needs applications:write'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', null, 'application.move',
    jsonb_build_object('application_id', pg_temp.id('app'), 'stage_id', pg_temp.id('stage:interviewing:a'))) ->> 'error',
  'idempotency_key_required',
  'move needs an idempotency key'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'm1', 'application.move',
    jsonb_build_object('application_id', pg_temp.id('app'), 'stage_id', pg_temp.id('stage:applied:a'))) ->> 'error',
  'applied_needs_user',
  'an assistant cannot move an unconfirmed application into Applied'
);

insert into tap_out (line) select is(
  (select stage_id from public.applications where id = pg_temp.id('app')),
  pg_temp.id('stage:active:a'),
  'the refused move left the stage unchanged'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'm2', 'application.move',
    jsonb_build_object('application_id', pg_temp.id('app'), 'stage_id', pg_temp.id('stage:interviewing:a'))) #>> '{body,result}',
  'moved',
  'an assistant moves an application to Interviewing'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'm2', 'application.move',
    jsonb_build_object('application_id', pg_temp.id('app'), 'stage_id', pg_temp.id('stage:interviewing:a'))) ->> 'replayed',
  'true',
  'the same move key replays'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'm2', 'application.move',
    jsonb_build_object('application_id', pg_temp.id('app'), 'stage_id', pg_temp.id('stage:offer:a'))) ->> 'status',
  '409',
  'the same move key with another body conflicts'
);

insert into tap_out (line) select is(
  (select count(*)::int from public.activity_events
   where subject_id = pg_temp.id('app') and action = 'application.stage_changed' and actor_type = 'agent'),
  1,
  'the move is logged once as the agent'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-other-token', 'm3', 'application.move',
    jsonb_build_object('application_id', pg_temp.id('app'), 'stage_id', pg_temp.id('stage:offer:b'))) ->> 'status',
  '404',
  'another user cannot move this application'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'm4', 'application.move',
    jsonb_build_object('application_id', pg_temp.id('app'), 'stage_id', pg_temp.id('stage:offer:b'))) ->> 'status',
  '404',
  'an assistant cannot move into another user stage'
);

-- ---------------------------------------------------------------------------
-- Task 3: application.claim
-- ---------------------------------------------------------------------------

insert into tap_out (line) select is(
  pg_temp.d('p7-narrow-token', 'c0', 'application.claim',
    jsonb_build_object('opportunity_id', pg_temp.id('Inbox job'), 'applied_at', now() - interval '1 day',
      'evidence', jsonb_build_object('kind', 'confirmation_email', 'observed_at', now(),
        'source', 'jobs@example.test', 'summary', 'Thanks for applying'))) ->> 'status',
  '403',
  'claim needs applications:confirm_applied'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'c1', 'application.claim',
    jsonb_build_object('opportunity_id', pg_temp.id('Inbox job'), 'applied_at', now() - interval '1 day',
      'evidence', jsonb_build_object('kind', 'screenshot', 'observed_at', now(),
        'source', 'jobs@example.test', 'summary', 'Thanks for applying'))) ->> 'error',
  'invalid_input',
  'an unknown evidence kind is refused'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'c2', 'application.claim',
    jsonb_build_object('opportunity_id', pg_temp.id('Inbox job'), 'applied_at', now() + interval '1 day',
      'evidence', jsonb_build_object('kind', 'confirmation_email', 'observed_at', now(),
        'source', 'jobs@example.test', 'summary', 'Thanks for applying'))) ->> 'error',
  'invalid_input',
  'a future applied_at is refused'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'c3', 'application.claim',
    jsonb_build_object('source_url_normalized', 'jobs.example.test/1', 'applied_at', now() - interval '1 day',
      'evidence', jsonb_build_object('kind', 'confirmation_email', 'observed_at', now(),
        'source', 'jobs@example.test', 'reference', 'msg-1', 'summary', 'Thanks for applying'))) #>> '{body,result}',
  'claimed',
  'an assistant claims an Inbox job by its link'
);

insert into ids select 'claim:inbox', id from public.application_claims where opportunity_id = pg_temp.id('Inbox job');

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'c4', 'application.claim',
    jsonb_build_object('opportunity_id', pg_temp.id('Inbox job'), 'applied_at', now() - interval '2 days',
      'evidence', jsonb_build_object('kind', 'other', 'observed_at', now(),
        'source', 'portal', 'summary', 'Again'))) ->> 'error',
  'claim_pending',
  'a second pending claim for the same job is refused'
);

insert into tap_out (line) select ok(
  not exists (select 1 from public.applications where opportunity_id = pg_temp.id('Inbox job')),
  'a claim creates no application'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-other-token', 'c5', 'application.claim',
    jsonb_build_object('opportunity_id', pg_temp.id('Second inbox job'), 'applied_at', now() - interval '1 day',
      'evidence', jsonb_build_object('kind', 'other', 'observed_at', now(),
        'source', 'portal', 'summary', 'Applied'))) ->> 'status',
  '404',
  'another user cannot claim this job'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'c6', 'application.claim',
    jsonb_build_object('opportunity_id', pg_temp.id('Pipeline job'), 'applied_at', now() - interval '3 days',
      'evidence', jsonb_build_object('kind', 'ats_portal', 'observed_at', now(),
        'source', 'https://ats.example.test', 'reference', 'A-48213', 'summary', 'Application received'))) #>> '{body,result}',
  'claimed',
  'an assistant claims a Pipeline job'
);
insert into ids select 'claim:pipeline', id from public.application_claims where opportunity_id = pg_temp.id('Pipeline job');

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'c7', 'application.claim',
    jsonb_build_object('opportunity_id', pg_temp.id('Second inbox job'), 'applied_at', now() - interval '1 day',
      'evidence', jsonb_build_object('kind', 'other', 'observed_at', now(),
        'source', 'portal', 'summary', 'Applied'))) #>> '{body,result}',
  'claimed',
  'an assistant claims a second Inbox job'
);
insert into ids select 'claim:second', id from public.application_claims where opportunity_id = pg_temp.id('Second inbox job');

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', null, 'applications.list', '{}'::jsonb) #>> '{body,applications,0,claim_pending}',
  'true',
  'applications.list shows the pending claim'
);

-- ---------------------------------------------------------------------------
-- Task 2: claims are read-only to users; confirm and reject.
-- ---------------------------------------------------------------------------

set local role anon;
insert into tap_out (line) select throws_ok(
  $$ select 1 from public.application_claims $$,
  '42501', null::text,
  'anon cannot read claims'
);

insert into tap_out (line) select throws_ok(
  $$ select public.confirm_claims(array[gen_random_uuid()]) $$,
  '42501', null::text,
  'anon cannot confirm claims'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"72727272-7272-4272-8272-727272727272","role":"authenticated"}';

insert into tap_out (line) select is_empty(
  $$ select 1 from public.application_claims $$,
  'B cannot see A claims'
);

insert into tap_out (line) select is(
  public.confirm_claims(array[pg_temp.id('claim:inbox')]) #>> '{skipped,0,reason}',
  'not_found',
  'B cannot confirm A claim'
);

set local request.jwt.claims = '{"sub":"71717171-7171-4171-8171-717171717171","role":"authenticated"}';

insert into tap_out (line) select is(
  (select count(*)::int from public.application_claims where status = 'pending'),
  3,
  'A sees own pending claims'
);

insert into tap_out (line) select throws_ok(
  $$ update public.application_claims set status = 'confirmed' $$,
  '42501', null::text,
  'A cannot update a claim directly'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.application_claims (user_id, opportunity_id, grant_name, claimed_applied_at, evidence)
     values ('71717171-7171-4171-8171-717171717171', gen_random_uuid(), 'x', now(), '{}') $$,
  '42501', null::text,
  'A cannot insert a claim directly'
);

insert into tap_out (line) select is(
  public.reject_claims(array[pg_temp.id('claim:second')]) #>> '{rejected,0}',
  pg_temp.id('claim:second')::text,
  'A rejects a claim'
);

insert into tap_out (line) select is(
  public.confirm_claims(array[pg_temp.id('claim:second')]) #>> '{skipped,0,reason}',
  'not_pending',
  'a rejected claim cannot be confirmed'
);

insert into tap_out (line) select is(
  jsonb_array_length(public.confirm_claims(array[pg_temp.id('claim:inbox'), pg_temp.id('claim:pipeline'), gen_random_uuid()]) -> 'confirmed'),
  2,
  'A confirms two claims in one batch; the unknown id is skipped'
);

insert into tap_out (line) select is(
  (select s.kind from public.applications a join public.pipeline_stages s on s.id = a.stage_id
   where a.opportunity_id = pg_temp.id('Inbox job')),
  'applied',
  'the Inbox job is now an application in Applied'
);

insert into tap_out (line) select is(
  (select applied_confirmed_by from public.applications where opportunity_id = pg_temp.id('Inbox job')),
  'user',
  'the user is recorded as the confirmer'
);

insert into tap_out (line) select is(
  (select applied_evidence ->> 'claim_id' from public.applications where opportunity_id = pg_temp.id('Inbox job')),
  pg_temp.id('claim:inbox')::text,
  'the evidence keeps the claim id'
);

insert into tap_out (line) select is(
  (select status from public.opportunities where id = pg_temp.id('Inbox job')),
  'converted',
  'the claimed Inbox job left the Inbox'
);

insert into tap_out (line) select is(
  (select s.kind from public.applications a join public.pipeline_stages s on s.id = a.stage_id
   where a.id = pg_temp.id('app')),
  'applied',
  'the Pipeline application moved into Applied'
);

insert into tap_out (line) select is(
  (select actor_type from public.activity_events
   where subject_id = pg_temp.id('app') and action = 'application.applied_confirmed'),
  'user',
  'confirmation is logged as the user'
);

reset role;
select set_config('request.jwt.claims', '', true);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'm5', 'application.move',
    jsonb_build_object('application_id', pg_temp.id('app'), 'stage_id', pg_temp.id('stage:interviewing:a'))) #>> '{body,result}',
  'moved',
  'a confirmed application can move on'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'm6', 'application.move',
    jsonb_build_object('application_id', pg_temp.id('app'), 'stage_id', pg_temp.id('stage:applied:a'))) #>> '{body,result}',
  'moved',
  'a confirmed application may go back to Applied'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'c8', 'application.claim',
    jsonb_build_object('opportunity_id', pg_temp.id('Pipeline job'), 'applied_at', now() - interval '1 day',
      'evidence', jsonb_build_object('kind', 'other', 'observed_at', now(),
        'source', 'portal', 'summary', 'Again'))) ->> 'error',
  'already_applied',
  'a confirmed job cannot be claimed again'
);

-- ---------------------------------------------------------------------------
-- Task 4: tasks, contacts, documents
-- ---------------------------------------------------------------------------

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 't1', 'task.create',
    jsonb_build_object('title', 'Follow up with Initech', 'kind', 'follow_up',
      'application_id', pg_temp.id('app'), 'due_at', now() + interval '3 days')) #>> '{body,result}',
  'created',
  'an assistant creates a follow-up'
);
insert into ids select 'task', id from public.tasks where title = 'Follow up with Initech';

insert into tap_out (line) select is(
  pg_temp.d('p7-other-token', 't2', 'task.create',
    jsonb_build_object('title', 'Sneaky', 'application_id', pg_temp.id('app'))) ->> 'status',
  '404',
  'another user cannot attach a task to this application'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 't3', 'task.create',
    jsonb_build_object('title', 'No date', 'all_day', true)) ->> 'error',
  'invalid_input',
  'all_day without due_at is refused'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 't4', 'task.complete', jsonb_build_object('task_id', pg_temp.id('task'))) #>> '{body,result}',
  'completed',
  'an assistant completes a task'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 't5', 'task.complete', jsonb_build_object('task_id', pg_temp.id('task'))) #>> '{body,result}',
  'already_completed',
  'completing twice is safe'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'k1', 'contact.create',
    jsonb_build_object('full_name', 'Sam Manager', 'company', 'Initech', 'email', 'sam@initech.example')) #>> '{body,result}',
  'created',
  'an assistant creates a contact'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'k2', 'contact.create',
    jsonb_build_object('full_name', 'Dana R.', 'email', 'DANA@example.test')) #>> '{body,result}',
  'exists',
  'the same email returns the existing contact'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'k3', 'contact.update', jsonb_build_object('contact_id', pg_temp.id('contact'))) ->> 'error',
  'invalid_input',
  'an update without fields is refused'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', 'k4', 'contact.update',
    jsonb_build_object('contact_id', pg_temp.id('contact'), 'role', 'Talent partner', 'notes_md', 'overwrite')) #>> '{body,result}',
  'updated',
  'an assistant updates a contact role'
);

insert into tap_out (line) select is(
  (select notes_md from public.contacts where id = pg_temp.id('contact')),
  'private note',
  'contact notes are never written by an assistant'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-other-token', 'k5', 'contact.update',
    jsonb_build_object('contact_id', pg_temp.id('contact'), 'role', 'Hacked')) ->> 'status',
  '404',
  'another user cannot update this contact'
);

insert into tap_out (line) select is(
  pg_temp.d('p7-helper-token', null, 'documents.list', '{}'::jsonb) #>> '{body,documents,0,title}',
  'Resume 2026',
  'an assistant lists document titles'
);

insert into tap_out (line) select ok(
  not (pg_temp.d('p7-helper-token', null, 'documents.list', '{}'::jsonb) #> '{body,documents,0}' ?| array['storage_path', 'external_url', 'checksum']),
  'document links and paths never reach an assistant'
);

select * from tap_out order by n;
rollback;
