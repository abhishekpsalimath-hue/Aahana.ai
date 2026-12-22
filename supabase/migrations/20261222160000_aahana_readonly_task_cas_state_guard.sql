-- Aahana read-only task CAS state guard.
-- Additive function replacement only; preserves the deployed five-argument RPC
-- signature and existing grants. Do not apply to production without independent
-- review, disposable PostgreSQL replay, and explicit release authorization.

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
      when t.status = 'running' then
        case
          -- CASE guarantees the UUID cast is never evaluated for malformed tokens;
          -- boolean AND terms alone do not guarantee left-to-right evaluation.
          when coalesce(p_audit_event ->> 'claimToken' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', false)
            then t.lease_token = (p_audit_event ->> 'claimToken')::uuid
          else false
        end
        and coalesce(p_audit_event ->> 'occurredAt' ~ '^[0-9]+$', false)
        and t.lease_expires_at > to_timestamp(((p_audit_event ->> 'occurredAt')::numeric) / 1000)
      -- Claim RPC is the only path that may turn a read-only queued task into a
      -- running task. CAS cannot manufacture a lease or finish work off-queue.
      when v_task ->> 'actionScope' = 'read-only'
        and v_state in ('claimed','checkpointed','completed','failed') then false
      else true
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
, false)
            then t.lease_token = (p_audit_event ->> 'claimToken')::uuid
          else false
        end
        and coalesce(p_audit_event ->> 'occurredAt' ~ '^[0-9]+
      -- Claim RPC is the only path that may turn a read-only queued task into a
      -- running task. CAS cannot manufacture a lease or finish work off-queue.
      when v_task ->> 'actionScope' = 'read-only'
        and v_state in ('claimed','checkpointed','completed','failed') then false
      else true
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
, false)
        and t.lease_expires_at > to_timestamp(((p_audit_event ->> 'occurredAt')::numeric) / 1000)
      -- Claim RPC is the only path that may turn a read-only queued task into a
      -- running task. CAS cannot manufacture a lease or finish work off-queue.
      when v_task ->> 'actionScope' = 'read-only'
        and v_state in ('claimed','checkpointed','completed','failed') then false
      else true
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
