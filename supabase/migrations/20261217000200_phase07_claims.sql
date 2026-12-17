-- Carrel - Phase 07 - Applied claims.
-- An assistant that says it applied files a claim with evidence. Only the user turns a claim
-- into an Applied application (applied_confirmed_by = 'user'), one at a time or in a batch.

create table public.application_claims (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  opportunity_id     uuid not null,
  grant_id           uuid references public.agent_grants (id) on delete set null,
  grant_name         text not null,
  claimed_applied_at timestamptz not null,
  evidence           jsonb not null,
  status             text not null default 'pending',
  decided_at         timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  constraint application_claims_opportunity_fk
    foreign key (opportunity_id, user_id)
    references public.opportunities (id, user_id)
    on delete cascade,
  constraint application_claims_status_check
    check (status in ('pending', 'confirmed', 'rejected')),
  constraint application_claims_decided_at_matches_status
    check ((status = 'pending') = (decided_at is null)),
  constraint application_claims_grant_name_length
    check (char_length(btrim(grant_name)) between 1 and 100),
  constraint application_claims_evidence_object
    check (jsonb_typeof(evidence) = 'object'),
  constraint application_claims_evidence_size
    check (pg_column_size(evidence) <= 8192)
);

comment on table public.application_claims is
  'An assistant''s claim that the user applied to a job, with evidence. Only confirm_claims() turns it into an Applied application, as the user.';

create unique index application_claims_one_pending_idx
  on public.application_claims (opportunity_id)
  where status = 'pending';

create index application_claims_user_id_status_idx
  on public.application_claims (user_id, status, created_at desc);

create index application_claims_grant_id_idx
  on public.application_claims (grant_id);

create trigger application_claims_set_updated_at
  before update on public.application_claims
  for each row execute function public.set_updated_at();

alter table public.application_claims enable row level security;

revoke all on table public.application_claims from anon, authenticated;
grant select on table public.application_claims to authenticated;

create policy application_claims_select_own on public.application_claims
  for select to authenticated
  using (user_id = (select auth.uid()));

alter table public.activity_events drop constraint activity_events_subject_type_check;
alter table public.activity_events add constraint activity_events_subject_type_check
  check (subject_type in (
    'profile', 'pipeline_stage', 'company', 'contact', 'opportunity',
    'job_snapshot', 'application', 'interview', 'task', 'note', 'document',
    'agent_grant', 'import', 'calendar_feed', 'application_claim'
  ));

-- ---------------------------------------------------------------------------
-- confirm_claims / reject_claims
-- SECURITY DEFINER so claims stay closed to direct writes. Every statement is
-- scoped to carrel_require_user(); ids of other users come back as not_found.
-- ---------------------------------------------------------------------------

