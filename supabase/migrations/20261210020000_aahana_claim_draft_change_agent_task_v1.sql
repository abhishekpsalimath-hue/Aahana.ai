-- Separate service-role-only claim path for isolated draft-code execution.
-- This does not approve or complete a task. Owner approval is still required
-- before the task can transition from awaiting-owner-review to completed.
create or replace function public.aahana_claim_draft_change_agent_task_v1(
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
  if p_owner_user_id is null then
    raise exception 'Draft claim requires an owner id' using errcode = '22023';
  end if;
  if p_worker_id is null or length(p_worker_id) not between 1 and 100 then
    raise exception 'Draft claim worker id is invalid' using errcode = '22023';
  end if;
  if p_now is null or p_lease_expires_at is null then
    raise exception 'Draft claim timestamps are required' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_audit_event,'{}'::jsonb)) is distinct from 'object'
     or pg_column_size(coalesce(p_audit_event,'{}'::jsonb)) > 16384 then
    raise exception 'Draft claim audit event is invalid' using errcode = '22023';
  end if;
  if not coalesce(p_workstream in (
    'core-assistant','creative-intelligence','autonomous-agent','flow','shield',
    'graphicx','learning-videos','games','student-mode'
  ),false) then
    raise exception 'Draft claim workstream is not permitted' using errcode = '22023';
  end if;
  -- Student Mode is an explicit no-op for the draft-code worker, not an
  -- exceptional condition. This prevents callers from turning exclusion
  -- checks into noisy failures while ensuring no Student Mode task is claimed.
  if p_workstream = 'student-mode' then
    return null;
  end if;
  if p_lease_expires_at <= p_now then
    raise exception 'Draft claim lease must expire after the claim time' using errcode = '22023';
  end if;
  if p_lease_expires_at > p_now + interval '15 minutes' then
    raise exception 'Draft claim lease exceeds the 15-minute maximum' using errcode = '22023';
  end if;

  select t.id into v_id
  from public.aahana_agent_tasks t
  where t.owner_user_id = p_owner_user_id
    and t.workstream = p_workstream
    and t.orchestration_record is not null
    -- This worker may only claim draft changes; owner approval remains required before completion.
    and t.orchestration_record #>> '{task,actionScope}' = 'draft-change'
    and t.orchestration_record #>> '{task,idempotencyKey}' like 'daily:%'
    and t.scheduled_at <= p_now
    and t.attempt_count < t.max_attempts
    and (
      (t.status = 'queued')
      or (t.status = 'blocked' and t.approval_required and t.approved_at is null
          and t.orchestration_record #>> '{task,state}' = 'queued')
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


revoke all on function public.aahana_claim_draft_change_agent_task_v1(uuid,text,text,timestamptz,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.aahana_claim_draft_change_agent_task_v1(uuid,text,text,timestamptz,timestamptz,jsonb) to service_role;
