-- Carrel · Phase 04 · interviews, documents, calendar feeds
--
-- Events on the calendar are not a separate table. They are interviews,
-- open tasks with a due time, and opportunity deadlines. The private feed
-- reads those rows through calendar_feed(), which never returns another
-- tenant's data and omits links unless the owner opted in.

-- ---------------------------------------------------------------------------
-- interviews
-- ---------------------------------------------------------------------------

create table public.interviews (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  application_id uuid not null,
  title         text not null,
  kind          text not null default 'other',
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  timezone      text not null,
  location      text,
  meeting_url   text,
  status        text not null default 'scheduled',
  prep_md       text,
  outcome_md    text,
  ics_sequence  integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint interviews_id_user_id_key unique (id, user_id),
  constraint interviews_application_fk
    foreign key (application_id, user_id)
    references public.applications (id, user_id)
    on delete cascade,
  constraint interviews_kind_check
    check (kind in ('screen', 'technical', 'onsite', 'final', 'other')),
  constraint interviews_title_length
    check (char_length(btrim(title)) between 1 and 200),
  constraint interviews_ends_after_start
    check (ends_at > starts_at),
  constraint interviews_status_check
    check (status in ('scheduled', 'completed', 'cancelled')),
  constraint interviews_location_length
    check (location is null or char_length(location) between 1 and 300),
  constraint interviews_meeting_url_format
    check (meeting_url is null or (char_length(meeting_url) <= 2048 and meeting_url ~* '^https?://')),
  constraint interviews_prep_md_length
    check (prep_md is null or char_length(prep_md) <= 100000),
  constraint interviews_outcome_md_length
    check (outcome_md is null or char_length(outcome_md) <= 100000),
  constraint interviews_ics_sequence_nonnegative
    check (ics_sequence >= 0)
);

comment on table public.interviews is
  'A scheduled conversation about one application. starts_at/ends_at are absolute instants; timezone is the IANA zone used to enter them.';

comment on column public.interviews.ics_sequence is
  'RFC 5545 SEQUENCE. Bumped when the time, title, place, link or status changes.';

create index interviews_user_id_starts_at_idx
  on public.interviews (user_id, starts_at);

create index interviews_application_id_user_id_idx
  on public.interviews (application_id, user_id);

create trigger interviews_set_updated_at
  before update on public.interviews
  for each row execute function public.set_updated_at();

create trigger interviews_validate_timezone
  before insert or update of timezone on public.interviews
  for each row execute function public.validate_profile_timezone();

-- Bump SEQUENCE only when a subscriber would see a different event.
create function public.bump_ics_sequence()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.ics_sequence := old.ics_sequence + 1;
  return new;
end;
$$;

comment on function public.bump_ics_sequence() is
  'BEFORE UPDATE trigger: increments ics_sequence. Attach it only to the columns a calendar subscriber sees.';

create trigger interviews_bump_ics_sequence
  before update of title, starts_at, ends_at, timezone, location, meeting_url, status
  on public.interviews
  for each row execute function public.bump_ics_sequence();

create trigger tasks_bump_ics_sequence
  before update of title, due_at, all_day
  on public.tasks
  for each row execute function public.bump_ics_sequence();

-- ---------------------------------------------------------------------------
-- interview_participants
-- ---------------------------------------------------------------------------

create table public.interview_participants (
  interview_id uuid not null,
  contact_id   uuid not null,
  user_id      uuid not null references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (interview_id, contact_id),
  constraint interview_participants_interview_fk
    foreign key (interview_id, user_id)
    references public.interviews (id, user_id)
    on delete cascade,
  constraint interview_participants_contact_fk
    foreign key (contact_id, user_id)
    references public.contacts (id, user_id)
    on delete cascade
);

create index interview_participants_contact_id_user_id_idx
  on public.interview_participants (contact_id, user_id);

-- ---------------------------------------------------------------------------
-- documents
-- ---------------------------------------------------------------------------

