-- Carrel · Phase 02 · signup defaults
--
-- After a row is inserted into auth.users (any provider), create the profile
-- and seed the default pipeline stages.
--
-- This is the only SECURITY DEFINER function in Phase 02. It must be: the
-- insert into auth.users runs as supabase_auth_admin, which has no privileges
-- on public tables. search_path is empty and every name is qualified.
-- EXECUTE is revoked from client roles; a trigger does not need it to fire.

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text;
begin
  v_display_name := pg_catalog.substr(
    coalesce(
      nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'user_name'), ''),
      nullif(pg_catalog.btrim(pg_catalog.split_part(new.email, '@', 1)), '')
    ),
    1,
    120
  );

  insert into public.profiles (user_id, display_name, timezone)
  values (new.id, v_display_name, 'UTC');

  insert into public.pipeline_stages (user_id, name, position, kind)
  values
    (new.id, 'Interested',   0, 'active'),
    (new.id, 'Applied',      1, 'applied'),
    (new.id, 'Interviewing', 2, 'interviewing'),
    (new.id, 'Offer',        3, 'offer'),
    (new.id, 'Accepted',     4, 'closed_won'),
    (new.id, 'Closed',       5, 'closed_lost');

  return new;
end;
$$;

comment on function public.handle_new_user() is
  'AFTER INSERT trigger on auth.users: creates public.profiles row and default pipeline_stages. SECURITY DEFINER; not callable by clients.';

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger carrel_on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
