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
