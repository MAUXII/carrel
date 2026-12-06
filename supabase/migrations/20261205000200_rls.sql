-- Carrel · Phase 02 · row level security, policies and grants
--
-- Every policy is scoped `to authenticated` and uses (select auth.uid()) so the
-- planner evaluates auth.uid() once per statement.
-- anon has no privileges on any of these tables.
-- Supabase's default privileges grant ALL (including TRUNCATE, which bypasses
-- RLS) to anon and authenticated on new public tables; we reset that here and
-- grant only what each table needs. Later migrations must do the same for
-- every new table.

-- ---------------------------------------------------------------------------
-- Enable RLS
-- ---------------------------------------------------------------------------

alter table public.profiles        enable row level security;
alter table public.pipeline_stages enable row level security;
alter table public.companies       enable row level security;
alter table public.opportunities   enable row level security;
alter table public.applications    enable row level security;
alter table public.tasks           enable row level security;
alter table public.activity_events enable row level security;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

revoke all on table
  public.profiles,
  public.pipeline_stages,
  public.companies,
  public.opportunities,
  public.applications,
  public.tasks,
  public.activity_events
from anon, authenticated;

-- profiles: created by the signup trigger; removed only by account deletion.
grant select, insert, update on table public.profiles to authenticated;

grant select, insert, update, delete on table
  public.pipeline_stages,
  public.companies,
  public.opportunities,
  public.applications,
  public.tasks
to authenticated;

-- activity_events: append-only for users.
grant select, insert on table public.activity_events to authenticated;

-- ---------------------------------------------------------------------------
-- profiles (keyed by user_id)
-- ---------------------------------------------------------------------------

create policy profiles_select_own on public.profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- No delete policy: a profile disappears only with its auth.users row.

-- ---------------------------------------------------------------------------
-- pipeline_stages
-- ---------------------------------------------------------------------------

create policy pipeline_stages_select_own on public.pipeline_stages
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy pipeline_stages_insert_own on public.pipeline_stages
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy pipeline_stages_update_own on public.pipeline_stages
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy pipeline_stages_delete_own on public.pipeline_stages
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- companies
-- ---------------------------------------------------------------------------

create policy companies_select_own on public.companies
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy companies_insert_own on public.companies
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy companies_update_own on public.companies
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy companies_delete_own on public.companies
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- opportunities
-- ---------------------------------------------------------------------------

create policy opportunities_select_own on public.opportunities
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy opportunities_insert_own on public.opportunities
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy opportunities_update_own on public.opportunities
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy opportunities_delete_own on public.opportunities
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- applications
-- ---------------------------------------------------------------------------

create policy applications_select_own on public.applications
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy applications_insert_own on public.applications
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy applications_update_own on public.applications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy applications_delete_own on public.applications
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------

create policy tasks_select_own on public.tasks
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy tasks_insert_own on public.tasks
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy tasks_update_own on public.tasks
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy tasks_delete_own on public.tasks
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- activity_events (select + insert only)
-- ---------------------------------------------------------------------------

create policy activity_events_select_own on public.activity_events
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy activity_events_insert_own on public.activity_events
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- No update/delete policies and no update/delete grants: append-only.