create function public.confirm_claims(p_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := public.carrel_require_user();
  v_stage     uuid;
  v_id        uuid;
  v_claim     record;
  v_app       uuid;
  v_archived  timestamptz;
  v_confirmed timestamptz;
  v_position  double precision;
  v_evidence  jsonb;
  v_done      jsonb := '[]'::jsonb;
  v_skipped   jsonb := '[]'::jsonb;
begin
  if p_ids is null or pg_catalog.cardinality(p_ids) = 0 then
    return pg_catalog.jsonb_build_object('confirmed', v_done, 'skipped', v_skipped);
  end if;
  if pg_catalog.cardinality(p_ids) > 100 then
    raise exception 'too_many_ids' using errcode = '22023';
  end if;

  select s.id into v_stage
  from public.pipeline_stages s
  where s.user_id = v_uid and s.kind = 'applied'
  order by s.position
  limit 1;

  foreach v_id in array (select pg_catalog.array_agg(distinct x) from pg_catalog.unnest(p_ids) x)
  loop
    select c.* into v_claim
    from public.application_claims c
    where c.id = v_id and c.user_id = v_uid
    for update;

    if not found then
      v_skipped := v_skipped || pg_catalog.jsonb_build_object('id', v_id, 'reason', 'not_found');
      continue;
    end if;
    if v_claim.status <> 'pending' then
      v_skipped := v_skipped || pg_catalog.jsonb_build_object('id', v_id, 'reason', 'not_pending');
      continue;
    end if;
    if v_stage is null then
      v_skipped := v_skipped || pg_catalog.jsonb_build_object('id', v_id, 'reason', 'no_applied_stage');
      continue;
    end if;

    v_evidence := v_claim.evidence
      || pg_catalog.jsonb_build_object('claim_id', v_claim.id, 'grant_name', v_claim.grant_name);

    select a.id, a.archived_at, a.applied_at into v_app, v_archived, v_confirmed
    from public.applications a
    where a.opportunity_id = v_claim.opportunity_id and a.user_id = v_uid
    for update;

    if v_app is not null and v_archived is not null then
      v_skipped := v_skipped || pg_catalog.jsonb_build_object('id', v_id, 'reason', 'archived');
      continue;
    end if;

    select coalesce(max(a.position), 0) + 1024 into v_position
    from public.applications a
    where a.user_id = v_uid and a.stage_id = v_stage;

    if v_app is null then
      insert into public.applications (
        user_id, opportunity_id, stage_id, position,
        applied_at, applied_confirmed_by, applied_evidence
      )
      values (
        v_uid, v_claim.opportunity_id, v_stage, v_position,
        v_claim.claimed_applied_at, 'user', v_evidence
      )
      returning id into v_app;

      update public.opportunities o
      set status = 'converted'
      where o.id = v_claim.opportunity_id and o.user_id = v_uid;

      insert into public.activity_events (user_id, subject_type, subject_id, action, changes)
      values (v_uid, 'application', v_app, 'application.created',
              pg_catalog.jsonb_build_object('opportunity_id', v_claim.opportunity_id, 'stage_id', v_stage));
    elsif v_confirmed is null then
      update public.applications
      set stage_id = v_stage,
          position = v_position,
          applied_at = v_claim.claimed_applied_at,
          applied_confirmed_by = 'user',
          applied_evidence = v_evidence
      where id = v_app and user_id = v_uid;
    end if;
    -- An application that was already confirmed keeps its own stage and date.

    update public.application_claims
    set status = 'confirmed', decided_at = pg_catalog.clock_timestamp()
    where id = v_claim.id and user_id = v_uid;

    insert into public.activity_events (user_id, subject_type, subject_id, action, changes)
    values (v_uid, 'application', v_app, 'application.applied_confirmed',
            pg_catalog.jsonb_build_object(
              'applied_at', v_claim.claimed_applied_at,
              'claim_id', v_claim.id,
              'grant_name', v_claim.grant_name
            ));

    v_done := v_done || pg_catalog.to_jsonb(v_id);
  end loop;

  return pg_catalog.jsonb_build_object('confirmed', v_done, 'skipped', v_skipped);
end;
$$;

comment on function public.confirm_claims(uuid[]) is
  'User confirms assistant Applied claims (max 100). Creates or moves the application into the first applied stage with applied_confirmed_by = user and the claim evidence. Returns {confirmed, skipped[{id, reason}]}. SECURITY DEFINER, scoped to auth.uid().';

create function public.reject_claims(p_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := public.carrel_require_user();
  v_id      uuid;
  v_status  text;
  v_done    jsonb := '[]'::jsonb;
  v_skipped jsonb := '[]'::jsonb;
begin
  if p_ids is null or pg_catalog.cardinality(p_ids) = 0 then
    return pg_catalog.jsonb_build_object('rejected', v_done, 'skipped', v_skipped);
  end if;
  if pg_catalog.cardinality(p_ids) > 100 then
    raise exception 'too_many_ids' using errcode = '22023';
  end if;

  foreach v_id in array (select pg_catalog.array_agg(distinct x) from pg_catalog.unnest(p_ids) x)
  loop
    select c.status into v_status
    from public.application_claims c
    where c.id = v_id and c.user_id = v_uid
    for update;

    if not found then
      v_skipped := v_skipped || pg_catalog.jsonb_build_object('id', v_id, 'reason', 'not_found');
      continue;
    end if;
    if v_status <> 'pending' then
      v_skipped := v_skipped || pg_catalog.jsonb_build_object('id', v_id, 'reason', 'not_pending');
      continue;
    end if;

    update public.application_claims
    set status = 'rejected', decided_at = pg_catalog.clock_timestamp()
    where id = v_id and user_id = v_uid;

    insert into public.activity_events (user_id, subject_type, subject_id, action, changes)
    values (v_uid, 'application_claim', v_id, 'application.claim_rejected', '{}'::jsonb);

    v_done := v_done || pg_catalog.to_jsonb(v_id);
  end loop;

  return pg_catalog.jsonb_build_object('rejected', v_done, 'skipped', v_skipped);
end;
$$;

comment on function public.reject_claims(uuid[]) is
  'User rejects assistant Applied claims (max 100). Returns {rejected, skipped[{id, reason}]}. SECURITY DEFINER, scoped to auth.uid().';

revoke all on function public.confirm_claims(uuid[]) from public, anon;
revoke all on function public.reject_claims(uuid[]) from public, anon;
grant execute on function public.confirm_claims(uuid[]) to authenticated;
grant execute on function public.reject_claims(uuid[]) to authenticated;
