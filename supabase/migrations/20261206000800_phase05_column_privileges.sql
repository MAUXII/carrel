-- Carrel · Phase 05 · column privileges
--
-- A table-level INSERT covers every column, so revoking one column does
-- nothing while that grant remains. Drop the table grant and list the columns
-- a user may write. submitted_by_grant_id and actor_grant_id stay with the
-- table owner, which is how agent_dispatch sets them.

revoke insert, update on table public.opportunities from authenticated;

grant insert (
  user_id, company_id, title, source_url, source_url_normalized, source, status,
  location, work_mode, salary_min, salary_max, salary_currency, salary_period,
  posted_at, deadline_at
) on table public.opportunities to authenticated;

grant update (
  company_id, title, source_url, source_url_normalized, source, status,
  location, work_mode, salary_min, salary_max, salary_currency, salary_period,
  posted_at, deadline_at, updated_at
) on table public.opportunities to authenticated;

revoke insert on table public.activity_events from authenticated;

grant insert (
  user_id, occurred_at, actor_type, subject_type, subject_id, action, changes
) on table public.activity_events to authenticated;
