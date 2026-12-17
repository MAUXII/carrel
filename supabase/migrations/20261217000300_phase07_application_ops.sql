-- Carrel - Phase 07 - assistant moves applications and files Applied claims.
-- Moving into a stage of kind 'applied' stays with the user: the assistant gets applied_needs_user.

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
    ('calendar.list', 'calendar:read', false),
    ('contacts.list', 'contacts:read', false),
    ('profile.read', 'profile:read', false)
  ) as v(op, scope, is_write)
  where v.op = p_op
$$;
revoke all on function public.agent_op_spec(text) from public, anon, authenticated;

-- Small helpers shared by the write operations.
create function public.agent_uuid(p_value text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is null or p_value !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return p_value::uuid;
end;
$$;
revoke all on function public.agent_uuid(text) from public, anon, authenticated;

create function public.agent_timestamptz(p_value text)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_value is null or p_value = '' then
    return null;
  end if;
  return p_value::timestamptz;
exception
  when others then
    return null;
end;
$$;
revoke all on function public.agent_timestamptz(text) from public, anon, authenticated;

create function public.agent_error(p_status integer, p_error text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object('ok', false, 'status', p_status, 'error', p_error)
$$;
revoke all on function public.agent_error(integer, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- applications.list: adds opportunity_id and claim_pending so an assistant can dedupe.
-- ---------------------------------------------------------------------------

create or replace function public.agent_op_applications_list(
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
            'opportunity_id', a.opportunity_id,
            'title', o.title,
            'url', o.source_url,
            'company', c.name,
            'stage', s.name,
            'stage_id', s.id,
            'stage_kind', s.kind,
            'applied_at', a.applied_at,
            'claim_pending', exists (
              select 1 from public.application_claims ac
              where ac.opportunity_id = a.opportunity_id
                and ac.user_id = a.user_id
                and ac.status = 'pending'
            ),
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
      ),
      'stages', (
        select coalesce(jsonb_agg(
          jsonb_build_object('id', s.id, 'name', s.name, 'kind', s.kind)
          order by s.position
        ), '[]'::jsonb)
        from public.pipeline_stages s
        where s.user_id = p_user
      )
    )
  );
end;
$$;
revoke all on function public.agent_op_applications_list(uuid, uuid, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- application.move: {application_id, stage_id}
-- ---------------------------------------------------------------------------

create function public.agent_op_application_move(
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
  v_app       uuid := public.agent_uuid(p_input ->> 'application_id');
  v_stage     uuid := public.agent_uuid(p_input ->> 'stage_id');
  v_old_stage uuid;
  v_applied   timestamptz;
  v_archived  timestamptz;
  v_kind      text;
  v_position  double precision;
begin
  if v_app is null or v_stage is null then
    return public.agent_error(400, 'invalid_input');
  end if;

  select a.stage_id, a.applied_at, a.archived_at into v_old_stage, v_applied, v_archived
  from public.applications a
  where a.id = v_app and a.user_id = p_user
  for update;
  if not found or v_archived is not null then
    return public.agent_error(404, 'not_found');
  end if;

  select s.kind into v_kind
  from public.pipeline_stages s
  where s.id = v_stage and s.user_id = p_user;
  if v_kind is null then
    return public.agent_error(404, 'not_found');
  end if;

  if v_kind = 'applied' and v_applied is null then
    return public.agent_error(409, 'applied_needs_user');
  end if;

  if v_old_stage is distinct from v_stage then
    select coalesce(max(a.position), 0) + 1024 into v_position
    from public.applications a
    where a.user_id = p_user and a.stage_id = v_stage;

    update public.applications
    set stage_id = v_stage, position = v_position
    where id = v_app and user_id = p_user;

    insert into public.activity_events (
      user_id, actor_type, actor_grant_id, subject_type, subject_id, action, changes
    )
    values (
      p_user, 'agent', p_grant, 'application', v_app, 'application.stage_changed',
      jsonb_build_object('from', v_old_stage, 'to', v_stage, 'grant', p_grant_name)
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', 200,
    'body', jsonb_build_object('result', 'moved', 'id', v_app, 'stage_id', v_stage)
  );
end;
$$;
revoke all on function public.agent_op_application_move(uuid, uuid, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- application.claim: {opportunity_id | source_url_normalized, applied_at, evidence{...}}
-- ---------------------------------------------------------------------------

create function public.agent_op_application_claim(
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
  v_opp        uuid := public.agent_uuid(p_input ->> 'opportunity_id');
  v_norm       text := nullif(pg_catalog.btrim(p_input ->> 'source_url_normalized'), '');
  v_applied_at timestamptz := public.agent_timestamptz(p_input ->> 'applied_at');
  v_ev         jsonb := p_input -> 'evidence';
  v_kind       text;
  v_observed   timestamptz;
  v_source     text;
  v_reference  text;
  v_summary    text;
  v_created    timestamptz;
  v_confirmed  timestamptz;
  v_claim      uuid;
begin
  if v_ev is null or jsonb_typeof(v_ev) <> 'object' or v_applied_at is null then
    return public.agent_error(400, 'invalid_input');
  end if;
  v_kind := v_ev ->> 'kind';
  v_observed := public.agent_timestamptz(v_ev ->> 'observed_at');
  v_source := nullif(pg_catalog.btrim(v_ev ->> 'source'), '');
  v_reference := nullif(pg_catalog.btrim(v_ev ->> 'reference'), '');
  v_summary := nullif(pg_catalog.btrim(v_ev ->> 'summary'), '');

  if v_kind is null
     or v_kind not in ('confirmation_email', 'confirmation_page', 'ats_portal', 'other')
     or v_observed is null
     or v_observed > pg_catalog.clock_timestamp() + interval '5 minutes'
     or v_source is null or char_length(v_source) > 500
     or v_summary is null or char_length(v_summary) > 500
     or (v_reference is not null and char_length(v_reference) > 200)
     or v_applied_at > pg_catalog.clock_timestamp() + interval '5 minutes' then
    return public.agent_error(400, 'invalid_input');
  end if;

  if v_opp is not null then
    select o.id, o.created_at into v_opp, v_created
    from public.opportunities o
    where o.id = v_opp and o.user_id = p_user;
  elsif v_norm is not null and char_length(v_norm) <= 2048 then
    select o.id, o.created_at into v_opp, v_created
    from public.opportunities o
    where o.source_url_normalized = v_norm and o.user_id = p_user;
  else
    return public.agent_error(400, 'invalid_input');
  end if;
  if v_opp is null then
    return public.agent_error(404, 'not_found');
  end if;

  if v_applied_at < v_created - interval '365 days' then
    return public.agent_error(400, 'invalid_input');
  end if;

  select a.applied_at into v_confirmed
  from public.applications a
  where a.opportunity_id = v_opp and a.user_id = p_user;
  if v_confirmed is not null then
    return public.agent_error(409, 'already_applied');
  end if;

  begin
    insert into public.application_claims (
      user_id, opportunity_id, grant_id, grant_name, claimed_applied_at, evidence
    )
    values (
      p_user, v_opp, p_grant, p_grant_name, v_applied_at,
      jsonb_strip_nulls(jsonb_build_object(
        'kind', v_kind,
        'observed_at', v_observed,
        'source', v_source,
        'reference', v_reference,
        'summary', v_summary
      ))
    )
    returning id into v_claim;
  exception
    when unique_violation then
      return public.agent_error(409, 'claim_pending');
  end;

  insert into public.activity_events (
    user_id, actor_type, actor_grant_id, subject_type, subject_id, action, changes
  )
  values (
    p_user, 'agent', p_grant, 'application_claim', v_claim, 'application.claimed',
    jsonb_build_object('opportunity_id', v_opp, 'applied_at', v_applied_at, 'grant', p_grant_name)
  );

  return jsonb_build_object(
    'ok', true,
    'status', 201,
    'body', jsonb_build_object('result', 'claimed', 'id', v_claim, 'opportunity_id', v_opp)
  );
end;
$$;
revoke all on function public.agent_op_application_claim(uuid, uuid, text, jsonb) from public, anon, authenticated;
