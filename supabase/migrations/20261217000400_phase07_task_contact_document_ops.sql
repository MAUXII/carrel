-- Carrel - Phase 07 - assistant creates and completes tasks, creates and updates contacts,
-- and lists document metadata. Contact notes and document files never reach an assistant.

create or replace function public.agent_op_spec(p_op text)
returns table (scope text, is_write boolean)
language sql
immutable
set search_path = ''
as $$
  select v.scope, v.is_write
  from (values
    ('opportunity.create', 'opportunities:write', true),
    ('opportunities.list', 'opportunities:read', false),
    ('applications.list', 'applications:read', false),
    ('application.move', 'applications:write', true),
    ('application.claim', 'applications:confirm_applied', true),
    ('task.create', 'tasks:write', true),
    ('task.complete', 'tasks:write', true),
    ('contact.create', 'contacts:write', true),
    ('contact.update', 'contacts:write', true),
    ('documents.list', 'documents:read', false),
    ('calendar.list', 'calendar:read', false),
    ('contacts.list', 'contacts:read', false),
    ('profile.read', 'profile:read', false)
  ) as v(op, scope, is_write)
  where v.op = p_op
$$;
revoke all on function public.agent_op_spec(text) from public, anon, authenticated;

comment on table public.contacts is
  'People the user deals with (recruiters, hiring managers, referrals). Typed by the user or written by the user''s assistant; never scraped.';

