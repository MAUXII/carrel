-- Carrel · Phase 02 · core schema
--
-- Tables: profiles, pipeline_stages, companies, opportunities, applications,
--         tasks, activity_events.
-- Spec:   docs/DATA_MODEL.md (deviations are listed there, §5).
-- RLS, policies and grants live in 20261205000200_rls.sql. Until that migration
-- runs no row can be inserted anyway: every table requires a user_id that
-- references auth.users, and the signup trigger arrives in 20261205000300.
--
-- Conventions
--   * Enums are text + check constraints.
--   * Every user-owned table carries user_id (denormalized on children).
--   * Composite FK pattern: parents expose unique (id, user_id); children
--     reference (parent_id, user_id). A child can never point at another
--     tenant's parent, whatever RLS does.
--   * Functions use set search_path = '' and fully qualified names.

-- ---------------------------------------------------------------------------
-- Shared trigger functions
-- ---------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'BEFORE UPDATE trigger: stamps updated_at.';

create function public.validate_profile_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_timezone_names tz
    where tz.name = new.timezone
  ) then
    raise exception 'invalid time zone: %', new.timezone
      using errcode = '22023',
            hint = 'Use an IANA time zone name such as America/Sao_Paulo or UTC.';
  end if;
  return new;
end;
$$;

comment on function public.validate_profile_timezone() is
  'BEFORE INSERT/UPDATE trigger: profiles.timezone must be an IANA name known to the server (pg_timezone_names).';

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  display_name   text,
  headline       text,
  timezone       text not null default 'UTC',
  locale         text not null default 'en',
  week_start     smallint not null default 1,
  theme          text not null default 'system',
  mascot_enabled boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint profiles_display_name_length
    check (display_name is null or char_length(display_name) between 1 and 120),
  constraint profiles_headline_length
    check (headline is null or char_length(headline) <= 200),
  constraint profiles_timezone_length
    check (char_length(timezone) between 1 and 64),
  constraint profiles_locale_format
    check (locale ~ '^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  constraint profiles_week_start_range
    check (week_start between 0 and 6),
  constraint profiles_theme_check
    check (theme in ('system', 'light', 'dark'))
);

comment on table public.profiles is
  'One row per auth user. Created by the signup trigger (20261205000300).';
comment on column public.profiles.timezone is
  'IANA time zone name, validated against pg_timezone_names by trigger.';
comment on column public.profiles.week_start is
  '0 = Sunday ... 6 = Saturday. Default 1 (Monday, ISO 8601).';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger profiles_validate_timezone
  before insert or update of timezone on public.profiles
  for each row execute function public.validate_profile_timezone();

-- ---------------------------------------------------------------------------
-- pipeline_stages
-- ---------------------------------------------------------------------------

create table public.pipeline_stages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  position    integer not null,
  kind        text not null,
  color_token text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Parent key for the composite FK from applications. Must not be deferrable.
  constraint pipeline_stages_id_user_id_key unique (id, user_id),
  -- Deferrable so a reorder can swap positions inside one transaction.
  constraint pipeline_stages_user_id_position_key
    unique (user_id, position) deferrable initially deferred,
  constraint pipeline_stages_name_length
    check (char_length(btrim(name)) between 1 and 60),
  constraint pipeline_stages_position_nonnegative
    check (position >= 0),
  constraint pipeline_stages_kind_check
    check (kind in ('active', 'applied', 'interviewing', 'offer', 'closed_won', 'closed_lost')),
  constraint pipeline_stages_color_token_format
    check (color_token is null or color_token ~ '^[a-z][a-z0-9-]{0,39}$')
);

comment on table public.pipeline_stages is
  'User-configurable pipeline columns. Defaults are seeded on signup.';
comment on column public.pipeline_stages.kind is
  'Semantic meaning of the stage; drives Today counts and the applied-confirmation guard.';

-- The unique (user_id, position) index covers the user_id FK.

create trigger pipeline_stages_set_updated_at
  before update on public.pipeline_stages
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- companies
-- ---------------------------------------------------------------------------

