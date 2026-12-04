-- Disposable CI-only baseline schema for exercising the orchestration migration.
-- Never run this fixture against a shared or production database.
create extension if not exists pgcrypto;
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin; end if;
end $$;
create table public.aahana_agent_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  title text not null,
  task text not null,
  status text not null default 'queued',
  source text not null default 'owner_request',
  priority integer not null default 50,
  approval_required boolean not null default false,
  attempt_count integer not null default 0,
  max_attempts integer not null default 3,
  scheduled_at timestamptz not null default now(),
  idempotency_key text,
  lease_token uuid,
  lease_expires_at timestamptz,
  heartbeat_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.aahana_agent_task_events (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.aahana_agent_tasks(id),
  event_type text not null,
  severity text not null,
  actor_type text not null,
  actor_id uuid,
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Mirror the production queue's existing constraints so migration tests detect
-- compatibility issues instead of passing against an unrealistically loose schema.
alter table public.aahana_agent_tasks
  add constraint aahana_agent_tasks_status_check
    check (status in ('pending_approval','queued','running','blocked','succeeded','failed','cancelled')),
  add constraint aahana_agent_tasks_source_check
    check (source in ('owner_request','scheduled','worker_retry')),
  add constraint aahana_agent_tasks_priority_check
    check (priority between 1 and 5),
  add constraint aahana_agent_tasks_approval_guard
    check (status not in ('queued','running','succeeded') or not approval_required or approved_at is not null),
  add constraint aahana_agent_tasks_lease_guard
    check ((lease_token is null and lease_expires_at is null) or (lease_token is not null and lease_expires_at is not null)),
  add constraint aahana_agent_tasks_attempt_count_check
    check (attempt_count between 0 and 5),
  add constraint aahana_agent_tasks_max_attempts_check
    check (max_attempts between 1 and 5),
  add constraint aahana_agent_tasks_title_check
    check (char_length(title) between 1 and 180),
  add constraint aahana_agent_tasks_task_check
    check (char_length(task) between 1 and 6000),
  add constraint aahana_agent_tasks_idempotency_key_check
    check (idempotency_key is null or char_length(idempotency_key) <= 160),
  add constraint aahana_agent_tasks_idempotency_key_key unique (idempotency_key);

alter table public.aahana_agent_task_events
  add constraint aahana_agent_task_events_actor_type_check
    check (actor_type in ('owner','scheduler','worker','validator','github')),
  add constraint aahana_agent_task_events_severity_check
    check (severity in ('debug','info','warning','error','critical')),
  add constraint aahana_agent_task_events_event_type_check
    check (char_length(event_type) between 1 and 80),
  add constraint aahana_agent_task_events_summary_check
    check (char_length(summary) between 1 and 500),
  add constraint aahana_agent_task_events_details_check
    check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 16384);
