alter table public.flow_execution_runs
  add column if not exists idempotency_key uuid;

create unique index if not exists flow_execution_runs_user_idempotency_key
  on public.flow_execution_runs(user_id, idempotency_key)
  where idempotency_key is not null;

comment on column public.flow_execution_runs.idempotency_key is
  'Client-generated request identity used to safely replay dry-run history writes.';
