-- Aahana autonomous orchestration v2 (DRAFT; do not apply until reviewed).
-- Additive and owner/workstream scoped. Worker RPCs are service_role-only.
-- Student Mode is intentionally not made writable by this migration.

alter table public.aahana_agent_tasks
  add column if not exists workstream text,
  add column if not exists orchestration_task_id text,
  add column if not exists orchestration_record jsonb,
  add column if not exists revision bigint not null default 1,
  add column if not exists worker_id text;

alter table public.aahana_agent_tasks
  drop constraint if exists aahana_agent_tasks_workstream_check;

alter table public.aahana_agent_tasks
  add constraint aahana_agent_tasks_workstream_check
  check (workstream is null or workstream in (
    'core-assistant','creative-intelligence','autonomous-agent','flow','shield',
    'student-mode','graphicx','learning-videos','games'
  ));

-- The legacy global unique key would incorrectly collide across owners.
-- Existing live queue was verified empty before drafting this migration.
alter table public.aahana_agent_tasks drop constraint if exists aahana_agent_tasks_idempotency_key_key;

-- Align existing database bounds with the orchestration policy (0-100 priority, up to 20 attempts).
alter table public.aahana_agent_tasks drop constraint if exists aahana_agent_tasks_priority_check;
alter table public.aahana_agent_tasks add constraint aahana_agent_tasks_priority_check check (priority between 0 and 100);
alter table public.aahana_agent_tasks drop constraint if exists aahana_agent_tasks_attempt_count_check;
alter table public.aahana_agent_tasks add constraint aahana_agent_tasks_attempt_count_check check (attempt_count between 0 and 20);
alter table public.aahana_agent_tasks drop constraint if exists aahana_agent_tasks_max_attempts_check;
alter table public.aahana_agent_tasks add constraint aahana_agent_tasks_max_attempts_check check (max_attempts between 1 and 20);
alter table public.aahana_agent_tasks drop constraint if exists aahana_agent_tasks_idempotency_key_check;
alter table public.aahana_agent_tasks add constraint aahana_agent_tasks_idempotency_key_check check (idempotency_key is null or char_length(idempotency_key) <= 180);
create unique index if not exists aahana_agent_tasks_owner_idempotency_key
  on public.aahana_agent_tasks(owner_user_id, idempotency_key)
  where idempotency_key is not null;

create unique index if not exists aahana_agent_tasks_owner_orchestration_task_id
  on public.aahana_agent_tasks(owner_user_id, orchestration_task_id)
  where orchestration_task_id is not null;

create index if not exists aahana_agent_tasks_owner_workstream_queue_idx
  on public.aahana_agent_tasks(owner_user_id, workstream, priority, scheduled_at, created_at)
  where status in ('queued','running');

