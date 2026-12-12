-- Carrel · Phase 05 · RLS and assistant dispatch (pgTAP)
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

create temp table rate_probe (
  n int primary key,
  status int
);
grant select, insert on rate_probe to public;

insert into tap_out (line) select plan(31);

insert into auth.users (
  instance_id, id, aud, role, email,
  raw_app_meta_data, raw_user_meta_data,
  email_confirmed_at, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111',
   'authenticated', 'authenticated', 'p5-a@example.test',
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222',
   'authenticated', 'authenticated', 'p5-b@example.test',
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), now());

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

insert into public.agent_grants (user_id, name, token_prefix, token_hash, scopes)
values
  ('11111111-1111-4111-8111-111111111111', 'Scout', 'phase05-',
   sha256(convert_to('phase05-scout-token', 'UTF8')), array['opportunities:write', 'opportunities:read', 'applications:read', 'calendar:read', 'contacts:read']),
  ('11111111-1111-4111-8111-111111111111', 'Reader', 'reader00',
   sha256(convert_to('phase05-reader-token', 'UTF8')), array['profile:read']),
  ('11111111-1111-4111-8111-111111111111', 'Limiter', 'limiter0',
   sha256(convert_to('phase05-limiter-token', 'UTF8')), array['opportunities:write']);

