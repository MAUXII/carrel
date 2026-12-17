-- Carrel - Phase 07 - agent_dispatch becomes a dispatcher; each operation is a private helper.
-- No behavior change. Helpers are SECURITY INVOKER and only callable by the owner, so they run
-- inside agent_dispatch's definer context and are not reachable from the API.

create function public.agent_op_profile_read(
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
  v_profile record;
begin
  select p.display_name, p.headline, p.timezone into v_profile
  from public.profiles p
  where p.user_id = p_user;
  if not found then
    return jsonb_build_object('ok', false, 'status', 404, 'error', 'not_found');
  end if;
  return jsonb_build_object(
    'ok', true,
    'status', 200,
    'body', jsonb_build_object(
      'display_name', v_profile.display_name,
      'headline', v_profile.headline,
      'timezone', v_profile.timezone
    )
  );
end;
$$;
revoke all on function public.agent_op_profile_read(uuid, uuid, text, jsonb) from public, anon, authenticated;

create function public.agent_op_opportunities_list(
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
      'opportunities', (
        select coalesce(jsonb_agg(listed.item order by listed.item ->> 'created_at' desc), '[]'::jsonb)
        from (
          select jsonb_build_object(
            'id', o.id,
            'title', o.title,
            'status', o.status,
            'url', o.source_url,
            'location', o.location,
            'work_mode', o.work_mode,
            'company', c.name,
            'created_at', o.created_at
          ) as item
          from public.opportunities o
          left join public.companies c
            on c.id = o.company_id and c.user_id = o.user_id
          where o.user_id = p_user and o.status = 'pending_review'
          order by o.created_at desc
          limit 50
        ) listed
      )
    )
  );
end;
$$;
revoke all on function public.agent_op_opportunities_list(uuid, uuid, text, jsonb) from public, anon, authenticated;

create function public.agent_op_applications_list(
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
      'applications', (
        select coalesce(jsonb_agg(listed.item order by listed.item ->> 'updated_at' desc), '[]'::jsonb)
        from (
          select jsonb_build_object(
            'id', a.id,
            'title', o.title,
            'url', o.source_url,
            'company', c.name,
            'stage', s.name,
            'stage_kind', s.kind,
            'updated_at', a.updated_at
          ) as item
          from public.applications a
          join public.opportunities o
            on o.id = a.opportunity_id and o.user_id = a.user_id
          join public.pipeline_stages s
            on s.id = a.stage_id and s.user_id = a.user_id
          left join public.companies c
            on c.id = o.company_id and c.user_id = o.user_id
          where a.user_id = p_user and a.archived_at is null
          order by a.updated_at desc
          limit 50
        ) listed
      )
    )
  );
end;
$$;
revoke all on function public.agent_op_applications_list(uuid, uuid, text, jsonb) from public, anon, authenticated;

