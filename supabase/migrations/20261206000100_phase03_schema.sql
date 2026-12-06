-- Carrel · Phase 03 · core CRM schema
--
-- New tables: contacts, job_snapshots, application_contacts, imports.
-- Changes:    companies.search, contacts.search (full-text);
--             applications.position (board order) and applications.notes_md.
-- Spec:       docs/DATA_MODEL.md (§6 lists Phase 03 deviations).
-- RLS, policies, grants and functions live in 20261206000200_phase03_rls.sql.
--
-- Same conventions as Phase 02: text + check enums, user_id on every row,
-- composite FKs (parent_id, user_id), functions with search_path = ''.

-- ---------------------------------------------------------------------------
-- companies: full-text search
-- ---------------------------------------------------------------------------

alter table public.companies
  add column search tsvector generated always as (
    setweight(to_tsvector('simple'::regconfig, coalesce(name, '')), 'A')
    || setweight(to_tsvector('simple'::regconfig, regexp_replace(coalesce(domain, ''), '[.-]+', ' ', 'g')), 'B')
    || setweight(to_tsvector('simple'::regconfig, coalesce(industry, '')), 'C')
    || setweight(to_tsvector('simple'::regconfig, coalesce(location, '')), 'C')
  ) stored;

comment on column public.companies.search is
  'Full-text vector (simple config) over name (A), domain split on dots (B), industry and location (C).';

create index companies_search_idx
  on public.companies using gin (search);

-- ---------------------------------------------------------------------------
-- applications: board position and notes
-- ---------------------------------------------------------------------------

alter table public.applications
  add column position double precision not null default 0,
  add column notes_md text,
  add constraint applications_notes_md_length
    check (notes_md is null or char_length(notes_md) <= 100000);

comment on column public.applications.position is
  'Order inside a pipeline column (ascending). New cards take max + 1024; a moved card takes the midpoint of its neighbours.';

-- Give existing rows a stable order (oldest first) inside each column.
update public.applications a
set position = s.pos
from (
  select id, (row_number() over (partition by user_id, stage_id order by created_at, id)) * 1024.0 as pos
  from public.applications
) s
where s.id = a.id;

-- Replaces applications_user_id_stage_id_idx (same leading columns).
drop index public.applications_user_id_stage_id_idx;

create index applications_user_id_stage_id_position_idx
  on public.applications (user_id, stage_id, position);

-- ---------------------------------------------------------------------------
-- contacts
-- ---------------------------------------------------------------------------

create table public.contacts (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  company_id        uuid,
  full_name         text not null,
  role              text,
  email             text,
  phone             text,
  linkedin_url      text,
  relationship      text,
  notes_md          text,
  last_contacted_at timestamptz,
  search            tsvector generated always as (
    setweight(to_tsvector('simple'::regconfig, coalesce(full_name, '')), 'A')
    || setweight(to_tsvector('simple'::regconfig, coalesce(role, '')), 'B')
    || setweight(to_tsvector('simple'::regconfig, regexp_replace(coalesce(email, ''), '[@._+-]+', ' ', 'g')), 'C')
  ) stored,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  -- Parent key for the composite FK from application_contacts.
  constraint contacts_id_user_id_key unique (id, user_id),
  constraint contacts_company_fk
    foreign key (company_id, user_id)
    references public.companies (id, user_id)
    on delete set null (company_id),
  constraint contacts_full_name_length
    check (char_length(btrim(full_name)) between 1 and 200),
  constraint contacts_role_length
    check (role is null or char_length(role) <= 200),
  constraint contacts_email_format
    check (email is null or (char_length(email) <= 320 and email ~ '^[^@[:space:]]+@[^@[:space:]]+$')),
  constraint contacts_phone_length
    check (phone is null or char_length(phone) <= 50),
  constraint contacts_linkedin_url_format
    check (linkedin_url is null or (char_length(linkedin_url) <= 2048 and linkedin_url ~* '^https?://')),
  constraint contacts_relationship_length
    check (relationship is null or char_length(relationship) <= 100),
  constraint contacts_notes_md_length
    check (notes_md is null or char_length(notes_md) <= 100000)
);

comment on table public.contacts is
  'People the user deals with (recruiters, hiring managers, referrals). Typed by the user; never scraped.';

create index contacts_company_id_user_id_idx
  on public.contacts (company_id, user_id);