create table public.documents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  kind         text not null,
  title        text not null,
  storage_path text,
  external_url text,
  mime_type    text,
  size_bytes   bigint,
  checksum     text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint documents_id_user_id_key unique (id, user_id),
  constraint documents_kind_check
    check (kind in ('resume', 'cover_letter', 'portfolio', 'other')),
  constraint documents_title_length
    check (char_length(btrim(title)) between 1 and 200),
  constraint documents_one_source
    check (num_nonnulls(storage_path, external_url) = 1),
  constraint documents_storage_shape
    check (
      storage_path is null
      or (
        external_url is null
        and storage_path = user_id::text || '/' || id::text
        and mime_type is not null
        and char_length(mime_type) <= 200
        and size_bytes is not null
        and size_bytes > 0
        and size_bytes <= 52428800
      )
    ),
  constraint documents_external_url_format
    check (external_url is null or (char_length(external_url) <= 2048 and external_url ~* '^https?://')),
  constraint documents_checksum_format
    check (checksum is null or checksum ~ '^[0-9a-f]{64}$')
);

comment on table public.documents is
  'A resume, letter or link. A stored file lives at documents/{user_id}/{id} in the private documents bucket. The path check makes that prefix equal the row owner.';

comment on column public.documents.size_bytes is
  'Supabase Free object cap is 50 MB. Enforced here and on the bucket.';

create index documents_user_id_created_at_idx
  on public.documents (user_id, created_at desc);

create trigger documents_set_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- application_documents
-- ---------------------------------------------------------------------------

create table public.application_documents (
  application_id uuid not null,
  document_id    uuid not null,
  user_id        uuid not null references auth.users (id) on delete cascade,
  role           text not null,
  attached_at    timestamptz not null default now(),
  primary key (application_id, document_id),
  constraint application_documents_application_fk
    foreign key (application_id, user_id)
    references public.applications (id, user_id)
    on delete cascade,
  constraint application_documents_document_fk
    foreign key (document_id, user_id)
    references public.documents (id, user_id)
    on delete cascade,
  constraint application_documents_role_check
    check (role in ('sent_resume', 'sent_cover_letter', 'portfolio', 'other'))
);

comment on table public.application_documents is
  'The exact document version attached to an application, including the resume that was sent.';

create index application_documents_document_id_user_id_idx
  on public.application_documents (document_id, user_id);

-- ---------------------------------------------------------------------------
-- calendar_feeds
-- ---------------------------------------------------------------------------

create table public.calendar_feeds (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  token_hash       bytea not null unique,
  include_details  boolean not null default false,
  created_at       timestamptz not null default now(),
  revoked_at       timestamptz,
  last_fetched_at  timestamptz,
  updated_at       timestamptz not null default now(),
  constraint calendar_feeds_token_hash_length
    check (octet_length(token_hash) = 32)
);

comment on table public.calendar_feeds is
  'Private ICS subscription. token_hash is SHA-256 of a 32-byte token. The token is shown once and never stored.';

comment on column public.calendar_feeds.include_details is
  'When false the feed has the title and company only. Location and meeting links stay off.';

-- One live subscription per person. Rotating revokes the previous row first.
create unique index calendar_feeds_one_live_per_user
  on public.calendar_feeds (user_id)
  where revoked_at is null;

create trigger calendar_feeds_set_updated_at
  before update on public.calendar_feeds
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Today: interviews whose local date is today or tomorrow
-- ---------------------------------------------------------------------------

create view public.today_interviews
with (security_invoker = true) as
select
  i.id,
  i.user_id,
  i.application_id,
  i.title,
  i.starts_at,
  i.ends_at,
  i.timezone,
  i.status,
  o.title as role_title,
  c.name as company_name
from public.interviews i
join public.applications a
  on a.id = i.application_id
 and a.user_id = i.user_id
join public.opportunities o
  on o.id = a.opportunity_id
 and o.user_id = i.user_id
left join public.companies c
  on c.id = o.company_id
 and c.user_id = i.user_id
join public.profiles p
  on p.user_id = i.user_id
where i.status = 'scheduled'
  and (i.starts_at at time zone p.timezone)::date
      between (pg_catalog.now() at time zone p.timezone)::date
          and (pg_catalog.now() at time zone p.timezone)::date + 1;

comment on view public.today_interviews is
  'Scheduled interviews whose start falls on today or tomorrow in the profile time zone. security_invoker: RLS applies.';