create function public.agent_op_calendar_list(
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
      'timezone', coalesce((select p.timezone from public.profiles p where p.user_id = p_user), 'UTC'),
      'events', (
        select coalesce(jsonb_agg(listed.item order by listed.item ->> 'starts_at'), '[]'::jsonb)
        from (
          select upcoming.item
          from (
            select jsonb_build_object(
              'kind', 'interview',
              'id', i.id,
              'title', i.title,
              'company', c.name,
              'starts_at', i.starts_at,
              'ends_at', i.ends_at,
              'status', i.status
            ) as item,
            i.starts_at as sort_at
            from public.interviews i
            join public.applications a
              on a.id = i.application_id and a.user_id = i.user_id
            join public.opportunities o
              on o.id = a.opportunity_id and o.user_id = i.user_id
            left join public.companies c
              on c.id = o.company_id and c.user_id = i.user_id
            where i.user_id = p_user
              and i.starts_at < pg_catalog.clock_timestamp() + interval '90 days'
              and i.ends_at > pg_catalog.clock_timestamp() - interval '7 days'

            union all

            select jsonb_build_object(
              'kind', 'task',
              'id', t.id,
              'title', t.title,
              'company', null,
              'starts_at', t.due_at,
              'ends_at', null,
              'status', 'open'
            ),
            t.due_at
            from public.tasks t
            where t.user_id = p_user
              and t.completed_at is null
              and t.due_at is not null
              and t.due_at < pg_catalog.clock_timestamp() + interval '90 days'
              and t.due_at > pg_catalog.clock_timestamp() - interval '7 days'

            union all

            select jsonb_build_object(
              'kind', 'deadline',
              'id', o.id,
              'title', o.title,
              'company', c.name,
              'starts_at', o.deadline_at,
              'ends_at', null,
              'status', 'open'
            ),
            o.deadline_at
            from public.opportunities o
            left join public.companies c
              on c.id = o.company_id and c.user_id = o.user_id
            where o.user_id = p_user
              and o.deadline_at is not null
              and o.status in ('pending_review', 'saved')
              and o.deadline_at < pg_catalog.clock_timestamp() + interval '90 days'
              and o.deadline_at > pg_catalog.clock_timestamp() - interval '7 days'

            order by sort_at
            limit 50
          ) upcoming
        ) listed
      )
    )
  );
end;
$$;
revoke all on function public.agent_op_calendar_list(uuid, uuid, text, jsonb) from public, anon, authenticated;

create function public.agent_op_contacts_list(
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
      'contacts', (
        select coalesce(jsonb_agg(listed.item order by listed.item ->> 'name'), '[]'::jsonb)
        from (
          select jsonb_build_object(
            'id', c.id,
            'name', c.full_name,
            'role', c.role,
            'company', co.name,
            'relationship', c.relationship,
            'jobs', coalesce((
              select jsonb_agg(job.title order by job.title)
              from (
                select o.title
                from public.application_contacts ac
                join public.applications a
                  on a.id = ac.application_id and a.user_id = ac.user_id
                join public.opportunities o
                  on o.id = a.opportunity_id and o.user_id = a.user_id
                where ac.contact_id = c.id
                  and ac.user_id = c.user_id
                  and a.archived_at is null
                order by o.title
                limit 20
              ) job
            ), '[]'::jsonb)
          ) as item
          from public.contacts c
          left join public.companies co
            on co.id = c.company_id and co.user_id = c.user_id
          where c.user_id = p_user
          order by c.full_name
          limit 50
        ) listed
      )
    )
  );
end;
$$;
revoke all on function public.agent_op_contacts_list(uuid, uuid, text, jsonb) from public, anon, authenticated;

