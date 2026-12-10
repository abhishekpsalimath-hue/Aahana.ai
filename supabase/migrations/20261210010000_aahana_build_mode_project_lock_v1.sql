-- Serialize Build Mode executions per owner-owned project.
-- The authenticated user can acquire/release only a lock for their own active project.
-- A five-minute lease recovers safely if a serverless invocation is terminated before finally runs.

create table if not exists public.aahana_build_locks (
  project_id uuid primary key references public.projects(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  lock_token uuid not null unique,
  created_at timestamptz not null default statement_timestamp(),
  expires_at timestamptz not null,
  constraint aahana_build_locks_expiry_after_creation
    check (expires_at > created_at)
);

create index if not exists aahana_build_locks_expiry_idx
  on public.aahana_build_locks(expires_at);

alter table public.aahana_build_locks enable row level security;
revoke all on table public.aahana_build_locks from public, anon, authenticated;

create or replace function public.acquire_aahana_build_lock(
  p_project_id uuid,
  p_lock_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_rows integer;
begin
  if v_owner_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_project_id is null or p_lock_token is null then
    raise exception 'project and lock token are required' using errcode = '22023';
  end if;

  insert into public.aahana_build_locks (
    project_id, owner_user_id, lock_token, created_at, expires_at
  )
  select p.id, p.user_id, p_lock_token, statement_timestamp(),
         statement_timestamp() + interval '5 minutes'
  from public.projects p
  where p.id = p_project_id
    and p.user_id = v_owner_id
    and p.status <> 'archived'
  on conflict (project_id) do update
    set owner_user_id = excluded.owner_user_id,
        lock_token = excluded.lock_token,
        created_at = statement_timestamp(),
        expires_at = statement_timestamp() + interval '5 minutes'
    where public.aahana_build_locks.expires_at <= statement_timestamp()
       or (
         public.aahana_build_locks.owner_user_id = v_owner_id
         and public.aahana_build_locks.lock_token = p_lock_token
       );

  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

create or replace function public.release_aahana_build_lock(
  p_lock_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_rows integer;
begin
  if v_owner_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_lock_token is null then
    raise exception 'lock token is required' using errcode = '22023';
  end if;

  delete from public.aahana_build_locks
  where owner_user_id = v_owner_id
    and lock_token = p_lock_token;

  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

revoke all on function public.acquire_aahana_build_lock(uuid, uuid) from public, anon, authenticated;
revoke all on function public.release_aahana_build_lock(uuid) from public, anon, authenticated;
grant execute on function public.acquire_aahana_build_lock(uuid, uuid) to authenticated;
grant execute on function public.release_aahana_build_lock(uuid) to authenticated;

comment on table public.aahana_build_locks is
  'Private per-project Build Mode lease. Browser roles cannot read or mutate rows directly.';
comment on function public.acquire_aahana_build_lock(uuid, uuid) is
  'Atomically acquires a five-minute Build Mode lease only for the authenticated owner of an active project.';
comment on function public.release_aahana_build_lock(uuid) is
  'Releases only the Build Mode lease matching the authenticated owner and exact lock token.';
