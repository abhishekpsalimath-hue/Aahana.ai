-- Owner-scoped listing for the private Aahana orchestration queue.
-- This exposes canonical task records only to the server-side service role.

create index if not exists aahana_agent_tasks_owner_updated_idx
  on public.aahana_agent_tasks(owner_user_id, updated_at desc, created_at desc)
  where orchestration_record is not null;

create or replace function public.aahana_list_owned_agent_tasks_v2(
  p_owner_user_id uuid,
  p_limit integer default 50
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_records jsonb;
begin
  if p_owner_user_id is null or p_limit is null or p_limit not between 1 and 100 then
    raise exception 'Invalid owner task list request' using errcode = '22023';
  end if;

  select coalesce(
    jsonb_agg(task_rows.orchestration_record order by task_rows.updated_at desc, task_rows.created_at desc),
    '[]'::jsonb
  )
  into v_records
  from (
    select t.orchestration_record, t.updated_at, t.created_at
    from public.aahana_agent_tasks t
    where t.owner_user_id = p_owner_user_id
      and t.orchestration_record is not null
    order by t.updated_at desc, t.created_at desc
    limit p_limit
  ) task_rows;

  return v_records;
end;
$$;

revoke all on function public.aahana_list_owned_agent_tasks_v2(uuid,integer) from public, anon, authenticated;
grant execute on function public.aahana_list_owned_agent_tasks_v2(uuid,integer) to service_role;
