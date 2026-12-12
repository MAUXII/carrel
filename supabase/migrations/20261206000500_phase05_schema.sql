-- Carrel · Phase 05 · agent grants, idempotency, rate limits
--
-- Agent writes do not mint a user JWT. D-07 asked to verify that in this phase:
-- the project has no JWT signing secret in the app environment, and the
-- service-role key stays off this path. agent_dispatch() (next migration) is
-- the boundary. These tables are the records it uses.

create table public.agent_grants (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  name               text not null,
  token_prefix       text not null,
  token_hash         bytea not null,
  scopes             text[] not null,
  requires_approval  boolean not null default true,
  last_used_at       timestamptz,
  expires_at         timestamptz,
  revoked_at         timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint agent_grants_id_user_id_key unique (id, user_id),
  constraint agent_grants_token_hash_key unique (token_hash),
  constraint agent_grants_name_length
    check (char_length(btrim(name)) between 1 and 80),
  constraint agent_grants_prefix_length
    check (char_length(token_prefix) = 8),
  constraint agent_grants_hash_length
    check (octet_length(token_hash) = 32),
  constraint agent_grants_scopes_check
    check (
      cardinality(scopes) between 1 and 16
      and scopes <@ array[
        'profile:read',
        'opportunities:read',
        'opportunities:write',
        'applications:read',
        'applications:write',
        'applications:confirm_applied',
        'calendar:read',
        'contacts:read',
        'contacts:write',
        'documents:read',
        'tasks:write'
      ]::text[]
    )
);

comment on table public.agent_grants is
  'A revocable assistant token. Only the SHA-256 hash is stored. The raw token is shown once.';

create index agent_grants_user_id_idx on public.agent_grants (user_id);

create trigger agent_grants_set_updated_at
  before update on public.agent_grants
  for each row execute function public.set_updated_at();

create table public.idempotency_keys (
  grant_id      uuid not null references public.agent_grants (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  key           text not null,
  request_hash  text not null,
  response      jsonb not null,
  created_at    timestamptz not null default now(),
  primary key (grant_id, key),
  constraint idempotency_keys_key_length
    check (char_length(key) between 1 and 200),
  constraint idempotency_keys_hash_format
    check (request_hash ~ '^[0-9a-f]{64}$'),
  constraint idempotency_keys_response_object
    check (jsonb_typeof(response) = 'object')
);

comment on table public.idempotency_keys is
  'One stored response per grant and Idempotency-Key, kept for 24 hours. Purged on the next call.';

create table public.rate_limit_buckets (
  grant_id      uuid not null references public.agent_grants (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  window_start  timestamptz not null,
  count         integer not null,
  primary key (grant_id, window_start),
  constraint rate_limit_buckets_count_check check (count > 0)
);

comment on table public.rate_limit_buckets is
  'Per-grant request counter. The window is one minute. No cron: old rows are left until the grant is deleted.';

alter table public.opportunities
  add column submitted_by_grant_id uuid references public.agent_grants (id) on delete set null;

comment on column public.opportunities.submitted_by_grant_id is
  'Set when an assistant submits the job. Clearing the grant keeps the opportunity.';

create index opportunities_submitted_by_grant_id_idx
  on public.opportunities (submitted_by_grant_id);

alter table public.activity_events
  add column actor_grant_id uuid references public.agent_grants (id) on delete set null;

comment on column public.activity_events.actor_grant_id is
  'Set when actor_type is agent. The grant name is also copied into changes so the log still reads after a rename.';

create index activity_events_actor_grant_id_idx
  on public.activity_events (actor_grant_id);