create function public.agent_op_opportunity_create(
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
  v_title     text;
  v_url       text;
  v_norm      text;
  v_company_name text;
  v_company   uuid;
  v_location  text;
  v_work_mode text;
  v_description text;
  v_opp       uuid;
  v_existing_title text;
  v_existing_status text;
  v_response  jsonb;
begin
  -- opportunity.create
  v_title := pg_catalog.btrim(p_input ->> 'title');
  v_url := nullif(pg_catalog.btrim(p_input ->> 'source_url'), '');
  v_norm := nullif(pg_catalog.btrim(p_input ->> 'source_url_normalized'), '');
  v_company_name := nullif(pg_catalog.btrim(p_input ->> 'company_name'), '');
  v_location := nullif(pg_catalog.btrim(p_input ->> 'location'), '');
  v_work_mode := nullif(pg_catalog.btrim(p_input ->> 'work_mode'), '');
  v_description := nullif(pg_catalog.btrim(p_input ->> 'description'), '');

  if v_title is null or char_length(v_title) > 300
     or (v_company_name is not null and char_length(v_company_name) > 200)
     or (v_location is not null and char_length(v_location) > 200)
     or (v_work_mode is not null and v_work_mode not in ('onsite', 'hybrid', 'remote'))
     or (v_description is not null and char_length(v_description) > 200000)
     or (v_url is not null and (char_length(v_url) > 2048 or v_url !~* '^https?://'))
     or (v_norm is not null and char_length(v_norm) > 2048) then
    return jsonb_build_object('ok', false, 'status', 422, 'error', 'invalid');
  end if;

  if v_norm is not null then
    select o.id, o.title, o.status into v_opp, v_existing_title, v_existing_status
    from public.opportunities o
    where o.user_id = p_user and o.source_url_normalized = v_norm;
    if found then
      v_response := jsonb_build_object(
        'ok', true,
        'status', 200,
        'body', jsonb_build_object(
          'result', 'duplicate',
          'id', v_opp,
          'title', v_existing_title,
          'status', v_existing_status
        )
      );
      return v_response;
    end if;
  end if;

  if v_company_name is not null then
    select c.id into v_company
    from public.companies c
    where c.user_id = p_user and pg_catalog.lower(c.name) = pg_catalog.lower(v_company_name)
    order by c.created_at
    limit 1;
    if v_company is null then
      insert into public.companies (user_id, name)
      values (p_user, v_company_name)
      returning id into v_company;
    end if;
  end if;

  begin
    insert into public.opportunities (
      user_id, company_id, title, source_url, source_url_normalized,
      source, status, location, work_mode, submitted_by_grant_id
    )
    values (
      p_user, v_company, v_title, v_url, v_norm,
      'agent', 'pending_review', v_location, v_work_mode, p_grant
    )
    returning id into v_opp;
  exception
    when unique_violation then
      select o.id, o.title, o.status into v_opp, v_existing_title, v_existing_status
      from public.opportunities o
      where o.user_id = p_user and o.source_url_normalized = v_norm;
      v_response := jsonb_build_object(
        'ok', true,
        'status', 200,
        'body', jsonb_build_object(
          'result', 'duplicate',
          'id', v_opp,
          'title', v_existing_title,
          'status', v_existing_status
        )
      );
      return v_response;
  end;

  if v_description is not null then
    insert into public.job_snapshots (user_id, opportunity_id, content_text, source_url)
    values (p_user, v_opp, v_description, v_url);
  end if;

  insert into public.activity_events (
    user_id, actor_type, actor_grant_id, subject_type, subject_id, action, changes
  )
  values (
    p_user, 'agent', p_grant, 'opportunity', v_opp, 'opportunity.created',
    jsonb_build_object('source', 'agent', 'grant', p_grant_name)
  );

  v_response := jsonb_build_object(
    'ok', true,
    'status', 201,
    'body', jsonb_build_object('result', 'created', 'id', v_opp)
  );
  return v_response;
end;
$$;
revoke all on function public.agent_op_opportunity_create(uuid, uuid, text, jsonb) from public, anon, authenticated;

-- One row per operation: the scope it needs and whether it writes. Later phases replace this
-- function and add one agent_op_* helper; agent_dispatch itself does not change.
create function public.agent_op_spec(p_op text)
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
    ('calendar.list', 'calendar:read', false),
    ('contacts.list', 'contacts:read', false),
    ('profile.read', 'profile:read', false)
  ) as v(op, scope, is_write)
  where v.op = p_op
$$;
revoke all on function public.agent_op_spec(text) from public, anon, authenticated;

