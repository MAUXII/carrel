-- Carrel · Phase 03 · RLS, grants and workflow functions
--
-- Policies follow Phase 02: scoped `to authenticated`, (select auth.uid()).
-- Every new table resets Supabase's default privileges, then grants only
-- what it needs. All functions are SECURITY INVOKER: RLS applies to every
-- statement inside them, so they can never touch another tenant's rows.

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------

alter table public.contacts             enable row level security;
alter table public.job_snapshots        enable row level security;
alter table public.application_contacts enable row level security;
alter table public.imports              enable row level security;

revoke all on table
  public.contacts,
  public.job_snapshots,
  public.application_contacts,
  public.imports
from anon, authenticated;

grant select, insert, update, delete on table
  public.contacts,
  public.application_contacts,
  public.imports
to authenticated;

-- job_snapshots: immutable for users; removed only with the opportunity.
grant select, insert on table public.job_snapshots to authenticated;

-- contacts ------------------------------------------------------------------

create policy contacts_select_own on public.contacts
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy contacts_insert_own on public.contacts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy contacts_update_own on public.contacts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy contacts_delete_own on public.contacts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- job_snapshots -------------------------------------------------------------

create policy job_snapshots_select_own on public.job_snapshots
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy job_snapshots_insert_own on public.job_snapshots
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- application_contacts ------------------------------------------------------

create policy application_contacts_select_own on public.application_contacts
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy application_contacts_insert_own on public.application_contacts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy application_contacts_update_own on public.application_contacts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy application_contacts_delete_own on public.application_contacts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- imports -------------------------------------------------------------------

create policy imports_select_own on public.imports
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy imports_insert_own on public.imports
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy imports_update_own on public.imports
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy imports_delete_own on public.imports
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Shared helper: current user or fail
-- ---------------------------------------------------------------------------

create function public.carrel_require_user()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

-- ---------------------------------------------------------------------------
-- promote_opportunity: Inbox -> Pipeline in one transaction
-- ---------------------------------------------------------------------------