insert into tap_out (line) select throws_ok(
  $$ insert into public.opportunities (user_id, title, source, submitted_by_grant_id)
     values ('11111111-1111-4111-8111-111111111111', 'Forged', 'manual',
             'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null::text,
  'A cannot forge an assistant submission'
);

set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';

insert into tap_out (line) select is_empty(
  $$ select 1 from public.agent_grants $$,
  'B cannot read A grants'
);

set local role anon;
select set_config('request.jwt.claims', '', true);

insert into tap_out (line) select throws_ok(
  $$ select 1 from public.agent_grants $$,
  '42501', null::text,
  'anon cannot read grants'
);

insert into tap_out (line) select is(
  (public.agent_dispatch('abcd', null, null, 'profile.read', '{}'::jsonb) ->> 'status'),
  '401',
  'a bad token is unauthorized'
);

insert into tap_out (line) select is(
  (public.agent_dispatch(
    encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
    'job-1', repeat('ab', 32), 'opportunity.create',
    '{"title":"Staff Engineer","company_name":"Initech"}'::jsonb
  ) ->> 'status'),
  '201',
  'assistant write is created'
);

insert into tap_out (line) select is(
  public.agent_dispatch(
    encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
    null, null, 'opportunities.list', '{}'::jsonb
  ) #>> '{body,opportunities,0,title}',
  'Staff Engineer',
  'the assistant can read the inbox it wrote'
);

insert into tap_out (line) select is(
  (public.agent_dispatch(
    encode(sha256(convert_to('phase05-reader-token', 'UTF8')), 'hex'),
    null, null, 'opportunities.list', '{}'::jsonb
  ) ->> 'status'),
  '403',
  'reading the inbox needs opportunities:read'
);

insert into tap_out (line) select is(
  (public.agent_dispatch(
    encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
    'job-1', repeat('ab', 32), 'opportunity.create',
    '{"title":"Staff Engineer","company_name":"Initech"}'::jsonb
  ) ->> 'replayed'),
  'true',
  'the same key replays the stored response'
);

insert into tap_out (line) select is(
  (public.agent_dispatch(
    encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
    'job-1', repeat('cd', 32), 'opportunity.create',
    '{"title":"Someone else"}'::jsonb
  ) ->> 'status'),
  '409',
  'the same key with a different body conflicts'
);

insert into tap_out (line) select is(
  (public.agent_dispatch(
    encode(sha256(convert_to('phase05-reader-token', 'UTF8')), 'hex'),
    'nope', repeat('ab', 32), 'opportunity.create',
    '{"title":"Nope"}'::jsonb
  ) ->> 'status'),
  '403',
  'a grant without the scope is forbidden'
);

insert into tap_out (line) select is(
  public.agent_dispatch(
    encode(sha256(convert_to('phase05-reader-token', 'UTF8')), 'hex'),
    null, null, 'profile.read', '{}'::jsonb
  ) #>> '{body,timezone}',
  'UTC',
  'profile read returns the time zone'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

insert into tap_out (line) select is(
  (select status || ' ' || source from public.opportunities where title = 'Staff Engineer'),
  'pending_review agent',
  'the job waits in the inbox'
);

insert into tap_out (line) select lives_ok(
  $$ select public.promote_opportunity(
       (select id from public.opportunities where title = 'Staff Engineer')
     ) $$,
  'the inbox job can move to the pipeline'
);

insert into tap_out (line) select lives_ok(
  $$ insert into public.interviews (
       user_id, application_id, title, starts_at, ends_at, timezone, location, meeting_url, prep_md
     )
     select '11111111-1111-4111-8111-111111111111', a.id, 'Screen with Initech',
            clock_timestamp() + interval '7 days',
            clock_timestamp() + interval '7 days' + interval '1 hour',
            'UTC', 'Room 4', 'https://secret.example/meet', 'ask about the team'
     from public.applications a
     join public.opportunities o on o.id = a.opportunity_id and o.user_id = a.user_id
     where o.title = 'Staff Engineer'
       and o.user_id = '11111111-1111-4111-8111-111111111111' $$,
  'an interview can be scheduled on the pipeline job'
);

insert into tap_out (line) select lives_ok(
  $test$
  do $do$
  begin
    insert into public.contacts (
      user_id, company_id, full_name, role, email, phone, linkedin_url, relationship, notes_md
    )
    select '11111111-1111-4111-8111-111111111111', o.company_id, 'Ada Lovelace', 'Recruiter',
           'ada@secret.example', '+1-555-0100', 'https://linkedin.example/ada', 'recruiter',
           'met at the meetup'
    from public.opportunities o
    where o.title = 'Staff Engineer'
      and o.user_id = '11111111-1111-4111-8111-111111111111';

    insert into public.application_contacts (application_id, contact_id, user_id, role)
    select a.id, c.id, a.user_id, 'recruiter'
    from public.applications a
    join public.opportunities o on o.id = a.opportunity_id and o.user_id = a.user_id
    join public.contacts c on c.user_id = a.user_id and c.full_name = 'Ada Lovelace'
    where o.title = 'Staff Engineer'
      and o.user_id = '11111111-1111-4111-8111-111111111111';
  end
  $do$;
  $test$,
  'a person can be linked to the pipeline job'
);

set local role anon;
select set_config('request.jwt.claims', '', true);

insert into tap_out (line) select is(
  public.agent_dispatch(
    encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
    null, null, 'applications.list', '{}'::jsonb
  ) #>> '{body,applications,0,title}',
  'Staff Engineer',
  'the assistant can see a job already in the pipeline'
);

insert into tap_out (line) select is(
  (public.agent_dispatch(
    encode(sha256(convert_to('phase05-reader-token', 'UTF8')), 'hex'),
    null, null, 'applications.list', '{}'::jsonb
  ) ->> 'status'),
  '403',
  'reading the pipeline needs applications:read'
);

insert into tap_out (line) select is(
  public.agent_dispatch(
    encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
    null, null, 'calendar.list', '{}'::jsonb
  ) #>> '{body,events,0,title}',
  'Screen with Initech',
  'the assistant can see an upcoming interview'
);

insert into tap_out (line) select is(
  public.agent_dispatch(
    encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
    null, null, 'calendar.list', '{}'::jsonb
  ) #>> '{body,events,0,company}',
  'Initech',
  'the interview names the company'
);

insert into tap_out (line) select is(
  (
    position('secret.example' in public.agent_dispatch(
      encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
      null, null, 'calendar.list', '{}'::jsonb
    )::text) = 0
    and position('Room 4' in public.agent_dispatch(
      encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
      null, null, 'calendar.list', '{}'::jsonb
    )::text) = 0
    and position('ask about the team' in public.agent_dispatch(
      encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
      null, null, 'calendar.list', '{}'::jsonb
    )::text) = 0
  )::text,
  'true',
  'the calendar read omits the meeting link, place and notes'
);

insert into tap_out (line) select is(
  (public.agent_dispatch(
    encode(sha256(convert_to('phase05-reader-token', 'UTF8')), 'hex'),
    null, null, 'calendar.list', '{}'::jsonb
  ) ->> 'status'),
  '403',
  'reading the calendar needs calendar:read'
);

insert into tap_out (line) select is(
  public.agent_dispatch(
    encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
    null, null, 'contacts.list', '{}'::jsonb
  ) #>> '{body,contacts,0,name}',
  'Ada Lovelace',
  'the assistant can see a contact'
);

insert into tap_out (line) select is(
  public.agent_dispatch(
    encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
    null, null, 'contacts.list', '{}'::jsonb
  ) #>> '{body,contacts,0,company}',
  'Initech',
  'the contact names the company'
);

insert into tap_out (line) select is(
  public.agent_dispatch(
    encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
    null, null, 'contacts.list', '{}'::jsonb
  ) #>> '{body,contacts,0,jobs,0}',
  'Staff Engineer',
  'the contact is tied to the pipeline job'
);

insert into tap_out (line) select is(
  (
    select
      position('ada@secret.example' in body) = 0
      and position('+1-555-0100' in body) = 0
      and position('linkedin.example' in body) = 0
      and position('met at the meetup' in body) = 0
    from (
      select public.agent_dispatch(
        encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
        null, null, 'contacts.list', '{}'::jsonb
      )::text as body
    ) listed
  )::text,
  'true',
  'the contact read omits email, phone, link and notes'
);

insert into tap_out (line) select is(
  (public.agent_dispatch(
    encode(sha256(convert_to('phase05-reader-token', 'UTF8')), 'hex'),
    null, null, 'contacts.list', '{}'::jsonb
  ) ->> 'status'),
  '403',
  'reading contacts needs contacts:read'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

insert into tap_out (line) select lives_ok(
  $$ update public.opportunities set status = 'pending_review' where title = 'Staff Engineer' $$,
  'A can still update an opportunity'
);

update public.agent_grants set revoked_at = now() where name = 'Scout';

set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';

insert into tap_out (line) select is_empty(
  $$ select 1 from public.opportunities where title = 'Staff Engineer' $$,
  'B cannot read the submitted job'
);

set local role anon;
select set_config('request.jwt.claims', '', true);

insert into tap_out (line) select is(
  (public.agent_dispatch(
    encode(sha256(convert_to('phase05-scout-token', 'UTF8')), 'hex'),
    'job-2', repeat('ab', 32), 'opportunity.create',
    '{"title":"After revoke"}'::jsonb
  ) ->> 'status'),
  '401',
  'a revoked token is unauthorized'
);

do $$
declare
  i int;
  r jsonb;
  h text := encode(sha256(convert_to('phase05-limiter-token', 'UTF8')), 'hex');
begin
  for i in 1..61 loop
    r := public.agent_dispatch(
      h, 'lim-' || i, repeat('cd', 32), 'opportunity.create',
      jsonb_build_object('title', 'Limit ' || i)
    );
    insert into rate_probe values (i, (r ->> 'status')::int);
  end loop;
end
$$;

insert into tap_out (line) select is(
  (select status from rate_probe where n = 60),
  201,
  'the 60th call in the minute is allowed'
);

insert into tap_out (line) select is(
  (select status from rate_probe where n = 61),
  429,
  'the 61st call is rate limited'
);

select * from tap_out order by n;
rollback;