-- Finds the user's company by case-insensitive name or creates it. Null name gives null.
create function public.agent_company(p_user uuid, p_name text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_name text := nullif(pg_catalog.btrim(p_name), '');
  v_id   uuid;
begin
  if v_name is null then
    return null;
  end if;
  select c.id into v_id
  from public.companies c
  where c.user_id = p_user and pg_catalog.lower(c.name) = pg_catalog.lower(v_name)
  order by c.created_at
  limit 1;
  if v_id is null then
    insert into public.companies (user_id, name) values (p_user, v_name) returning id into v_id;
  end if;
  return v_id;
end;
$$;
revoke all on function public.agent_company(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- task.create: {title, kind?, application_id?, due_at?, all_day?}
-- ---------------------------------------------------------------------------

create function public.agent_op_task_create(
  p_user uuid,
  p_grant uuid,
  p_grant_name text,
  p_input jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_title   text := pg_catalog.btrim(p_input ->> 'title');
  v_kind    text := coalesce(nullif(p_input ->> 'kind', ''), 'todo');
  v_app_raw text := nullif(p_input ->> 'application_id', '');
  v_app     uuid := public.agent_uuid(p_input ->> 'application_id');
  v_due_raw text := nullif(p_input ->> 'due_at', '');
  v_due     timestamptz := public.agent_timestamptz(p_input ->> 'due_at');
  v_all_day boolean := coalesce((p_input ->> 'all_day') = 'true', false);
  v_task    uuid;
begin
  if v_title is null or char_length(v_title) not between 1 and 300
     or v_kind not in ('todo', 'follow_up', 'prep', 'deadline')
     or (v_app_raw is not null and v_app is null)
     or (v_due_raw is not null and v_due is null)
     or (v_all_day and v_due is null) then
    return public.agent_error(400, 'invalid_input');
  end if;

  if v_app is not null and not exists (
    select 1 from public.applications a where a.id = v_app and a.user_id = p_user
  ) then
    return public.agent_error(404, 'not_found');
  end if;

  insert into public.tasks (user_id, application_id, kind, title, due_at, all_day)
  values (p_user, v_app, v_kind, v_title, v_due, v_all_day)
  returning id into v_task;

  insert into public.activity_events (
    user_id, actor_type, actor_grant_id, subject_type, subject_id, action, changes
  )
  values (
    p_user, 'agent', p_grant, 'task', v_task, 'task.created',
    jsonb_build_object('kind', v_kind, 'application_id', v_app, 'grant', p_grant_name)
  );

  return jsonb_build_object(
    'ok', true, 'status', 201,
    'body', jsonb_build_object('result', 'created', 'id', v_task)
  );
end;
$$;
revoke all on function public.agent_op_task_create(uuid, uuid, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- task.complete: {task_id}
-- ---------------------------------------------------------------------------

create function public.agent_op_task_complete(
  p_user uuid,
  p_grant uuid,
  p_grant_name text,
  p_input jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_task uuid := public.agent_uuid(p_input ->> 'task_id');
  v_done timestamptz;
begin
  if v_task is null then
    return public.agent_error(400, 'invalid_input');
  end if;

  select t.completed_at into v_done
  from public.tasks t
  where t.id = v_task and t.user_id = p_user
  for update;
  if not found then
    return public.agent_error(404, 'not_found');
  end if;

  if v_done is not null then
    return jsonb_build_object(
      'ok', true, 'status', 200,
      'body', jsonb_build_object('result', 'already_completed', 'id', v_task)
    );
  end if;

  update public.tasks
  set completed_at = pg_catalog.clock_timestamp()
  where id = v_task and user_id = p_user;

  insert into public.activity_events (
    user_id, actor_type, actor_grant_id, subject_type, subject_id, action, changes
  )
  values (
    p_user, 'agent', p_grant, 'task', v_task, 'task.completed',
    jsonb_build_object('grant', p_grant_name)
  );

  return jsonb_build_object(
    'ok', true, 'status', 200,
    'body', jsonb_build_object('result', 'completed', 'id', v_task)
  );
end;
$$;
revoke all on function public.agent_op_task_complete(uuid, uuid, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- contact.create: {full_name, role?, company?, email?, phone?, linkedin_url?, relationship?}
-- ---------------------------------------------------------------------------

create function public.agent_op_contact_create(
  p_user uuid,
  p_grant uuid,
  p_grant_name text,
  p_input jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_name    text := pg_catalog.btrim(p_input ->> 'full_name');
  v_email   text := nullif(pg_catalog.btrim(p_input ->> 'email'), '');
  v_company text := nullif(pg_catalog.btrim(p_input ->> 'company'), '');
  v_id      uuid;
begin
  if v_name is null or char_length(v_name) not between 1 and 200
     or (v_company is not null and char_length(v_company) > 200) then
    return public.agent_error(400, 'invalid_input');
  end if;

  if v_email is not null then
    select c.id into v_id
    from public.contacts c
    where c.user_id = p_user and pg_catalog.lower(c.email) = pg_catalog.lower(v_email)
    order by c.created_at
    limit 1;
    if v_id is not null then
      return jsonb_build_object(
        'ok', true, 'status', 200,
        'body', jsonb_build_object('result', 'exists', 'id', v_id)
      );
    end if;
  end if;

  begin
    insert into public.contacts (
      user_id, company_id, full_name, role, email, phone, linkedin_url, relationship
    )
    values (
      p_user,
      public.agent_company(p_user, v_company),
      v_name,
      nullif(pg_catalog.btrim(p_input ->> 'role'), ''),
      v_email,
      nullif(pg_catalog.btrim(p_input ->> 'phone'), ''),
      nullif(pg_catalog.btrim(p_input ->> 'linkedin_url'), ''),
      nullif(pg_catalog.btrim(p_input ->> 'relationship'), '')
    )
    returning id into v_id;
  exception
    when check_violation then
      return public.agent_error(400, 'invalid_input');
  end;

  insert into public.activity_events (
    user_id, actor_type, actor_grant_id, subject_type, subject_id, action, changes
  )
  values (
    p_user, 'agent', p_grant, 'contact', v_id, 'contact.created',
    jsonb_build_object('grant', p_grant_name)
  );

  return jsonb_build_object(
    'ok', true, 'status', 201,
    'body', jsonb_build_object('result', 'created', 'id', v_id)
  );
end;
$$;
revoke all on function public.agent_op_contact_create(uuid, uuid, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- contact.update: {contact_id, any of role, company, email, phone, linkedin_url,
-- relationship, last_contacted_at}. A key sent as null or "" clears it. notes_md is never touched.
-- ---------------------------------------------------------------------------

create function public.agent_op_contact_update(
  p_user uuid,
  p_grant uuid,
  p_grant_name text,
  p_input jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id      uuid := public.agent_uuid(p_input ->> 'contact_id');
  v_fields  text[] := array['role', 'company', 'email', 'phone', 'linkedin_url', 'relationship', 'last_contacted_at'];
  v_sent    text[];
  v_contact record;
  v_last    timestamptz;
begin
  if v_id is null then
    return public.agent_error(400, 'invalid_input');
  end if;

  select pg_catalog.array_agg(k) into v_sent
  from jsonb_object_keys(p_input) k
  where k = any (v_fields);
  if v_sent is null then
    return public.agent_error(400, 'invalid_input');
  end if;

  if p_input ? 'last_contacted_at' and nullif(p_input ->> 'last_contacted_at', '') is not null then
    v_last := public.agent_timestamptz(p_input ->> 'last_contacted_at');
    if v_last is null then
      return public.agent_error(400, 'invalid_input');
    end if;
  end if;

  if p_input ? 'company' and char_length(coalesce(p_input ->> 'company', '')) > 200 then
    return public.agent_error(400, 'invalid_input');
  end if;

  select c.* into v_contact
  from public.contacts c
  where c.id = v_id and c.user_id = p_user
  for update;
  if not found then
    return public.agent_error(404, 'not_found');
  end if;

  begin
    update public.contacts
    set role = case when p_input ? 'role' then nullif(pg_catalog.btrim(p_input ->> 'role'), '') else role end,
        company_id = case when p_input ? 'company' then public.agent_company(p_user, p_input ->> 'company') else company_id end,
        email = case when p_input ? 'email' then nullif(pg_catalog.btrim(p_input ->> 'email'), '') else email end,
        phone = case when p_input ? 'phone' then nullif(pg_catalog.btrim(p_input ->> 'phone'), '') else phone end,
        linkedin_url = case when p_input ? 'linkedin_url' then nullif(pg_catalog.btrim(p_input ->> 'linkedin_url'), '') else linkedin_url end,
        relationship = case when p_input ? 'relationship' then nullif(pg_catalog.btrim(p_input ->> 'relationship'), '') else relationship end,
        last_contacted_at = case when p_input ? 'last_contacted_at' then v_last else last_contacted_at end
    where id = v_id and user_id = p_user;
  exception
    when check_violation then
      return public.agent_error(400, 'invalid_input');
  end;

  insert into public.activity_events (
    user_id, actor_type, actor_grant_id, subject_type, subject_id, action, changes
  )
  values (
    p_user, 'agent', p_grant, 'contact', v_id, 'contact.updated',
    jsonb_build_object('fields', to_jsonb(v_sent), 'grant', p_grant_name)
  );

  return jsonb_build_object(
    'ok', true, 'status', 200,
    'body', jsonb_build_object('result', 'updated', 'id', v_id)
  );
end;
$$;
revoke all on function public.agent_op_contact_update(uuid, uuid, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- documents.list: metadata only. No storage path, link or checksum.
-- ---------------------------------------------------------------------------

create function public.agent_op_documents_list(
  p_user uuid,
  p_grant uuid,
  p_grant_name text,
  p_input jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return jsonb_build_object(
    'ok', true,
    'status', 200,
    'body', jsonb_build_object(
      'documents', (
        select coalesce(jsonb_agg(listed.item order by listed.item ->> 'created_at' desc), '[]'::jsonb)
        from (
          select jsonb_build_object(
            'id', d.id,
            'kind', d.kind,
            'title', d.title,
            'mime_type', d.mime_type,
            'size_bytes', d.size_bytes,
            'created_at', d.created_at,
            'application_ids', coalesce((
              select jsonb_agg(ad.application_id)
              from public.application_documents ad
              where ad.document_id = d.id and ad.user_id = d.user_id
            ), '[]'::jsonb)
          ) as item
          from public.documents d
          where d.user_id = p_user
          order by d.created_at desc
          limit 50
        ) listed
      )
    )
  );
end;
$$;
revoke all on function public.agent_op_documents_list(uuid, uuid, text, jsonb) from public, anon, authenticated;