-- ---------------------------------------------------------------------------
-- Private feed. Anonymous callers pass the SHA-256 hex of the URL token.
-- A miss or a revoked feed returns null so the route can answer 404.
-- ---------------------------------------------------------------------------

create function public.calendar_feed(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_user uuid;
  v_details boolean;
  v_zone text;
  v_events jsonb;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  select f.id, f.user_id, f.include_details
    into v_id, v_user, v_details
  from public.calendar_feeds f
  where f.token_hash = pg_catalog.decode(p_token_hash, 'hex')
    and f.revoked_at is null;

  if v_user is null then
    return null;
  end if;

  update public.calendar_feeds
  set last_fetched_at = pg_catalog.now()
  where id = v_id;

  select p.timezone into v_zone
  from public.profiles p
  where p.user_id = v_user;

  select coalesce(jsonb_agg(to_jsonb(s) order by s.starts_at), '[]'::jsonb)
    into v_events
  from (
    select
      'interview-' || i.id::text as uid,
      i.ics_sequence as sequence,
      i.starts_at,
      i.ends_at,
      false as all_day,
      i.title || coalesce(' · ' || c.name, '') as summary,
      case
        when v_details then nullif(pg_catalog.concat_ws(
          E'\n',
          nullif(i.location, ''),
          nullif(i.meeting_url, '')
        ), '')
        else null
      end as description,
      case when v_details then i.location else null end as location,
      case when v_details then i.meeting_url else null end as url,
      case when i.status = 'cancelled' then 'CANCELLED' else 'CONFIRMED' end as status
    from public.interviews i
    join public.applications a
      on a.id = i.application_id and a.user_id = i.user_id
    join public.opportunities o
      on o.id = a.opportunity_id and o.user_id = i.user_id
    left join public.companies c
      on c.id = o.company_id and c.user_id = i.user_id
    where i.user_id = v_user
      and i.starts_at < pg_catalog.now() + interval '400 days'
      and i.ends_at > pg_catalog.now() - interval '30 days'
      and (
        i.status <> 'cancelled'
        or i.updated_at > pg_catalog.now() - interval '30 days'
      )

    union all

    select
      'task-' || t.id::text,
      t.ics_sequence,
      t.due_at,
      case
        when t.all_day then t.due_at + interval '1 day'
        else t.due_at + interval '1 hour'
      end,
      t.all_day,
      t.title,
      null::text,
      null::text,
      null::text,
      'CONFIRMED'
    from public.tasks t
    where t.user_id = v_user
      and t.completed_at is null
      and t.due_at is not null
      and t.due_at < pg_catalog.now() + interval '400 days'
      and t.due_at > pg_catalog.now() - interval '30 days'

    union all

    select
      'deadline-' || o.id::text,
      0,
      o.deadline_at,
      o.deadline_at + interval '30 minutes',
      false,
      'Deadline · ' || o.title || coalesce(' · ' || c.name, ''),
      null::text,
      null::text,
      null::text,
      'CONFIRMED'
    from public.opportunities o
    left join public.companies c
      on c.id = o.company_id and c.user_id = o.user_id
    where o.user_id = v_user
      and o.deadline_at is not null
      and o.status in ('pending_review', 'saved')
      and o.deadline_at < pg_catalog.now() + interval '400 days'
      and o.deadline_at > pg_catalog.now() - interval '30 days'
  ) s;

  return jsonb_build_object(
    'timezone', coalesce(v_zone, 'UTC'),
    'include_details', v_details,
    'events', v_events
  );
end;
$$;

comment on function public.calendar_feed(text) is
  'ICS payload for one live feed. Argument is the hex SHA-256 of the URL token, never the token. Null when the feed is unknown or revoked.';

revoke all on function public.calendar_feed(text) from public;
grant execute on function public.calendar_feed(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Private documents bucket. Objects are {user_id}/{document_id}.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  52428800,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy documents_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documents'
    and split_part(name, '/', 1) = (select auth.uid())::text
  );

create policy documents_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documents'
    and split_part(name, '/', 1) = (select auth.uid())::text
  );

create policy documents_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'documents'
    and split_part(name, '/', 1) = (select auth.uid())::text
  );