create or replace function public.aahana_enqueue_agent_task_v2(
  p_owner_user_id uuid,
  p_idempotency_key text,
  p_record jsonb,
  p_audit_event jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_record jsonb;
  v_task jsonb := p_record -> 'task';
begin
  if p_owner_user_id is null or p_idempotency_key is null
     or length(p_idempotency_key) not between 1 and 180
     or jsonb_typeof(p_record) is distinct from 'object'
     or jsonb_typeof(v_task) is distinct from 'object'
     or jsonb_typeof(coalesce(p_audit_event,'{}'::jsonb)) is distinct from 'object'
     or pg_column_size(coalesce(p_audit_event,'{}'::jsonb)) > 16384
     or (p_record ->> 'revision') is distinct from '1'
     or v_task ->> 'ownerId' is distinct from p_owner_user_id::text
     or v_task ->> 'idempotencyKey' is distinct from p_idempotency_key
     or v_task ->> 'state' is distinct from 'queued'
     or not coalesce(v_task ->> 'workstream' in (
       'core-assistant','creative-intelligence','autonomous-agent','flow','shield',
       'student-mode','graphicx','learning-videos','games'
     ),false)
     or not coalesce(v_task ->> 'state' in ('queued','claimed','checkpointed','awaiting-owner-review','blocked','failed','completed','cancelled'),false)
     or not coalesce(v_task ->> 'actionScope' in ('read-only','draft-change'),false)
     or (v_task ->> 'workstream' = 'student-mode' and v_task ->> 'actionScope' is distinct from 'read-only') then
    raise exception 'Invalid owner-scoped orchestration task' using errcode = '22023';
  end if;

  insert into public.aahana_agent_tasks(
    owner_user_id,title,task,status,source,priority,approval_required,
    attempt_count,max_attempts,scheduled_at,idempotency_key,workstream,orchestration_task_id,
    orchestration_record,revision,created_at,updated_at
  ) values (
    p_owner_user_id,
    left(v_task ->> 'title',160),
    left(v_task ->> 'title',1000),
    'queued','owner_request',
    greatest(0,least(100,coalesce((v_task ->> 'priority')::integer,50))),
    false,
    0,
    greatest(1,least(20,coalesce((v_task ->> 'maxAttempts')::integer,3))),
    now(),p_idempotency_key,v_task ->> 'workstream',v_task ->> 'taskId',
    p_record,1,now(),now()
  )
  on conflict (owner_user_id,idempotency_key) where idempotency_key is not null
  do nothing
  returning id into v_id;

  if v_id is null then
    select id, orchestration_record into v_id,v_record
    from public.aahana_agent_tasks
    where owner_user_id = p_owner_user_id and idempotency_key = p_idempotency_key;
    return jsonb_build_object('inserted',false,'record',v_record);
  end if;

  insert into public.aahana_agent_task_events(task_id,event_type,severity,actor_type,actor_id,summary,details)
  values (v_id,'task.enqueued','info','owner',p_owner_user_id,'Task queued',coalesce(p_audit_event,'{}'::jsonb));
  return jsonb_build_object('inserted',true,'record',p_record);
end;
$$;

create or replace function public.aahana_get_owned_agent_task_v2(
  p_owner_user_id uuid, p_task_id text
) returns jsonb
language sql
security definer
set search_path = ''
as $$
  select t.orchestration_record
  from public.aahana_agent_tasks t
  where t.owner_user_id = p_owner_user_id and t.orchestration_task_id = p_task_id
    and t.orchestration_record is not null
  limit 1;
$$;

create or replace function public.aahana_claim_agent_task_v2(
  p_owner_user_id uuid,
  p_worker_id text,
  p_workstream text,
  p_now timestamptz,
  p_lease_expires_at timestamptz,
  p_audit_event jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_token uuid := gen_random_uuid();
  v_record jsonb;
  v_task jsonb;
begin
  if p_owner_user_id is null or p_worker_id is null or length(p_worker_id) not between 1 and 100
     or p_now is null or p_lease_expires_at is null
     or jsonb_typeof(coalesce(p_audit_event,'{}'::jsonb)) is distinct from 'object'
     or pg_column_size(coalesce(p_audit_event,'{}'::jsonb)) > 16384
     or not coalesce(p_workstream in (
       'core-assistant','creative-intelligence','autonomous-agent','flow','shield',
       'student-mode','graphicx','learning-videos','games'
     ),false)
     or p_lease_expires_at <= p_now
     or p_lease_expires_at > p_now + interval '15 minutes' then
    raise exception 'Invalid claim scope or lease' using errcode = '22023';
  end if;

  select t.id into v_id
  from public.aahana_agent_tasks t
  where t.owner_user_id = p_owner_user_id
    and t.workstream = p_workstream
    and t.orchestration_record is not null
    -- This worker executes only allowlisted read-only work; draft changes remain queued for owner review.
    and t.orchestration_record #>> '{task,actionScope}' = 'read-only'
    and t.scheduled_at <= p_now
    and t.attempt_count < t.max_attempts
    and (
      (t.status = 'queued' and (not t.approval_required or t.approved_at is not null))
      or (t.status = 'running' and t.lease_expires_at < p_now)
    )
  order by t.priority desc,t.scheduled_at asc,t.created_at asc
  limit 1 for update skip locked;

  if v_id is null then return null; end if;

  update public.aahana_agent_tasks t
  set status='running',
      attempt_count=t.attempt_count+1,
      lease_token=v_token,
      lease_expires_at=p_lease_expires_at,
      heartbeat_at=p_now,
      worker_id=p_worker_id,
      started_at=coalesce(t.started_at,p_now),
      updated_at=p_now,
      revision=t.revision+1,
      orchestration_record=jsonb_set(
        jsonb_set(
          jsonb_set(
            jsonb_set(
              jsonb_set(t.orchestration_record,'{revision}',to_jsonb(t.revision+1)),
              '{task,state}','"claimed"'::jsonb
            ),
            '{task,attempt}',to_jsonb(t.attempt_count+1)
          ),
          '{task,lease}',jsonb_build_object(
            'workerId',p_worker_id,'claimToken',v_token::text,'expiresAt',
            (extract(epoch from p_lease_expires_at)*1000)::bigint
          )
        ),
        '{task,updatedAt}',to_jsonb((extract(epoch from p_now)*1000)::bigint)
      )
  where t.id=v_id
  returning t.orchestration_record into v_record;

  v_task := v_record -> 'task';
  insert into public.aahana_agent_task_events(task_id,event_type,severity,actor_type,summary,details)
  values (v_id,'task.claimed','info','worker','Task claimed',coalesce(p_audit_event,'{}'::jsonb));
  return v_record;
end;
$$;

create or replace function public.aahana_recover_expired_agent_tasks_v2(
  p_owner_user_id uuid, p_now timestamptz, p_limit integer, p_audit_event jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_out jsonb := '[]'::jsonb;
  v_state text;
  v_recovered jsonb;
begin
  if p_owner_user_id is null or p_now is null or p_limit is null or p_limit not between 1 and 100
     or jsonb_typeof(coalesce(p_audit_event,'{}'::jsonb)) is distinct from 'object'
     or pg_column_size(coalesce(p_audit_event,'{}'::jsonb)) > 16384 then
    raise exception 'Invalid lease recovery request' using errcode = '22023';
  end if;
  for v_row in
    select t.id,t.orchestration_record,t.attempt_count,t.max_attempts
    from public.aahana_agent_tasks t
    where t.owner_user_id=p_owner_user_id and t.status='running'
      and t.lease_expires_at < p_now and t.orchestration_record is not null
    order by t.lease_expires_at
    limit p_limit for update skip locked
  loop
    v_state := case when v_row.attempt_count >= v_row.max_attempts then 'failed'
      when jsonb_typeof(v_row.orchestration_record #> '{task,checkpoints}') = 'array'
        and jsonb_array_length(v_row.orchestration_record #> '{task,checkpoints}') > 0 then 'checkpointed'
      else 'queued' end;
    update public.aahana_agent_tasks t
    set status=case when v_state='failed' then 'failed' else 'queued' end,
        lease_token=null,lease_expires_at=null,worker_id=null,
        scheduled_at=case when v_state='queued' then p_now else t.scheduled_at end,
        finished_at=case when v_state='failed' then p_now else null end,
        updated_at=p_now,revision=t.revision+1,
        orchestration_record=jsonb_set(
          jsonb_set(
            jsonb_set(
              jsonb_set(t.orchestration_record,'{revision}',to_jsonb(t.revision+1)),
              '{task,state}',to_jsonb(v_state)),
            '{task,lease}','null'::jsonb
          ),
          '{task,updatedAt}',to_jsonb((extract(epoch from p_now)*1000)::bigint)
        )
    where t.id=v_row.id
    returning orchestration_record into v_recovered;
    insert into public.aahana_agent_task_events(task_id,event_type,severity,actor_type,summary,details)
    values(v_row.id,'task.lease_expired','warning','scheduler','Expired worker lease recovered',coalesce(p_audit_event,'{}'::jsonb));
    v_out := v_out || jsonb_build_array(v_recovered);
  end loop;
  return v_out;
end;
$$;

create or replace function public.aahana_compare_and_swap_agent_task_v2(
  p_owner_user_id uuid,
  p_task_id text,
  p_expected_revision bigint,
  p_next_record jsonb,
  p_audit_event jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_record jsonb;
  v_id uuid;
  v_updated boolean := false;
  v_task jsonb := p_next_record -> 'task';
  v_state text;
begin
  if p_owner_user_id is null or p_task_id is null or p_expected_revision is null or p_expected_revision < 1
     or jsonb_typeof(p_next_record) is distinct from 'object'
     or jsonb_typeof(v_task) is distinct from 'object'
     or jsonb_typeof(coalesce(p_audit_event,'{}'::jsonb)) is distinct from 'object'
     or pg_column_size(coalesce(p_audit_event,'{}'::jsonb)) > 16384
     or v_task ->> 'ownerId' is distinct from p_owner_user_id::text
     or v_task ->> 'taskId' is distinct from p_task_id
     or not coalesce(v_task ->> 'state' in ('queued','claimed','checkpointed','awaiting-owner-review','blocked','failed','completed','cancelled'),false)
     or not coalesce(v_task ->> 'actionScope' in ('read-only','draft-change'),false)
     or (p_next_record ->> 'revision') is distinct from (p_expected_revision+1)::text
     or not coalesce(v_task ->> 'workstream' in (
       'core-assistant','creative-intelligence','autonomous-agent','flow','shield',
       'student-mode','graphicx','learning-videos','games'
     ),false)
     or (v_task ->> 'workstream' = 'student-mode' and v_task ->> 'actionScope' is distinct from 'read-only') then
    raise exception 'Invalid compare-and-swap task record' using errcode = '22023';
  end if;
  v_state := v_task ->> 'state';
  update public.aahana_agent_tasks t
  set orchestration_record=p_next_record,
      revision=p_expected_revision+1,
      status=case v_state
        when 'claimed' then 'running'
        when 'completed' then 'succeeded'
        when 'failed' then 'failed'
        when 'blocked' then 'blocked'
        when 'awaiting-owner-review' then 'blocked'
        when 'cancelled' then 'cancelled'
        else 'queued'
      end,
      lease_token=case when v_state='claimed' then (v_task #>> '{lease,claimToken}')::uuid else null end,
      lease_expires_at=case when v_state='claimed' then to_timestamp(((v_task #>> '{lease,expiresAt}')::numeric)/1000) else null end,
      worker_id=case when v_state='claimed' then v_task #>> '{lease,workerId}' else null end,
      updated_at=now()
  where t.orchestration_task_id=p_task_id and t.owner_user_id=p_owner_user_id and t.revision=p_expected_revision
    and t.workstream=v_task ->> 'workstream'
    and t.orchestration_record #>> '{task,actionScope}' = v_task ->> 'actionScope'
    and t.orchestration_record #>> '{task,idempotencyKey}' = v_task ->> 'idempotencyKey'
    -- Database-level final approval: draft changes may only complete after
    -- the owner reviewed this exact task and supplied bounded evidence.
    and (
      v_task ->> 'actionScope' <> 'draft-change'
      or v_state <> 'completed'
      or (
        t.orchestration_record #>> '{task,state}' = 'awaiting-owner-review'
        and v_task #>> '{ownerApproval,approved}' = 'true'
        and v_task #>> '{ownerApproval,approverId}' = p_owner_user_id::text
        and coalesce(length(v_task #>> '{ownerApproval,evidenceRef}'),0) between 1 and 300
        and coalesce(v_task #>> '{ownerApproval,approvedAt}','') ~ '^[0-9]+$'
      )
    )
    and case
      -- Worker-owned lifecycle writes are valid only against the currently
      -- running row with its matching, unexpired fencing token.
      when p_audit_event ->> 'actorType' = 'worker' then
        t.status = 'running'
        and coalesce(p_audit_event ->> 'event' in (
          'task.checkpoint','task.request-owner-review','task.complete','task.fail','task.release'
        ),false)
        and coalesce(p_audit_event ->> 'claimToken' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
  returning t.id,t.orchestration_record into v_id,v_record;
  v_updated := found;
  if v_updated then
    insert into public.aahana_agent_task_events(task_id,event_type,severity,actor_type,actor_id,summary,details)
    values(v_id,coalesce(p_audit_event->>'event','task.updated'),'info',
      coalesce(p_audit_event->>'actorType','owner'),
      case when p_audit_event->>'actorId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then (p_audit_event->>'actorId')::uuid else null end,
      'Task state updated',coalesce(p_audit_event,'{}'::jsonb) - 'claimToken');
  else
    select t.id,t.orchestration_record into v_id,v_record
    from public.aahana_agent_tasks t where t.orchestration_task_id=p_task_id and t.owner_user_id=p_owner_user_id;
  end if;
  return jsonb_build_object('updated',v_updated,'record',v_record);
end;
$$;

revoke all on function public.aahana_enqueue_agent_task_v2(uuid,text,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.aahana_get_owned_agent_task_v2(uuid,text) from public,anon,authenticated;
revoke all on function public.aahana_claim_agent_task_v2(uuid,text,text,timestamptz,timestamptz,jsonb) from public,anon,authenticated;
revoke all on function public.aahana_recover_expired_agent_tasks_v2(uuid,timestamptz,integer,jsonb) from public,anon,authenticated;
revoke all on function public.aahana_compare_and_swap_agent_task_v2(uuid,text,bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.aahana_enqueue_agent_task_v2(uuid,text,jsonb,jsonb) to service_role;
grant execute on function public.aahana_get_owned_agent_task_v2(uuid,text) to service_role;
grant execute on function public.aahana_claim_agent_task_v2(uuid,text,text,timestamptz,timestamptz,jsonb) to service_role;
grant execute on function public.aahana_recover_expired_agent_tasks_v2(uuid,timestamptz,integer,jsonb) to service_role;
grant execute on function public.aahana_compare_and_swap_agent_task_v2(uuid,text,bigint,jsonb,jsonb) to service_role;
, false)
        and coalesce(p_audit_event ->> 'occurredAt' ~ '^[0-9]+
  returning t.id,t.orchestration_record into v_id,v_record;
  v_updated := found;
  if v_updated then
    insert into public.aahana_agent_task_events(task_id,event_type,severity,actor_type,actor_id,summary,details)
    values(v_id,coalesce(p_audit_event->>'event','task.updated'),'info',
      coalesce(p_audit_event->>'actorType','owner'),
      case when p_audit_event->>'actorId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then (p_audit_event->>'actorId')::uuid else null end,
      'Task state updated',coalesce(p_audit_event,'{}'::jsonb) - 'claimToken');
  else
    select t.id,t.orchestration_record into v_id,v_record
    from public.aahana_agent_tasks t where t.orchestration_task_id=p_task_id and t.owner_user_id=p_owner_user_id;
  end if;
  return jsonb_build_object('updated',v_updated,'record',v_record);
end;
$$;

revoke all on function public.aahana_enqueue_agent_task_v2(uuid,text,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.aahana_get_owned_agent_task_v2(uuid,text) from public,anon,authenticated;
revoke all on function public.aahana_claim_agent_task_v2(uuid,text,text,timestamptz,timestamptz,jsonb) from public,anon,authenticated;
revoke all on function public.aahana_recover_expired_agent_tasks_v2(uuid,timestamptz,integer,jsonb) from public,anon,authenticated;
revoke all on function public.aahana_compare_and_swap_agent_task_v2(uuid,text,bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.aahana_enqueue_agent_task_v2(uuid,text,jsonb,jsonb) to service_role;
grant execute on function public.aahana_get_owned_agent_task_v2(uuid,text) to service_role;
grant execute on function public.aahana_claim_agent_task_v2(uuid,text,text,timestamptz,timestamptz,jsonb) to service_role;
grant execute on function public.aahana_recover_expired_agent_tasks_v2(uuid,timestamptz,integer,jsonb) to service_role;
grant execute on function public.aahana_compare_and_swap_agent_task_v2(uuid,text,bigint,jsonb,jsonb) to service_role;
, false)
        and t.lease_token = (p_audit_event ->> 'claimToken')::uuid
        and t.lease_expires_at > to_timestamp(((p_audit_event ->> 'occurredAt')::numeric) / 1000)
      -- Only the authenticated owner may perform explicit review/cancellation
      -- decisions without a worker lease. The repository verifies identity
      -- before calling this service-role-only RPC.
      when p_audit_event ->> 'actorType' = 'owner' then
        coalesce(p_audit_event ->> 'event' in ('task.approve','task.reject','task.cancel'),false)
      else false
    end
  returning t.id,t.orchestration_record into v_id,v_record;
  v_updated := found;
  if v_updated then
    insert into public.aahana_agent_task_events(task_id,event_type,severity,actor_type,actor_id,summary,details)
    values(v_id,coalesce(p_audit_event->>'event','task.updated'),'info',
      coalesce(p_audit_event->>'actorType','owner'),
      case when p_audit_event->>'actorId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then (p_audit_event->>'actorId')::uuid else null end,
      'Task state updated',coalesce(p_audit_event,'{}'::jsonb) - 'claimToken');
  else
    select t.id,t.orchestration_record into v_id,v_record
    from public.aahana_agent_tasks t where t.orchestration_task_id=p_task_id and t.owner_user_id=p_owner_user_id;
  end if;
  return jsonb_build_object('updated',v_updated,'record',v_record);
end;
$$;

revoke all on function public.aahana_enqueue_agent_task_v2(uuid,text,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.aahana_get_owned_agent_task_v2(uuid,text) from public,anon,authenticated;
revoke all on function public.aahana_claim_agent_task_v2(uuid,text,text,timestamptz,timestamptz,jsonb) from public,anon,authenticated;
revoke all on function public.aahana_recover_expired_agent_tasks_v2(uuid,timestamptz,integer,jsonb) from public,anon,authenticated;
revoke all on function public.aahana_compare_and_swap_agent_task_v2(uuid,text,bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.aahana_enqueue_agent_task_v2(uuid,text,jsonb,jsonb) to service_role;
grant execute on function public.aahana_get_owned_agent_task_v2(uuid,text) to service_role;
grant execute on function public.aahana_claim_agent_task_v2(uuid,text,text,timestamptz,timestamptz,jsonb) to service_role;
grant execute on function public.aahana_recover_expired_agent_tasks_v2(uuid,timestamptz,integer,jsonb) to service_role;
grant execute on function public.aahana_compare_and_swap_agent_task_v2(uuid,text,bigint,jsonb,jsonb) to service_role;
