-- Carrel · Phase 02 · Today dashboard helper views
--
-- security_invoker = true: the caller's privileges and RLS apply to every
-- underlying table, so each user only ever sees their own rows.
-- Answers three of the four Today questions; upcoming interviews arrive with
-- the interviews table in Phase 04.
--   1. What do I need to do today?          -> public.today_tasks
--   2. How are my applications progressing? -> public.today_stage_counts
--   4. Which opportunities need attention?  -> public.today_opportunities

-- ---------------------------------------------------------------------------
-- today_tasks: open tasks that are overdue or due today in the user's time zone
-- ---------------------------------------------------------------------------

create view public.today_tasks
with (security_invoker = true)
as
select
  t.id,
  t.user_id,
  t.application_id,
  t.kind,
  t.title,
  t.due_at,
  t.all_day,
  t.checklist,
  case when t.due_at < b.day_start then 'overdue' else 'today' end as bucket,
  (not t.all_day and t.due_at < pg_catalog.now()) as is_past_due,
  o.id    as opportunity_id,
  o.title as opportunity_title,
  c.name  as company_name,
  d.local_date,
  b.day_start,
  b.day_end
from public.tasks t
left join public.profiles p
  on p.user_id = t.user_id
cross join lateral (
  select coalesce(p.timezone, 'UTC') as tz
) z
cross join lateral (
  select (pg_catalog.now() at time zone z.tz)::date as local_date
) d
cross join lateral (
  -- Day bounds computed from the local date, so DST days are 23 h or 25 h.
  select
    (d.local_date::timestamp at time zone z.tz)       as day_start,
    ((d.local_date + 1)::timestamp at time zone z.tz) as day_end
) b
left join public.applications a
  on a.id = t.application_id and a.user_id = t.user_id
left join public.opportunities o
  on o.id = a.opportunity_id and o.user_id = a.user_id
left join public.companies c
  on c.id = o.company_id and c.user_id = o.user_id
where t.completed_at is null
  and t.due_at is not null
  and t.due_at < b.day_end;

comment on view public.today_tasks is
  'Open tasks overdue (bucket = overdue, due before local today) or due today (bucket = today) in profiles.timezone. RLS applies (security_invoker).';

-- ---------------------------------------------------------------------------
-- today_stage_counts: active (non-archived) applications per pipeline stage
-- ---------------------------------------------------------------------------

create view public.today_stage_counts
with (security_invoker = true)
as
select
  s.id       as stage_id,
  s.user_id,
  s.name,
  s.kind,
  s.position,
  s.color_token,
  pg_catalog.count(a.id)::integer as application_count
from public.pipeline_stages s
left join public.applications a
  on a.stage_id = s.id
 and a.user_id = s.user_id
 and a.archived_at is null
group by s.id;

comment on view public.today_stage_counts is
  'Non-archived application count per pipeline stage, including empty stages. RLS applies (security_invoker).';

-- ---------------------------------------------------------------------------
-- today_opportunities: pending review, or deadline within 7 days and not yet
-- applied/archived/dismissed
-- ---------------------------------------------------------------------------

create view public.today_opportunities
with (security_invoker = true)
as
select
  o.id,
  o.user_id,
  o.title,
  o.status,
  o.source,
  o.source_url,
  o.deadline_at,
  o.created_at,
  o.company_id,
  c.name as company_name,
  a.id   as application_id,
  (o.status = 'pending_review') as needs_review,
  f.deadline_soon
from public.opportunities o
left join public.companies c
  on c.id = o.company_id and c.user_id = o.user_id
left join public.applications a
  on a.opportunity_id = o.id and a.user_id = o.user_id
cross join lateral (
  select coalesce(
    o.status <> 'dismissed'
    and o.deadline_at >= pg_catalog.now()
    and o.deadline_at < pg_catalog.now() + interval '7 days'
    and (a.id is null or (a.applied_at is null and a.archived_at is null)),
    false
  ) as deadline_soon
) f
where o.status = 'pending_review'
   or f.deadline_soon;

comment on view public.today_opportunities is
  'Opportunities needing attention: pending_review, or a deadline in the next 7 days with no applied/archived application. RLS applies (security_invoker).';

-- ---------------------------------------------------------------------------
-- Grants (views get Supabase default privileges; reset them)
-- ---------------------------------------------------------------------------

revoke all on table
  public.today_tasks,
  public.today_stage_counts,
  public.today_opportunities
from anon, authenticated;

grant select on table
  public.today_tasks,
  public.today_stage_counts,
  public.today_opportunities
to authenticated;
