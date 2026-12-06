-- Carrel · Phase 02 · Today demo data (development only)
--
-- Inserts fictional data for ONE existing user so the Today dashboard has
-- something to show: 3 companies, 6 opportunities, 4 applications, 5 tasks and
-- a few activity events.
--
-- Usage
--   1. Sign up in the app (the signup trigger creates the profile and stages).
--   2. Replace <REPLACE-WITH-USER-UUID> below with that user's auth.users id.
--   3. Run the whole file as the database owner (bypasses RLS).
--
-- Not a migration and not a function on purpose: nothing here ships to
-- production. Running it twice for the same user is a no-op (it stops if the
-- demo companies already exist). Dates are relative to "today" in the user's
-- profile time zone.

do $seed$
declare
  v_user uuid := '<REPLACE-WITH-USER-UUID>';

  v_tz    text;
  v_today date;

  v_stage_interested   uuid;
  v_stage_applied      uuid;
  v_stage_interviewing uuid;
  v_stage_closed       uuid;

  v_co_northwind uuid := gen_random_uuid();
  v_co_fernhill  uuid := gen_random_uuid();
  v_co_quarry    uuid := gen_random_uuid();

  v_opp_frontend uuid := gen_random_uuid();
  v_opp_designer uuid := gen_random_uuid();
  v_opp_analyst  uuid := gen_random_uuid();
  v_opp_platform uuid := gen_random_uuid();
  v_opp_review_1 uuid := gen_random_uuid();
  v_opp_review_2 uuid := gen_random_uuid();

  v_app_frontend uuid := gen_random_uuid();
  v_app_designer uuid := gen_random_uuid();
  v_app_analyst  uuid := gen_random_uuid();
  v_app_platform uuid := gen_random_uuid();