create index contacts_user_id_full_name_idx
  on public.contacts (user_id, full_name);

create index contacts_search_idx
  on public.contacts using gin (search);

create trigger contacts_set_updated_at
  before update on public.contacts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- job_snapshots (immutable)
-- ---------------------------------------------------------------------------

create table public.job_snapshots (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  opportunity_id uuid not null,
  captured_at    timestamptz not null default now(),
  content_text   text not null,
  -- Filled by trigger from content_text; any client value is overwritten.
  content_hash   text not null default '',
  source_url     text,
  created_at     timestamptz not null default now(),
  constraint job_snapshots_opportunity_fk
    foreign key (opportunity_id, user_id)
    references public.opportunities (id, user_id)
    on delete cascade,
  constraint job_snapshots_content_text_length
    check (char_length(btrim(content_text)) between 1 and 200000),
  constraint job_snapshots_content_hash_format
    check (content_hash ~ '^[0-9a-f]{64}$'),
  constraint job_snapshots_source_url_format
    check (source_url is null or (char_length(source_url) <= 2048 and source_url ~* '^https?://'))
);

comment on table public.job_snapshots is
  'Frozen job description captured when the opportunity was saved. Insert-only for users; removed with its opportunity.';

-- One copy of identical text per opportunity.
create unique index job_snapshots_opportunity_id_content_hash_key
  on public.job_snapshots (opportunity_id, user_id, content_hash);

create function public.set_job_snapshot_hash()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.content_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(new.content_text, 'UTF8')),
    'hex'
  );
  return new;
end;
$$;

comment on function public.set_job_snapshot_hash() is
  'BEFORE INSERT trigger on job_snapshots: content_hash = sha256(content_text) in hex.';

create trigger job_snapshots_set_hash
  before insert on public.job_snapshots
  for each row execute function public.set_job_snapshot_hash();

-- ---------------------------------------------------------------------------
-- application_contacts
-- ---------------------------------------------------------------------------

create table public.application_contacts (
  application_id uuid not null,
  contact_id     uuid not null,
  user_id        uuid not null references auth.users (id) on delete cascade,
  role           text,
  created_at     timestamptz not null default now(),
  primary key (application_id, contact_id),
  constraint application_contacts_application_fk
    foreign key (application_id, user_id)
    references public.applications (id, user_id)
    on delete cascade,
  constraint application_contacts_contact_fk
    foreign key (contact_id, user_id)
    references public.contacts (id, user_id)
    on delete cascade,
  constraint application_contacts_role_length
    check (role is null or char_length(role) <= 100)
);

create index application_contacts_contact_id_user_id_idx
  on public.application_contacts (contact_id, user_id);

create index application_contacts_user_id_idx
  on public.application_contacts (user_id);

-- ---------------------------------------------------------------------------
-- imports (preview first, commit second)
-- ---------------------------------------------------------------------------

create table public.imports (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  source         text not null default 'file',
  schema_version smallint not null,
  status         text not null default 'previewed',
  payload        jsonb not null,
  report         jsonb not null default '{}'::jsonb,
  committed_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint imports_source_check
    check (source in ('file', 'paste', 'agent')),
  constraint imports_schema_version_check
    check (schema_version = 1),
  constraint imports_status_check
    check (status in ('previewed', 'committed', 'discarded')),
  constraint imports_payload_object
    check (jsonb_typeof(payload) = 'object'),
  constraint imports_payload_size
    check (pg_column_size(payload) <= 4194304),
  constraint imports_report_object
    check (jsonb_typeof(report) = 'object'),
  constraint imports_committed_at_matches_status
    check ((status = 'committed') = (committed_at is not null))
);

comment on table public.imports is
  'JSON imports. payload is the normalized preview produced by the app; commit_import() writes it atomically.';

create index imports_user_id_created_at_idx
  on public.imports (user_id, created_at desc);

create trigger imports_set_updated_at
  before update on public.imports
  for each row execute function public.set_updated_at();

-- committed and discarded are terminal.
create function public.enforce_import_terminal_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'previewed' then
    raise exception 'import % is already %', old.id, old.status
      using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.enforce_import_terminal_status() is
  'BEFORE UPDATE trigger on imports: only a previewed import can change.';

create trigger imports_enforce_terminal_status
  before update on public.imports
  for each row execute function public.enforce_import_terminal_status();
