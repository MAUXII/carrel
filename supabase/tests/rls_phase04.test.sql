-- Carrel · Phase 04 · RLS and calendar feed (pgTAP)
-- Run as postgres. The transaction rolls back, including the two auth.users rows.

begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

create temp table tap_out (
  n    serial primary key,
  line text
);
grant select, insert on tap_out to public;
grant usage, select on sequence tap_out_n_seq to public;

insert into tap_out (line) select plan(16);

insert into auth.users (
  instance_id, id, aud, role, email,
  raw_app_meta_data, raw_user_meta_data,
  email_confirmed_at, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111',
   'authenticated', 'authenticated', 'p4-a@example.test',
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222',
   'authenticated', 'authenticated', 'p4-b@example.test',
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), now());

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

insert into tap_out (line) select lives_ok(
  $$ insert into public.companies (id, user_id, name)
     values ('a2000000-0000-4000-8000-0000000000a1', '11111111-1111-4111-8111-111111111111', 'Northwind') $$,
  'A inserts a company'
);

insert into tap_out (line) select lives_ok(
  -- No explicit id: since phase05_column_privileges, authenticated may not write opportunities.id.
  $$ insert into public.opportunities (user_id, company_id, title, status)
     values ('11111111-1111-4111-8111-111111111111',
             'a2000000-0000-4000-8000-0000000000a1', 'Backend Engineer', 'saved') $$,
  'A inserts an opportunity'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.applications (id, user_id, opportunity_id, stage_id)
     select 'a4000000-0000-4000-8000-0000000000a1', '11111111-1111-4111-8111-111111111111',
            o.id, s.id
     from public.pipeline_stages s
     join public.opportunities o on o.title = 'Backend Engineer'
     where s.user_id = '11111111-1111-4111-8111-111111111111' and s.kind = 'active'
     order by s.position
     limit 1 $$,
  'A opens an application'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.interviews (
       id, user_id, application_id, title, starts_at, ends_at, timezone, meeting_url
     ) values (
       'a5000000-0000-4000-8000-0000000000a1', '11111111-1111-4111-8111-111111111111',
       'a4000000-0000-4000-8000-0000000000a1', 'Screen',
       now() + interval '2 days', now() + interval '2 days' + interval '45 minutes',
       'America/Sao_Paulo', 'https://meet.example/room'
     ) $$,
  'A schedules an interview'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.interviews (user_id, application_id, title, starts_at, ends_at, timezone)
     values ('11111111-1111-4111-8111-111111111111', 'a4000000-0000-4000-8000-0000000000a1',
             'Backwards', now() + interval '3 hours', now() + interval '1 hour', 'UTC') $$,
  '23514', null::text,
  'an interview cannot end before it starts'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.documents (id, user_id, kind, title, external_url)
     values ('a6000000-0000-4000-8000-0000000000a1', '11111111-1111-4111-8111-111111111111',
             'resume', 'CV', 'https://files.example/cv.pdf') $$,
  'A saves a linked document'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.documents (id, user_id, kind, title, storage_path, mime_type, size_bytes)
     values ('a6000000-0000-4000-8000-0000000000a2', '11111111-1111-4111-8111-111111111111',
             'resume', 'Stolen path', '22222222-2222-4222-8222-222222222222/a6000000-0000-4000-8000-0000000000a2',
             'application/pdf', 12) $$,
  '23514', null::text,
  'a stored file path has to start with the owner id'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.calendar_feeds (user_id, token_hash)
     values (
       '11111111-1111-4111-8111-111111111111',
       sha256(convert_to('phase04-feed-token-phase04-feed-token-pad', 'UTF8'))
     ) $$,
  'A creates a feed from a token hash'
);

-- B cannot see A's rows.
set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';

insert into tap_out (line) select is_empty(
  $$ select 1 from public.interviews where id = 'a5000000-0000-4000-8000-0000000000a1' $$,
  'B cannot read A interview'
);

insert into tap_out (line) select is_empty(
  $$ select 1 from public.documents where id = 'a6000000-0000-4000-8000-0000000000a1' $$,
  'B cannot read A document'
);

insert into tap_out (line) select throws_ok(
  $$ insert into public.interview_participants (interview_id, contact_id, user_id)
     values ('a5000000-0000-4000-8000-0000000000a1', 'a7000000-0000-4000-8000-0000000000a1',
             '22222222-2222-4222-8222-222222222222') $$,
  '23503', null::text,
  'B cannot attach a participant to A interview'
);

-- The feed is anonymous. Details stay off.
set local role anon;
select set_config('request.jwt.claims', '', true);

insert into tap_out (line) select is(
  public.calendar_feed(encode(sha256(convert_to('phase04-feed-token-phase04-feed-token-pad', 'UTF8')), 'hex'))
    #>> '{events,0,summary}',
  'Screen · Northwind',
  'feed summary is the title and company'
);

insert into tap_out (line) select ok(
  (public.calendar_feed(encode(sha256(convert_to('phase04-feed-token-phase04-feed-token-pad', 'UTF8')), 'hex'))
    #> '{events,0,url}') = 'null'::jsonb,
  'feed hides the meeting link by default'
);

insert into tap_out (line) select ok(
  public.calendar_feed(encode(sha256(convert_to('not-the-token', 'UTF8')), 'hex')) is null,
  'an unknown token is a miss'
);

-- Revoke, then the same token is a miss.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

insert into tap_out (line) select lives_ok(
  $$ update public.calendar_feeds set revoked_at = now() where user_id = '11111111-1111-4111-8111-111111111111' $$,
  'A revokes the feed'
);

set local role anon;
select set_config('request.jwt.claims', '', true);

insert into tap_out (line) select ok(
  public.calendar_feed(encode(sha256(convert_to('phase04-feed-token-phase04-feed-token-pad', 'UTF8')), 'hex')) is null,
  'a revoked feed is a 404'
);

select * from tap_out order by n;
rollback;