create function public.promote_opportunity(
  p_opportunity_id uuid,
  p_stage_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid      uuid := public.carrel_require_user();
  v_stage    uuid;
  v_app      uuid;
  v_position double precision;
begin
  select a.id into v_app
  from public.applications a
  where a.opportunity_id = p_opportunity_id and a.user_id = v_uid;
  if v_app is not null then
    return v_app; -- already promoted: idempotent
  end if;

  if p_stage_id is null then
    select s.id into v_stage
    from public.pipeline_stages s
    where s.user_id = v_uid and s.kind = 'active'
    order by s.position
    limit 1;
  else
    select s.id into v_stage
    from public.pipeline_stages s
    where s.user_id = v_uid and s.id = p_stage_id;
  end if;
  if v_stage is null then
    raise exception 'pipeline stage not found' using errcode = 'P0002';
  end if;

  update public.opportunities o
  set status = 'converted'
  where o.id = p_opportunity_id and o.user_id = v_uid;
  if not found then
    raise exception 'opportunity not found' using errcode = 'P0002';
  end if;

  select coalesce(max(a.position), 0) + 1024 into v_position
  from public.applications a
  where a.user_id = v_uid and a.stage_id = v_stage;

  insert into public.applications (user_id, opportunity_id, stage_id, position)
  values (v_uid, p_opportunity_id, v_stage, v_position)
  returning id into v_app;

  insert into public.activity_events (user_id, subject_type, subject_id, action, changes)
  values (v_uid, 'application', v_app, 'application.created',
          pg_catalog.jsonb_build_object('opportunity_id', p_opportunity_id, 'stage_id', v_stage));

  return v_app;
end;
$$;

comment on function public.promote_opportunity(uuid, uuid) is
  'Creates the application for an opportunity (first active stage by default), marks the opportunity converted, logs application.created. Idempotent. SECURITY INVOKER.';

-- ---------------------------------------------------------------------------
-- move_application: drag and drop / "Move to" in one transaction
-- ---------------------------------------------------------------------------

create function public.move_application(
  p_application_id uuid,
  p_stage_id uuid,
  p_position double precision,
  p_applied_at timestamptz default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid        uuid := public.carrel_require_user();
  v_old_stage  uuid;
  v_applied_at timestamptz;
  v_kind       text;
begin
  select a.stage_id, a.applied_at into v_old_stage, v_applied_at
  from public.applications a
  where a.id = p_application_id and a.user_id = v_uid
  for update;
  if not found then
    raise exception 'application not found' using errcode = 'P0002';
  end if;

  select s.kind into v_kind
  from public.pipeline_stages s
  where s.id = p_stage_id and s.user_id = v_uid;
  if v_kind is null then
    raise exception 'pipeline stage not found' using errcode = 'P0002';
  end if;

  if p_applied_at is not null and v_applied_at is null then
    -- Explicit user confirmation, passed in the same call.
    update public.applications
    set stage_id = p_stage_id,
        position = p_position,
        applied_at = p_applied_at,
        applied_confirmed_by = 'user'
    where id = p_application_id;

    insert into public.activity_events (user_id, subject_type, subject_id, action, changes)
    values (v_uid, 'application', p_application_id, 'application.applied_confirmed',
            pg_catalog.jsonb_build_object('applied_at', p_applied_at));
  else
    -- The applied-stage trigger rejects an unconfirmed move into an applied stage.
    update public.applications
    set stage_id = p_stage_id,
        position = p_position
    where id = p_application_id;
  end if;

  if v_old_stage is distinct from p_stage_id then
    insert into public.activity_events (user_id, subject_type, subject_id, action, changes)
    values (v_uid, 'application', p_application_id, 'application.stage_changed',
            pg_catalog.jsonb_build_object('from', v_old_stage, 'to', p_stage_id));
  end if;
end;
$$;

comment on function public.move_application(uuid, uuid, double precision, timestamptz) is
  'Moves an application to a stage/position. Entering an applied stage needs p_applied_at (explicit confirmation). Logs stage changes. SECURITY INVOKER.';

-- ---------------------------------------------------------------------------
-- Import commit
-- ---------------------------------------------------------------------------

-- Finds the user's company by domain, then by case-insensitive name; creates
-- it when missing. p_company: {"name", "domain", "website", ...} or null.
create function public.import_resolve_company(p_company jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid    uuid := public.carrel_require_user();
  v_id     uuid;
  v_name   text := pg_catalog.btrim(p_company ->> 'name');
  v_domain text := nullif(pg_catalog.btrim(p_company ->> 'domain'), '');
begin
  if p_company is null or jsonb_typeof(p_company) <> 'object' or coalesce(v_name, '') = '' then
    return null;
  end if;

  if v_domain is not null then
    select c.id into v_id from public.companies c
    where c.user_id = v_uid and pg_catalog.lower(c.domain) = pg_catalog.lower(v_domain);
  end if;
  if v_id is null then
    select c.id into v_id from public.companies c
    where c.user_id = v_uid and pg_catalog.lower(c.name) = pg_catalog.lower(v_name)
    order by c.created_at
    limit 1;
  end if;
  if v_id is null then
    insert into public.companies (user_id, name, domain, website, location, size, industry, notes_md)
    values (
      v_uid, v_name, v_domain,
      nullif(p_company ->> 'website', ''),
      nullif(p_company ->> 'location', ''),
      nullif(p_company ->> 'size', ''),
      nullif(p_company ->> 'industry', ''),
      nullif(p_company ->> 'notes_md', '')
    )
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

-- Writes a previewed import atomically. The payload was validated and
-- normalized by the app (Zod); table checks are the backstop.
-- Payload: {"companies": [...], "opportunities": [...], "contacts": [...]},
-- each item carrying "include": true|false.
create function public.commit_import(p_import_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid      uuid := public.carrel_require_user();
  v_payload  jsonb;
  v_status   text;
  v_item     jsonb;
  v_company  uuid;
  v_opp      uuid;
  v_contact  uuid;
  n_companies int := 0;
  n_opps      int := 0;
  n_snapshots int := 0;
  n_contacts  int := 0;
  n_dupes     int := 0;
  n_skipped   int := 0;
  v_report   jsonb;
begin
  select i.payload, i.status into v_payload, v_status
  from public.imports i
  where i.id = p_import_id and i.user_id = v_uid
  for update;
  if not found then
    raise exception 'import not found' using errcode = 'P0002';
  end if;
  if v_status <> 'previewed' then
    raise exception 'import is already %', v_status using errcode = '23514';
  end if;

  -- Companies without opportunities (round-trip of an export).
  for v_item in select * from pg_catalog.jsonb_array_elements(coalesce(v_payload -> 'companies', '[]'::jsonb)) loop
    if (v_item ->> 'include')::boolean is not true then
      n_skipped := n_skipped + 1;
      continue;
    end if;
    if public.import_resolve_company(v_item) is not null then
      n_companies := n_companies + 1;
    end if;
  end loop;

  for v_item in select * from pg_catalog.jsonb_array_elements(coalesce(v_payload -> 'opportunities', '[]'::jsonb)) loop
    if (v_item ->> 'include')::boolean is not true then
      n_skipped := n_skipped + 1;
      continue;
    end if;

    v_company := public.import_resolve_company(v_item -> 'company');
    v_opp := null;

    insert into public.opportunities (
      user_id, company_id, title, source_url, source_url_normalized, source, status,
      location, work_mode, salary_min, salary_max, salary_currency, salary_period,
      posted_at, deadline_at
    )
    values (
      v_uid, v_company, v_item ->> 'title',
      nullif(v_item ->> 'source_url', ''),
      nullif(v_item ->> 'source_url_normalized', ''),
      'import', 'pending_review',
      nullif(v_item ->> 'location', ''),
      nullif(v_item ->> 'work_mode', ''),
      (v_item ->> 'salary_min')::numeric,
      (v_item ->> 'salary_max')::numeric,
      nullif(v_item ->> 'salary_currency', ''),
      nullif(v_item ->> 'salary_period', ''),
      (v_item ->> 'posted_at')::timestamptz,
      (v_item ->> 'deadline_at')::timestamptz
    )
    on conflict (user_id, source_url_normalized) where source_url_normalized is not null
    do nothing
    returning id into v_opp;

    if v_opp is null then
      -- Same normalized URL already saved (possibly since the preview).
      n_dupes := n_dupes + 1;
      continue;
    end if;
    n_opps := n_opps + 1;

    if coalesce(pg_catalog.btrim(v_item ->> 'snapshot_text'), '') <> '' then
      insert into public.job_snapshots (user_id, opportunity_id, content_text, source_url)
      values (v_uid, v_opp, v_item ->> 'snapshot_text', nullif(v_item ->> 'source_url', ''));
      n_snapshots := n_snapshots + 1;
    end if;

    insert into public.activity_events (user_id, actor_type, subject_type, subject_id, action, changes)
    values (v_uid, 'import', 'opportunity', v_opp, 'opportunity.imported',
            pg_catalog.jsonb_build_object('import_id', p_import_id));
  end loop;

  for v_item in select * from pg_catalog.jsonb_array_elements(coalesce(v_payload -> 'contacts', '[]'::jsonb)) loop
    if (v_item ->> 'include')::boolean is not true then
      n_skipped := n_skipped + 1;
      continue;
    end if;

    v_company := public.import_resolve_company(v_item -> 'company');
    v_contact := null;

    -- Same email (or, without email, same name at the same company) = duplicate.
    select c.id into v_contact from public.contacts c
    where c.user_id = v_uid
      and (
        (nullif(v_item ->> 'email', '') is not null
          and pg_catalog.lower(c.email) = pg_catalog.lower(v_item ->> 'email'))
        or (nullif(v_item ->> 'email', '') is null
          and pg_catalog.lower(c.full_name) = pg_catalog.lower(v_item ->> 'full_name')
          and c.company_id is not distinct from v_company)
      )
    limit 1;
    if v_contact is not null then
      n_dupes := n_dupes + 1;
      continue;
    end if;

    insert into public.contacts (
      user_id, company_id, full_name, role, email, phone, linkedin_url, relationship, notes_md
    )
    values (
      v_uid, v_company, v_item ->> 'full_name',
      nullif(v_item ->> 'role', ''),
      nullif(v_item ->> 'email', ''),
      nullif(v_item ->> 'phone', ''),
      nullif(v_item ->> 'linkedin_url', ''),
      nullif(v_item ->> 'relationship', ''),
      nullif(v_item ->> 'notes_md', '')
    );
    n_contacts := n_contacts + 1;
  end loop;

  v_report := pg_catalog.jsonb_build_object(
    'companies', n_companies,
    'opportunities', n_opps,
    'snapshots', n_snapshots,
    'contacts', n_contacts,
    'duplicates', n_dupes,
    'skipped', n_skipped
  );

  update public.imports
  set status = 'committed', committed_at = pg_catalog.now(), report = v_report
  where id = p_import_id;

  insert into public.activity_events (user_id, actor_type, subject_type, subject_id, action, changes)
  values (v_uid, 'import', 'import', p_import_id, 'import.committed', v_report);

  return v_report;
end;
$$;

comment on function public.commit_import(uuid) is
  'Writes a previewed import in one transaction: companies (dedupe by domain, then name), opportunities (dedupe by normalized URL), job snapshots, contacts (dedupe by email or name+company). SECURITY INVOKER.';

-- ---------------------------------------------------------------------------
-- Search
-- ---------------------------------------------------------------------------

-- Prefix query from free text: "north back" -> 'north':* & 'back':*.
-- Non-alphanumeric characters split tokens, so user input cannot inject
-- tsquery operators. Returns null for empty input (matches nothing).
create function public.carrel_prefix_tsquery(q text)
returns tsquery
language sql
immutable
parallel safe
set search_path = ''
as $$
  select pg_catalog.to_tsquery(
    'simple'::regconfig,
    pg_catalog.string_agg(t.token || ':*', ' & ')
  )
  from (
    select tok as token
    from pg_catalog.regexp_split_to_table(
      pg_catalog.lower(pg_catalog.left(coalesce(q, ''), 200)),
      '[^[:alnum:]]+'
    ) as tok
    where tok <> ''
    limit 8
  ) t
$$;

create function public.search_workspace(q text, p_limit integer default 20)
returns table (
  kind           text,
  id             uuid,
  title          text,
  subtitle       text,
  application_id uuid,
  rank           real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with query as (
    select public.carrel_prefix_tsquery(q) as tsq
  )
  select * from (
    select 'opportunity'::text, o.id, o.title, c.name, a.id,
           pg_catalog.ts_rank(o.search, query.tsq) + coalesce(pg_catalog.ts_rank(c.search, query.tsq), 0::real) * 0.5::real
    from public.opportunities o
    cross join query
    left join public.companies c on c.id = o.company_id and c.user_id = o.user_id
    left join public.applications a on a.opportunity_id = o.id and a.user_id = o.user_id
    where o.search @@ query.tsq or c.search @@ query.tsq
    union all
    select 'company'::text, c.id, c.name, c.domain, null::uuid,
           pg_catalog.ts_rank(c.search, query.tsq)
    from public.companies c
    cross join query
    where c.search @@ query.tsq
    union all
    select 'contact'::text, ct.id, ct.full_name,
           pg_catalog.concat_ws(' · ', ct.role, co.name), null::uuid,
           pg_catalog.ts_rank(ct.search, query.tsq)
    from public.contacts ct
    cross join query
    left join public.companies co on co.id = ct.company_id and co.user_id = ct.user_id
    where ct.search @@ query.tsq
  ) r (kind, id, title, subtitle, application_id, rank)
  order by r.rank desc, r.title
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

comment on function public.search_workspace(text, integer) is
  'Prefix full-text search over opportunities (also by company name), companies and contacts. SECURITY INVOKER: RLS limits results to the caller.';

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------

revoke execute on function
  public.carrel_require_user(),
  public.promote_opportunity(uuid, uuid),
  public.move_application(uuid, uuid, double precision, timestamptz),
  public.import_resolve_company(jsonb),
  public.commit_import(uuid),
  public.carrel_prefix_tsquery(text),
  public.search_workspace(text, integer)
from public, anon;

grant execute on function
  public.carrel_require_user(),
  public.promote_opportunity(uuid, uuid),
  public.move_application(uuid, uuid, double precision, timestamptz),
  public.import_resolve_company(jsonb),
  public.commit_import(uuid),
  public.carrel_prefix_tsquery(text),
  public.search_workspace(text, integer)
to authenticated;

-- Trigger functions never need EXECUTE from clients.
revoke execute on function
  public.set_job_snapshot_hash(),
  public.enforce_import_terminal_status()
from public, anon, authenticated;