create or replace function public.agent_dispatch(
  p_token_hash text,
  p_idempotency_key text,
  p_request_hash text,
  p_op text,
  p_input jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_grant     uuid;
  v_user      uuid;
  v_name      text;
  v_scopes    text[];
  v_revoked   timestamptz;
  v_expires   timestamptz;
  v_required  text;
  v_window    timestamptz;
  v_count     integer;
  v_retry     integer;
  v_hash      text;
  v_stored    jsonb;
  v_response  jsonb;
  v_is_write  boolean;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'status', 401, 'error', 'unauthorized');
  end if;

  select g.id, g.user_id, g.name, g.scopes, g.revoked_at, g.expires_at
    into v_grant, v_user, v_name, v_scopes, v_revoked, v_expires
  from public.agent_grants g
  where g.token_hash = pg_catalog.decode(p_token_hash, 'hex')
  for update;

  if not found
     or v_revoked is not null
     or (v_expires is not null and v_expires <= pg_catalog.clock_timestamp()) then
    return jsonb_build_object('ok', false, 'status', 401, 'error', 'unauthorized');
  end if;

  update public.agent_grants
    set last_used_at = pg_catalog.clock_timestamp()
    where id = v_grant;

  select spec.scope, spec.is_write into v_required, v_is_write
  from public.agent_op_spec(p_op) spec;
  if v_required is null then
    return jsonb_build_object('ok', false, 'status', 400, 'error', 'unknown_operation');
  end if;
  if not (v_required = any (v_scopes)) then
    return jsonb_build_object('ok', false, 'status', 403, 'error', 'forbidden');
  end if;

  if v_is_write then
    if p_idempotency_key is null
       or char_length(p_idempotency_key) not between 1 and 200
       or p_request_hash is null
       or p_request_hash !~ '^[0-9a-f]{64}$' then
      return jsonb_build_object('ok', false, 'status', 400, 'error', 'idempotency_key_required');
    end if;

    delete from public.idempotency_keys
    where grant_id = v_grant
      and created_at < pg_catalog.clock_timestamp() - interval '24 hours';

    select k.request_hash, k.response into v_hash, v_stored
    from public.idempotency_keys k
    where k.grant_id = v_grant and k.key = p_idempotency_key;

    if found then
      if v_hash <> p_request_hash then
        return jsonb_build_object('ok', false, 'status', 409, 'error', 'idempotency_conflict');
      end if;
      return v_stored || jsonb_build_object('replayed', true);
    end if;
  end if;

  v_window := pg_catalog.to_timestamp(
    (pg_catalog.floor(pg_catalog.date_part('epoch', pg_catalog.clock_timestamp()) / 60) * 60)::double precision
  );
  insert into public.rate_limit_buckets as b (grant_id, user_id, window_start, count)
  values (v_grant, v_user, v_window, 1)
  on conflict (grant_id, window_start)
  do update set count = b.count + 1
  returning count into v_count;

  if v_count > 60 then
    v_retry := pg_catalog.ceil(
      pg_catalog.date_part('epoch', v_window + interval '60 seconds' - pg_catalog.clock_timestamp())
    )::integer;
    if v_retry < 1 then
      v_retry := 1;
    end if;
    return jsonb_build_object(
      'ok', false,
      'status', 429,
      'error', 'rate_limited',
      'retry_after', v_retry
    );
  end if;

  -- p_op is one of agent_op_spec's names here, so the helper name is fixed text.
  execute pg_catalog.format(
    'select public.%I($1, $2, $3, $4)',
    'agent_op_' || pg_catalog.replace(p_op, '.', '_')
  )
  into v_response
  using v_user, v_grant, v_name, p_input;

  -- A successful write is stored so a retry with the same key replays it for 24h.
  -- A failed write is not stored: the caller may fix the input and retry.
  if v_is_write and (v_response ->> 'ok')::boolean then
    insert into public.idempotency_keys (grant_id, user_id, key, request_hash, response)
    values (v_grant, v_user, p_idempotency_key, p_request_hash, v_response);
  end if;

  return v_response;
end;
$$;

comment on function public.agent_dispatch(text, text, text, text, jsonb) is
  'Assistant entry point. SECURITY DEFINER. Authenticates a token hash, enforces one scope, rate-limits to 60/minute, replays Idempotency-Key for 24h on writes, then calls one private agent_op_* helper. Opportunity writes always land in the Inbox. Contact reads omit email, phone, links and notes.';

revoke all on function public.agent_dispatch(text, text, text, text, jsonb) from public;
grant execute on function public.agent_dispatch(text, text, text, text, jsonb) to anon, authenticated;