create table public.companies (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  name       text not null,
  website    text,
  domain     text,
  location   text,
  size       text,
  industry   text,
  notes_md   text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint companies_id_user_id_key unique (id, user_id),
  constraint companies_name_length
    check (char_length(btrim(name)) between 1 and 200),
  constraint companies_website_format
    check (website is null or (char_length(website) <= 2048 and website ~* '^https?://')),
  constraint companies_domain_normalized
    check (
      domain is null
      or (
        char_length(domain) between 1 and 253
        and domain = lower(domain)
        and domain !~ '[[:space:]/:@?#]'
      )
    ),
  constraint companies_location_length
    check (location is null or char_length(location) <= 200),
  constraint companies_size_length
    check (size is null or char_length(size) <= 50),
  constraint companies_industry_length
    check (industry is null or char_length(industry) <= 100),
  constraint companies_notes_md_length
    check (notes_md is null or char_length(notes_md) <= 100000)
);

comment on column public.companies.domain is
  'Normalized host (lowercase, no scheme/path) used for duplicate detection.';

create unique index companies_user_id_domain_key
  on public.companies (user_id, lower(domain))
  where domain is not null;

create index companies_user_id_name_idx
  on public.companies (user_id, name);

create trigger companies_set_updated_at
  before update on public.companies
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- opportunities
-- ---------------------------------------------------------------------------

create table public.opportunities (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references auth.users (id) on delete cascade,
  company_id            uuid,
  title                 text not null,
  source_url            text,
  source_url_normalized text,
  source                text not null default 'manual',
  status                text not null default 'pending_review',
  location              text,
  work_mode             text,
  salary_min            numeric(14, 2),
  salary_max            numeric(14, 2),
  salary_currency       char(3),
  salary_period         text,
  posted_at             timestamptz,
  deadline_at           timestamptz,
  -- submitted_by_grant_id uuid -> agent_grants is added in Phase 05 together
  -- with the agent_grants table.
  search                tsvector generated always as (
    setweight(to_tsvector('simple'::regconfig, coalesce(title, '')), 'A')
    || setweight(to_tsvector('simple'::regconfig, coalesce(location, '')), 'C')
  ) stored,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  -- Parent key for the composite FK from applications.
  constraint opportunities_id_user_id_key unique (id, user_id),
  -- Optional parent: deleting a company clears only company_id (PG 15+ syntax).
  constraint opportunities_company_fk
    foreign key (company_id, user_id)
    references public.companies (id, user_id)
    on delete set null (company_id),
  constraint opportunities_title_length
    check (char_length(btrim(title)) between 1 and 300),
  constraint opportunities_source_url_format
    check (source_url is null or (char_length(source_url) <= 2048 and source_url ~* '^https?://')),
  constraint opportunities_source_url_normalized_length
    check (source_url_normalized is null or char_length(source_url_normalized) between 1 and 2048),
  constraint opportunities_source_check
    check (source in ('manual', 'import', 'agent', 'extension')),
  constraint opportunities_status_check
    check (status in ('pending_review', 'saved', 'dismissed', 'converted')),
  constraint opportunities_location_length
    check (location is null or char_length(location) <= 200),
  constraint opportunities_work_mode_check
    check (work_mode is null or work_mode in ('onsite', 'hybrid', 'remote')),
  constraint opportunities_salary_nonnegative
    check ((salary_min is null or salary_min >= 0) and (salary_max is null or salary_max >= 0)),
  constraint opportunities_salary_range
    check (salary_min is null or salary_max is null or salary_min <= salary_max),
  constraint opportunities_salary_currency_format
    check (salary_currency is null or salary_currency ~ '^[A-Z]{3}$'),
  constraint opportunities_salary_period_check
    check (salary_period is null or salary_period in ('hour', 'day', 'week', 'month', 'year'))
);

comment on table public.opportunities is
  'A job the user may pursue. Lands in Inbox as pending_review; becomes an application when converted.';
