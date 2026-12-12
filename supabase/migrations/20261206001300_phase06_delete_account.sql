-- Carrel · Phase 06 · account deletion (D-20)
--
-- delete_my_account() deletes the caller's auth.users row. Every user table
-- references auth.users with ON DELETE CASCADE, so one delete removes all CRM
-- data, assistant grants and calendar feeds. It can only ever delete
-- auth.uid(): there is no argument. The service-role key is never involved.
--
-- Document files live in the private `documents` bucket and are not removed by
-- the cascade. The server action deletes them through the Storage API first;
-- this function refuses to run while any of the caller's files remain, so no
-- orphaned file outlives its account.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if exists (
    select 1
    from storage.objects o
    where o.bucket_id = 'documents'
      and (storage.foldername(o.name))[1] = v_uid::text
  ) then
    raise exception 'document files remain; remove them first' using errcode = '55000';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

comment on function public.delete_my_account() is
  'Deletes the signed-in user (auth.uid()) and, by cascade, all of their data. Refuses while their document files remain in storage.';

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
