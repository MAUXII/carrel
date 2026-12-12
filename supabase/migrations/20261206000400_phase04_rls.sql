-- Carrel · Phase 04 · RLS and grants
--
-- Same rules as Phase 02: scoped to authenticated, (select auth.uid()),
-- and a full revoke before the narrow grant. calendar_feed() is the only
-- definer function; it is granted in the schema migration.

alter table public.interviews              enable row level security;
alter table public.interview_participants  enable row level security;
alter table public.documents               enable row level security;
alter table public.application_documents   enable row level security;
alter table public.calendar_feeds          enable row level security;

revoke all on table
  public.interviews,
  public.interview_participants,
  public.documents,
  public.application_documents,
  public.calendar_feeds
from anon, authenticated;

grant select, insert, update, delete on table
  public.interviews,
  public.interview_participants,
  public.documents,
  public.application_documents
to authenticated;

-- The hash and the fetch timestamp are not user-writable. Rotating a feed
-- inserts a new row after revoking the old one.
grant select, insert, delete on table public.calendar_feeds to authenticated;
grant update (include_details, revoked_at, updated_at) on table public.calendar_feeds to authenticated;

revoke all on table public.today_interviews from anon, authenticated;
grant select on table public.today_interviews to authenticated;

-- interviews ----------------------------------------------------------------

create policy interviews_select_own on public.interviews
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy interviews_insert_own on public.interviews
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy interviews_update_own on public.interviews
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy interviews_delete_own on public.interviews
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- interview_participants ----------------------------------------------------

create policy interview_participants_select_own on public.interview_participants
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy interview_participants_insert_own on public.interview_participants
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy interview_participants_delete_own on public.interview_participants
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- documents -----------------------------------------------------------------

create policy documents_select_own on public.documents
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy documents_insert_own on public.documents
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy documents_update_own on public.documents
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy documents_delete_own on public.documents
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- application_documents -----------------------------------------------------

create policy application_documents_select_own on public.application_documents
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy application_documents_insert_own on public.application_documents
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy application_documents_delete_own on public.application_documents
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- calendar_feeds ------------------------------------------------------------

create policy calendar_feeds_select_own on public.calendar_feeds
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy calendar_feeds_insert_own on public.calendar_feeds
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy calendar_feeds_update_own on public.calendar_feeds
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy calendar_feeds_delete_own on public.calendar_feeds
  for delete to authenticated
  using ((select auth.uid()) = user_id);