comment on column public.opportunities.search is
  'Full-text vector (simple config: language-neutral, no stemming) over title (A) and location (C).';

create index opportunities_user_id_status_created_at_idx
  on public.opportunities (user_id, status, created_at desc);

create index opportunities_user_id_deadline_at_idx
  on public.opportunities (user_id, deadline_at)
  where deadline_at is not null;

create index opportunities_company_id_user_id_idx
  on public.opportunities (company_id, user_id);

create unique index opportunities_user_id_source_url_normalized_key
  on public.opportunities (user_id, source_url_normalized)
  where source_url_normalized is not null;

create index opportunities_search_idx
  on public.opportunities using gin (search);

create trigger opportunities_set_updated_at
  before update on public.opportunities
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- applications
-- ---------------------------------------------------------------------------

create table public.applications (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users (id) on delete cascade,
  opportunity_id       uuid not null,
  stage_id             uuid not null,
  applied_at           timestamptz,
  applied_confirmed_by text,
  applied_evidence     jsonb,
  priority             smallint not null default 0,
  next_action_at       timestamptz,
  archived_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  -- Parent key for the composite FK from tasks.
  constraint applications_id_user_id_key unique (id, user_id),
  -- One application per opportunity.
  constraint applications_opportunity_id_key unique (opportunity_id),
  -- An application cannot exist without its opportunity.
  constraint applications_opportunity_fk
    foreign key (opportunity_id, user_id)
    references public.opportunities (id, user_id)
    on delete cascade,
  -- NO ACTION (not RESTRICT): a stage that still holds applications cannot be
  -- deleted, but the check runs at end of statement so the auth.users cascade
  -- (which removes stages and applications together) still succeeds.
  constraint applications_stage_fk
    foreign key (stage_id, user_id)
    references public.pipeline_stages (id, user_id)
    on delete no action,
  constraint applications_applied_confirmed_by_check
    check (applied_confirmed_by is null or applied_confirmed_by in ('user', 'agent_with_evidence')),
  -- Non-negotiable: never mark applied without reliable confirmation.
  constraint applications_applied_requires_confirmation
    check (applied_at is null or applied_confirmed_by is not null),
  constraint applications_confirmation_requires_applied_at
    check (applied_confirmed_by is null or applied_at is not null),
  constraint applications_agent_confirmation_requires_evidence
    check (applied_confirmed_by is distinct from 'agent_with_evidence' or applied_evidence is not null),
  constraint applications_applied_evidence_object
    check (applied_evidence is null or jsonb_typeof(applied_evidence) = 'object'),
  constraint applications_priority_range
    check (priority between 0 and 3)
);

comment on table public.applications is
  'A confirmed pursuit of an opportunity. applied_at requires applied_confirmed_by.';
comment on column public.applications.priority is
  '0 = none, 1 = low, 2 = medium, 3 = high.';

create index applications_user_id_stage_id_idx
  on public.applications (user_id, stage_id);

create index applications_stage_id_user_id_idx
  on public.applications (stage_id, user_id);

create index applications_user_id_next_action_at_idx
  on public.applications (user_id, next_action_at)
  where next_action_at is not null and archived_at is null;

-- applications_opportunity_id_key (unique on opportunity_id) covers the
-- opportunity FK lookups.

create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- Backstop for the applied rule at the pipeline level: an application can only
-- sit in a stage of kind 'applied' when applied_at is set (and therefore, by
-- the check constraint above, confirmed).
create function public.enforce_applied_stage_confirmation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.applied_at is null and exists (
    select 1
    from public.pipeline_stages s
    where s.id = new.stage_id
      and s.user_id = new.user_id
      and s.kind = 'applied'
  ) then
    raise exception 'application cannot enter an applied stage without a confirmed applied_at'
      using errcode = '23514',
            hint = 'Set applied_at and applied_confirmed_by in the same write.';
  end if;
  return new;
end;
$$;