begin
  if not exists (select 1 from auth.users u where u.id = v_user) then
    raise exception 'today_demo: user % not found in auth.users', v_user;
  end if;

  select p.timezone into v_tz
  from public.profiles p
  where p.user_id = v_user;

  if v_tz is null then
    raise exception 'today_demo: profile for % not found (signup trigger missing?)', v_user;
  end if;

  if exists (
    select 1 from public.companies c
    where c.user_id = v_user and c.domain = 'northwindlabs.example'
  ) then
    raise notice 'today_demo: demo data already present for %, nothing inserted', v_user;
    return;
  end if;

  v_today := (now() at time zone v_tz)::date;

  select s.id into v_stage_interested from public.pipeline_stages s
  where s.user_id = v_user and s.kind = 'active' order by s.position limit 1;
  select s.id into v_stage_applied from public.pipeline_stages s
  where s.user_id = v_user and s.kind = 'applied' order by s.position limit 1;
  select s.id into v_stage_interviewing from public.pipeline_stages s
  where s.user_id = v_user and s.kind = 'interviewing' order by s.position limit 1;
  select s.id into v_stage_closed from public.pipeline_stages s
  where s.user_id = v_user and s.kind = 'closed_lost' order by s.position limit 1;

  if v_stage_interested is null or v_stage_applied is null
     or v_stage_interviewing is null or v_stage_closed is null then
    raise exception 'today_demo: default pipeline stages missing for %', v_user;
  end if;

  -- Companies (fictional; .example domains are reserved and never resolve).
  insert into public.companies (id, user_id, name, website, domain, location, size, industry, notes_md)
  values
    (v_co_northwind, v_user, 'Northwind Labs', 'https://northwindlabs.example', 'northwindlabs.example',
     'Remote', '51-200', 'Developer tools', 'Small platform team. Values written RFCs.'),
    (v_co_fernhill, v_user, 'Fernhill Studio', 'https://fernhill.example', 'fernhill.example',
     'Lisbon, PT', '11-50', 'Design agency', null),
    (v_co_quarry, v_user, 'Quarry Analytics', 'https://quarryanalytics.example', 'quarryanalytics.example',
     'Sao Paulo, BR', '201-500', 'Data and analytics', null);

  -- Opportunities: 4 converted (have applications), 2 pending review.
  -- The frontend role has a deadline in 3 days and is not yet applied.
  insert into public.opportunities (
    id, user_id, company_id, title, source_url, source_url_normalized, source, status,
    location, work_mode, salary_min, salary_max, salary_currency, salary_period, posted_at, deadline_at
  )
  values
    (v_opp_frontend, v_user, v_co_northwind, 'Senior Frontend Engineer',
     'https://jobs.northwindlabs.example/senior-frontend-engineer',
     'jobs.northwindlabs.example/senior-frontend-engineer', 'manual', 'converted',
     'Remote (Americas)', 'remote', 9000, 12000, 'BRL', 'month',
     now() - interval '6 days',
     ((v_today + 3) + time '23:59') at time zone v_tz),
    (v_opp_designer, v_user, v_co_fernhill, 'Product Designer',
     'https://fernhill.example/careers/product-designer',
     'fernhill.example/careers/product-designer', 'manual', 'converted',
     'Lisbon, PT', 'hybrid', 38000, 46000, 'EUR', 'year',
     now() - interval '12 days', null),
    (v_opp_analyst, v_user, v_co_quarry, 'Data Analyst',
     'https://quarryanalytics.example/jobs/data-analyst',
     'quarryanalytics.example/jobs/data-analyst', 'manual', 'converted',
     'Sao Paulo, BR', 'onsite', null, null, null, null,
     now() - interval '20 days', null),
    (v_opp_platform, v_user, v_co_northwind, 'Platform Engineer',
     'https://jobs.northwindlabs.example/platform-engineer',
     'jobs.northwindlabs.example/platform-engineer', 'manual', 'converted',
     'Remote', 'remote', null, null, null, null,
     now() - interval '30 days', null),
    (v_opp_review_1, v_user, v_co_quarry, 'Analytics Engineer',
     'https://quarryanalytics.example/jobs/analytics-engineer',
     'quarryanalytics.example/jobs/analytics-engineer', 'import', 'pending_review',
     'Remote (Brazil)', 'remote', null, null, null, null,
     now() - interval '1 day', null),
    (v_opp_review_2, v_user, null, 'Developer Advocate',
     null, null, 'manual', 'pending_review',
     null, null, null, null, null, null,
     null, null);

  -- Applications across four stages. Only the Applied one carries applied_at,
  -- explicitly confirmed by the user. The Interviewing one came from recruiter
  -- outreach, so it has no applied_at.
  insert into public.applications (
    id, user_id, opportunity_id, stage_id, applied_at, applied_confirmed_by, priority, next_action_at
  )
  values
    (v_app_frontend, v_user, v_opp_frontend, v_stage_interested, null, null, 3,
     ((v_today + 1) + time '10:00') at time zone v_tz),
    (v_app_designer, v_user, v_opp_designer, v_stage_applied, now() - interval '5 days', 'user', 2,
     ((v_today + 4) + time '09:00') at time zone v_tz),
    (v_app_analyst, v_user, v_opp_analyst, v_stage_interviewing, null, null, 2, null),
    (v_app_platform, v_user, v_opp_platform, v_stage_closed, null, null, 0, null);

  -- Tasks: 1 overdue, 2 due today (one all-day), 2 later (one already completed).
  insert into public.tasks (user_id, application_id, kind, title, due_at, all_day, completed_at, checklist)
  values
    (v_user, v_app_designer, 'follow_up', 'Send portfolio link to Fernhill',
     ((v_today - 1) + time '10:00') at time zone v_tz, false, null, null),
    (v_user, v_app_analyst, 'prep', 'Prepare SQL case study for Quarry',
     (v_today + time '15:00') at time zone v_tz, false, null,
     '[{"text":"Review Quarry metrics glossary","done":false},{"text":"Rehearse case walkthrough","done":false}]'::jsonb),
    (v_user, v_app_frontend, 'todo', 'Finish cover letter for Northwind',
     (v_today + time '00:00') at time zone v_tz, true, null, null),
    (v_user, v_app_designer, 'follow_up', 'Follow up with the Fernhill recruiter',
     ((v_today + 4) + time '09:00') at time zone v_tz, false, null, null),
    (v_user, null, 'todo', 'Update resume headline',
     ((v_today + 2) + time '09:00') at time zone v_tz, false, now() - interval '1 hour', null);

  -- A few activity events so the activity feed is not empty.
  insert into public.activity_events (user_id, occurred_at, actor_type, subject_type, subject_id, action, changes)
  values
    (v_user, now() - interval '5 days', 'user', 'application', v_app_designer, 'application.stage_changed',
     jsonb_build_object('stage_id', jsonb_build_array(v_stage_interested, v_stage_applied),
                        'applied_confirmed_by', 'user')),
    (v_user, now() - interval '2 days', 'user', 'application', v_app_analyst, 'application.stage_changed',
     jsonb_build_object('stage_id', jsonb_build_array(v_stage_interested, v_stage_interviewing))),
    (v_user, now() - interval '1 day', 'import', 'opportunity', v_opp_review_1, 'opportunity.created',
     '{}'::jsonb);

  raise notice 'today_demo: inserted demo data for %', v_user;
end;
$seed$;
