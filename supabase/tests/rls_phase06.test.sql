-- Carrel · Phase 06 · account deletion (pgTAP)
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

insert into tap_out (line) select plan(10);

insert into auth.users (
  instance_id, id, aud, role, email,
  raw_app_meta_data, raw_user_meta_data,
  email_confirmed_at, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000000', '61111111-1111-4111-8111-111111111111',
   'authenticated', 'authenticated', 'p6-a@example.test',
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '62222222-2222-4222-8222-222222222222',
   'authenticated', 'authenticated', 'p6-b@example.test',
   '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), now());

-- Both users get a job, an application and a task.
set local role authenticated;
set local request.jwt.claims = '{"sub":"61111111-1111-4111-8111-111111111111","role":"authenticated"}';
insert into public.opportunities (user_id, title, source) values ('61111111-1111-4111-8111-111111111111', 'A job', 'manual');
select public.promote_opportunity((select id from public.opportunities limit 1));
insert into public.tasks (user_id, title, due_at) values ('61111111-1111-4111-8111-111111111111', 'A task', now());

set local request.jwt.claims = '{"sub":"62222222-2222-4222-8222-222222222222","role":"authenticated"}';
insert into public.opportunities (user_id, title, source) values ('62222222-2222-4222-8222-222222222222', 'B job', 'manual');
select public.promote_opportunity((select id from public.opportunities limit 1));
insert into public.tasks (user_id, title, due_at) values ('62222222-2222-4222-8222-222222222222', 'B task', now());

-- Signed out: anon cannot call it.
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
insert into tap_out (line) select throws_ok(
  $$ select public.delete_my_account() $$,
  '42501', null::text,
  'anon cannot execute delete_my_account'
);

-- A file in A's folder blocks the delete.
reset role;
insert into storage.objects (bucket_id, name, owner_id)
values ('documents', '61111111-1111-4111-8111-111111111111/probe', '61111111-1111-4111-8111-111111111111');

set local role authenticated;
set local request.jwt.claims = '{"sub":"61111111-1111-4111-8111-111111111111","role":"authenticated"}';
insert into tap_out (line) select throws_ok(
  $$ select public.delete_my_account() $$,
  '55000', null::text,
  'delete refuses while document files remain'
);

reset role;
-- Storage blocks direct deletes unless this is set; it only lasts for this rolled-back transaction.
set local storage.allow_delete_query = 'true';
delete from storage.objects where bucket_id = 'documents' and name = '61111111-1111-4111-8111-111111111111/probe';

-- A deletes their own account.
set local role authenticated;
set local request.jwt.claims = '{"sub":"61111111-1111-4111-8111-111111111111","role":"authenticated"}';
insert into tap_out (line) select lives_ok(
  $$ select public.delete_my_account() $$,
  'A deletes their own account'
);

reset role;
insert into tap_out (line) select is_empty(
  $$ select 1 from auth.users where id = '61111111-1111-4111-8111-111111111111' $$,
  'A is gone from auth.users'
);
insert into tap_out (line) select is_empty(
  $$ select 1 from public.profiles where user_id = '61111111-1111-4111-8111-111111111111' $$,
  'A profile is gone'
);
insert into tap_out (line) select is_empty(
  $$ select 1 from public.opportunities where user_id = '61111111-1111-4111-8111-111111111111'
     union all select 1 from public.applications where user_id = '61111111-1111-4111-8111-111111111111'
     union all select 1 from public.tasks where user_id = '61111111-1111-4111-8111-111111111111'
     union all select 1 from public.pipeline_stages where user_id = '61111111-1111-4111-8111-111111111111' $$,
  'A jobs, applications, tasks and stages are gone'
);
insert into tap_out (line) select is(
  (select count(*)::int from auth.users where id = '62222222-2222-4222-8222-222222222222'),
  1,
  'B still exists'
);
insert into tap_out (line) select is(
  (select count(*)::int from public.opportunities where user_id = '62222222-2222-4222-8222-222222222222')
    + (select count(*)::int from public.applications where user_id = '62222222-2222-4222-8222-222222222222')
    + (select count(*)::int from public.tasks where user_id = '62222222-2222-4222-8222-222222222222'),
  3,
  'B data is untouched'
);
insert into tap_out (line) select is(
  (select count(*)::int from public.pipeline_stages where user_id = '62222222-2222-4222-8222-222222222222'),
  6,
  'B stages are untouched'
);

-- A token without a subject is refused.
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated"}';
insert into tap_out (line) select throws_ok(
  $$ select public.delete_my_account() $$,
  '42501', null::text,
  'a request without a user is refused'
);

select * from tap_out order by n;
rollback;