comment on function public.enforce_applied_stage_confirmation() is
  'BEFORE INSERT/UPDATE trigger on applications: a stage of kind applied requires applied_at.';

create trigger applications_enforce_applied_stage
  before insert or update of stage_id, applied_at on public.applications
  for each row execute function public.enforce_applied_stage_confirmation();

-- Same rule when a stage is re-typed to 'applied' while it holds unconfirmed
-- applications.
create function public.enforce_applied_stage_kind_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind = 'applied'
     and old.kind is distinct from 'applied'
     and exists (
       select 1
       from public.applications a
       where a.stage_id = new.id
         and a.user_id = new.user_id
         and a.applied_at is null
     ) then
    raise exception 'stage holds applications without a confirmed applied_at; it cannot become an applied stage'
      using errcode = '23514',
            hint = 'Confirm or move those applications first.';
  end if;
  return new;
end;
$$;

comment on function public.enforce_applied_stage_kind_change() is
  'BEFORE UPDATE OF kind trigger on pipeline_stages: keeps the applied-confirmation rule when a stage is re-typed.';

create trigger pipeline_stages_enforce_applied_kind
  before update of kind on public.pipeline_stages
  for each row execute function public.enforce_applied_stage_kind_change();

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------

create table public.tasks (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  application_id uuid,
  kind           text not null default 'todo',
  title          text not null,
  due_at         timestamptz,
  all_day        boolean not null default false,
  completed_at   timestamptz,
  checklist      jsonb,
  ics_sequence   integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  -- Optional parent, but a task attached to an application is about that
  -- application: deleting the application deletes its tasks.
  constraint tasks_application_fk
    foreign key (application_id, user_id)
    references public.applications (id, user_id)
    on delete cascade,
  constraint tasks_kind_check
    check (kind in ('todo', 'follow_up', 'prep', 'deadline')),
  constraint tasks_title_length
    check (char_length(btrim(title)) between 1 and 300),
  constraint tasks_all_day_requires_due_at
    check (not all_day or due_at is not null),
  constraint tasks_checklist_array
    check (checklist is null or jsonb_typeof(checklist) = 'array'),
  constraint tasks_ics_sequence_nonnegative
    check (ics_sequence >= 0)
);

comment on column public.tasks.due_at is
  'For all_day tasks: local midnight of the due date in the profile time zone at creation.';
comment on column public.tasks.checklist is
  'Array of checklist items; shape validated by Zod in the service layer.';

create index tasks_user_id_completed_at_due_at_idx
  on public.tasks (user_id, completed_at, due_at);

create index tasks_application_id_user_id_idx
  on public.tasks (application_id, user_id);

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- activity_events (append-only)
-- ---------------------------------------------------------------------------

create table public.activity_events (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  occurred_at  timestamptz not null default now(),
  actor_type   text not null default 'user',
  -- actor_grant_id uuid -> agent_grants is added in Phase 05 together with
  -- the agent_grants table.
  subject_type text not null,
  subject_id   uuid,
  action       text not null,
  changes      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  constraint activity_events_actor_type_check
    check (actor_type in ('user', 'agent', 'system', 'import')),
  constraint activity_events_subject_type_check
    check (subject_type in (
      'profile', 'pipeline_stage', 'company', 'contact', 'opportunity',
      'job_snapshot', 'application', 'interview', 'task', 'note', 'document',
      'agent_grant', 'import', 'calendar_feed'
    )),
  constraint activity_events_action_format
    check (action ~ '^[a-z][a-z0-9_.]{0,63}$'),
  constraint activity_events_changes_object
    check (jsonb_typeof(changes) = 'object'),
  constraint activity_events_changes_size
    check (pg_column_size(changes) <= 16384)
);

comment on table public.activity_events is
  'Append-only audit/activity log. Users may select and insert; no update or delete (removed only by account deletion cascade).';

create index activity_events_user_id_occurred_at_idx
  on public.activity_events (user_id, occurred_at desc);

create index activity_events_subject_type_subject_id_idx
  on public.activity_events (subject_type, subject_id);
