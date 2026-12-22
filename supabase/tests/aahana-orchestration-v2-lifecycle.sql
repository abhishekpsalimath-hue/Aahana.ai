-- Disposable PostgreSQL integration checks for Aahana orchestration v2.
-- Run only after the CI fixture and target migration have been applied.
do $$
declare
  owner_a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  owner_b uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  now_at timestamptz := '2099-12-04T08:00:00Z';
  rec jsonb;
  duplicate_result jsonb;
  claimed jsonb;
  recovered jsonb;
  v_task_id text;
  token text;
  event_count integer;
begin
  rec := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-readonly-1','ownerId',owner_a::text,'idempotencyKey','ci-idem-1',
    'title','CI read-only task','state','queued','workstream','core-assistant',
    'actionScope','read-only','priority',70,'maxAttempts',3,'attempt',0,
    'createdAt',extract(epoch from now_at)*1000,'updatedAt',extract(epoch from now_at)*1000
  ));
  perform public.aahana_enqueue_agent_task_v2(owner_a,'ci-idem-1',rec,'{}'::jsonb);
  duplicate_result := public.aahana_enqueue_agent_task_v2(owner_a,'ci-idem-1',rec,'{}'::jsonb);
  if coalesce((duplicate_result->>'inserted')::boolean,true) then
    raise exception 'idempotent enqueue inserted a duplicate';
  end if;
  if public.aahana_get_owned_agent_task_v2(owner_b,'ci-readonly-1') is not null then
    raise exception 'owner isolation failed';
  end if;
  if public.aahana_get_owned_agent_task_v2(owner_a,'ci-readonly-1') is null then
    raise exception 'owner could not read own task';
  end if;

  rec := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-draft-1','ownerId',owner_a::text,'idempotencyKey','ci-draft-idem',
    'title','CI draft change','state','queued','workstream','core-assistant',
    'actionScope','draft-change','priority',99,'maxAttempts',3,'attempt',0
  ));
  perform public.aahana_enqueue_agent_task_v2(owner_a,'ci-draft-idem',rec,'{}'::jsonb);

  rec := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-future-1','ownerId',owner_a::text,'idempotencyKey','ci-future-idem',
    'title','CI future task','state','queued','workstream','core-assistant',
    'actionScope','read-only','priority',100,'maxAttempts',3,'attempt',0
  ));
  perform public.aahana_enqueue_agent_task_v2(owner_a,'ci-future-idem',rec,'{}'::jsonb);
  update public.aahana_agent_tasks set scheduled_at=now_at + interval '1 hour'
    where owner_user_id=owner_a and orchestration_task_id='ci-future-1';

  claimed := public.aahana_claim_agent_task_v2(
    owner_a,'ci-worker','core-assistant',now_at,now_at + interval '30 seconds','{}'::jsonb
  );
  if claimed #>> '{task,taskId}' <> 'ci-readonly-1' then
    raise exception 'claim filter did not select due read-only task';
  end if;
  if public.aahana_claim_agent_task_v2(
    owner_b,'ci-worker','core-assistant',now_at,now_at + interval '30 seconds','{}'::jsonb
  ) is not null then
    raise exception 'worker claimed another owner task';
  end if;

  v_task_id := claimed #>> '{task,taskId}';
  token := claimed #>> '{task,lease,claimToken}';
  recovered := public.aahana_recover_expired_agent_tasks_v2(
    owner_a,now_at + interval '31 seconds',10,'{}'::jsonb
  );
  if jsonb_array_length(recovered) <> 1 or recovered #>> '{0,task,state}' <> 'queued' then
    raise exception 'expired lease was not safely recovered to queued';
  end if;
  if exists(select 1 from public.aahana_agent_tasks where orchestration_task_id=v_task_id and lease_token is not null) then
    raise exception 'lease token was not cleared during recovery';
  end if;
  if token is null then raise exception 'claim did not issue a lease token'; end if;

  -- Idempotency keys are unique per owner, not globally.
  rec := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-owner-b-task','ownerId',owner_b::text,'idempotencyKey','ci-idem-1',
    'title','Owner B task','state','queued','workstream','core-assistant',
    'actionScope','read-only','priority',50,'maxAttempts',3,'attempt',0
  ));
  duplicate_result := public.aahana_enqueue_agent_task_v2(owner_b,'ci-idem-1',rec,'{}'::jsonb);
  if coalesce((duplicate_result->>'inserted')::boolean,false) is not true then
    raise exception 'idempotency key incorrectly collided across owners';
  end if;
  if public.aahana_get_owned_agent_task_v2(owner_b,'ci-owner-b-task') is null then
    raise exception 'second owner could not enqueue an independently scoped idempotency key';
  end if;

  -- Use a fresh running task for CAS tests; the first task above was deliberately recovered.
  rec := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-cas-1','ownerId',owner_a::text,'idempotencyKey','ci-cas-idem',
    'title','CAS lease test','state','queued','workstream','core-assistant',
    'actionScope','read-only','priority',95,'maxAttempts',3,'attempt',0
  ));
  perform public.aahana_enqueue_agent_task_v2(owner_a,'ci-cas-idem',rec,'{}'::jsonb);
  claimed := public.aahana_claim_agent_task_v2(
    owner_a,'ci-worker-cas','core-assistant',now_at,now_at + interval '30 seconds','{}'::jsonb
  );
  if claimed #>> '{task,taskId}' <> 'ci-cas-1' then
    raise exception 'could not claim isolated CAS test task';
  end if;
  v_task_id := claimed #>> '{task,taskId}';
  token := claimed #>> '{task,lease,claimToken}';

  -- A stale token cannot mutate a running task; the current token can.
  rec := jsonb_set(
    jsonb_set(
      jsonb_set(claimed,'{revision}','3'::jsonb),
      '{task,state}','"checkpointed"'::jsonb
    ),
    '{task,lease}','null'::jsonb
  );
  duplicate_result := public.aahana_compare_and_swap_agent_task_v2(
    owner_a,v_task_id,2,rec,
    jsonb_build_object('claimToken','cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      'occurredAt',(extract(epoch from now_at + interval '1 second')*1000)::bigint)
  );
  if coalesce((duplicate_result->>'updated')::boolean,true) then
    raise exception 'stale claim token changed a running task';
  end if;
  -- A malformed UUID must fail closed as updated=false, not leak a cast exception.
  duplicate_result := public.aahana_compare_and_swap_agent_task_v2(
    owner_a,v_task_id,2,rec,
    jsonb_build_object('claimToken','not-a-uuid',
      'occurredAt',(extract(epoch from now_at + interval '1 second')*1000)::bigint)
  );
  if coalesce((duplicate_result->>'updated')::boolean,true) then
    raise exception 'malformed claim token changed a running task';
  end if;
  if duplicate_result #>> '{record,revision}' <> '2'
     or (select status from public.aahana_agent_tasks where orchestration_task_id=v_task_id) <> 'running' then
    raise exception 'malformed token changed the running task revision or status';
  end if;
  select count(*) into event_count from public.aahana_agent_task_events e
    join public.aahana_agent_tasks t on t.id=e.task_id
    where t.orchestration_task_id=v_task_id;
  if event_count <> 2 then
    raise exception 'malformed token appended an audit event';
  end if;
  duplicate_result := public.aahana_compare_and_swap_agent_task_v2(
    owner_a,v_task_id,2,rec,
    jsonb_build_object('claimToken',token,
      'occurredAt',(extract(epoch from now_at + interval '1 second')*1000)::bigint)
  );
  if coalesce((duplicate_result->>'updated')::boolean,false) is not true then
    raise exception 'valid unexpired claim token could not checkpoint task';
  end if;

  -- Revision CAS rejects a stale revision and returns the current record.
  duplicate_result := public.aahana_compare_and_swap_agent_task_v2(
    owner_a,v_task_id,2,rec,'{}'::jsonb
  );
  if coalesce((duplicate_result->>'updated')::boolean,true)
     or duplicate_result #>> '{record,revision}' <> '3' then
    raise exception 'revision conflict did not return the current record';
  end if;

  -- A read-only task cannot bypass claim/lease fencing with queued -> completed.
  rec := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-readonly-direct-complete','ownerId',owner_a::text,'idempotencyKey','ci-readonly-direct-complete-idem',
    'title','Reject unclaimed completion','state','queued','workstream','shield',
    'actionScope','read-only','priority',100,'maxAttempts',3,'attempt',0,
    'checkpoints',jsonb_build_array(),
    'createdAt',extract(epoch from now_at)*1000,'updatedAt',extract(epoch from now_at)*1000
  ));
  perform public.aahana_enqueue_agent_task_v2(owner_a,'ci-readonly-direct-complete-idem',rec,'{}'::jsonb);
  rec := jsonb_set(jsonb_set(jsonb_set(rec,'{revision}','2'::jsonb),'{task,state}','"completed"'::jsonb),
    '{task,result}',jsonb_build_object('verified',true,'summary','Must not bypass claim'));
  rec := jsonb_set(rec,'{task,checkpoints}',jsonb_build_array(jsonb_build_object(
    'checkpointId','unclaimed-checkpoint','summary','No lease','evidenceRef','test://unclaimed'
  )));
  duplicate_result := public.aahana_compare_and_swap_agent_task_v2(
    owner_a,'ci-readonly-direct-complete',1,rec,
    jsonb_build_object('event','task.complete','actorType','worker',
      'occurredAt',(extract(epoch from now_at + interval '1 second')*1000)::bigint)
  );
  if coalesce((duplicate_result->>'updated')::boolean,true) then
    raise exception 'queued read-only task bypassed claim/lease fence';
  end if;
  if (select status from public.aahana_agent_tasks where orchestration_task_id='ci-readonly-direct-complete') <> 'queued' then
    raise exception 'rejected unclaimed completion changed queue status';
  end if;
  select count(*) into event_count from public.aahana_agent_task_events e
    join public.aahana_agent_tasks t on t.id=e.task_id
    where t.orchestration_task_id='ci-readonly-direct-complete';
  if event_count <> 1 then raise exception 'rejected CAS appended an audit event'; end if;

  -- The same task completes only after an atomic claim and a live token.
  claimed := public.aahana_claim_agent_task_v2(
    owner_a,'ci-worker-complete','shield',now_at,now_at + interval '30 seconds','{}'::jsonb
  );
  if claimed #>> '{task,taskId}' <> 'ci-readonly-direct-complete' then
    raise exception 'could not claim read-only completion regression task';
  end if;
  token := claimed #>> '{task,lease,claimToken}';
  rec := jsonb_set(jsonb_set(jsonb_set(claimed,'{revision}','3'::jsonb),
    '{task,state}','"completed"'::jsonb),'{task,lease}','null'::jsonb);
  rec := jsonb_set(rec,'{task,checkpoints}',jsonb_build_array(jsonb_build_object(
    'checkpointId','claimed-checkpoint','summary','Claimed completion','evidenceRef','test://claimed'
  )));
  rec := jsonb_set(rec,'{task,result}',jsonb_build_object('verified',true,'summary','Claimed completion'));
  duplicate_result := public.aahana_compare_and_swap_agent_task_v2(
    owner_a,'ci-readonly-direct-complete',2,rec,
    jsonb_build_object('event','task.complete','actorType','worker','claimToken',token,
      'occurredAt',(extract(epoch from now_at + interval '1 second')*1000)::bigint)
  );
  if coalesce((duplicate_result->>'updated')::boolean,false) is not true then
    raise exception 'valid claimed read-only completion was rejected';
  end if;
  if (select status from public.aahana_agent_tasks where orchestration_task_id='ci-readonly-direct-complete') <> 'succeeded'
     or exists(select 1 from public.aahana_agent_tasks where orchestration_task_id='ci-readonly-direct-complete' and lease_token is not null)
     or public.aahana_get_owned_agent_task_v2(owner_a,'ci-readonly-direct-complete') #>> '{task,result,verified}' <> 'true' then
    raise exception 'valid completion did not atomically persist result and release lease';
  end if;
  select count(*) into event_count from public.aahana_agent_task_events e
    join public.aahana_agent_tasks t on t.id=e.task_id
    where t.orchestration_task_id='ci-readonly-direct-complete';
  if event_count <> 3 then raise exception 'successful claim/completion audit append count is incorrect'; end if;

  -- An expired token is rejected even if the caller still has the old claim.
  rec := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-readonly-expired-complete','ownerId',owner_a::text,'idempotencyKey','ci-readonly-expired-complete-idem',
    'title','Reject expired completion','state','queued','workstream','flow',
    'actionScope','read-only','priority',100,'maxAttempts',3,'attempt',0,
    'checkpoints',jsonb_build_array(),
    'createdAt',extract(epoch from now_at)*1000,'updatedAt',extract(epoch from now_at)*1000
  ));
  perform public.aahana_enqueue_agent_task_v2(owner_a,'ci-readonly-expired-complete-idem',rec,'{}'::jsonb);
  claimed := public.aahana_claim_agent_task_v2(
    owner_a,'ci-worker-expired','flow',now_at,now_at + interval '30 seconds','{}'::jsonb
  );
  if claimed #>> '{task,taskId}' <> 'ci-readonly-expired-complete' then
    raise exception 'could not claim expired-token regression task';
  end if;
  token := claimed #>> '{task,lease,claimToken}';
  rec := jsonb_set(jsonb_set(jsonb_set(claimed,'{revision}','3'::jsonb),
    '{task,state}','"completed"'::jsonb),'{task,lease}','null'::jsonb);
  rec := jsonb_set(rec,'{task,checkpoints}',jsonb_build_array(jsonb_build_object(
    'checkpointId','expired-checkpoint','summary','Expired','evidenceRef','test://expired'
  )));
  rec := jsonb_set(rec,'{task,result}',jsonb_build_object('verified',true,'summary','Expired completion'));
  duplicate_result := public.aahana_compare_and_swap_agent_task_v2(
    owner_a,'ci-readonly-expired-complete',2,rec,
    jsonb_build_object('event','task.complete','actorType','worker','claimToken',token,
      'occurredAt',(extract(epoch from now_at + interval '31 seconds')*1000)::bigint)
  );
  if coalesce((duplicate_result->>'updated')::boolean,true) then
    raise exception 'expired worker lease completed a read-only task';
  end if;
  select count(*) into event_count from public.aahana_agent_task_events e
    join public.aahana_agent_tasks t on t.id=e.task_id
    where t.orchestration_task_id='ci-readonly-expired-complete';
  if event_count <> 2 then raise exception 'expired CAS appended an audit event'; end if;

  -- Draft-change work cannot complete until the owner approves that exact review.
  rec := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-draft-approval','ownerId',owner_a::text,'idempotencyKey','ci-draft-approval-idem',
    'title','Owner reviewed draft','state','queued','workstream','creative-intelligence',
    'actionScope','draft-change','priority',60,'maxAttempts',3,'attempt',0
  ));
  perform public.aahana_enqueue_agent_task_v2(owner_a,'ci-draft-approval-idem',rec,'{}'::jsonb);
  rec := jsonb_set(
    jsonb_set(rec,'{revision}','2'::jsonb),
    '{task,state}','"awaiting-owner-review"'::jsonb
  );
  duplicate_result := public.aahana_compare_and_swap_agent_task_v2(
    owner_a,'ci-draft-approval',1,rec,'{}'::jsonb
  );
  if coalesce((duplicate_result->>'updated')::boolean,false) is not true then
    raise exception 'draft-change task could not enter owner review';
  end if;
  rec := jsonb_set(
    jsonb_set(rec,'{revision}','3'::jsonb),
    '{task,state}','"completed"'::jsonb
  );
  duplicate_result := public.aahana_compare_and_swap_agent_task_v2(
    owner_a,'ci-draft-approval',2,rec,'{}'::jsonb
  );
  if coalesce((duplicate_result->>'updated')::boolean,true) then
    raise exception 'draft-change task completed without owner approval';
  end if;
  rec := jsonb_set(
    jsonb_set(rec,'{task,ownerApproval}',jsonb_build_object(
      'approved',true,'approverId',owner_a::text,
      'evidenceRef','test://ci-draft-review',
      'approvedAt',(extract(epoch from now_at)*1000)::bigint
    )),
    '{revision}','3'::jsonb
  );
  duplicate_result := public.aahana_compare_and_swap_agent_task_v2(
    owner_a,'ci-draft-approval',2,rec,'{}'::jsonb
  );
  if coalesce((duplicate_result->>'updated')::boolean,false) is not true then
    raise exception 'owner-approved draft-change task did not complete';
  end if;
end $$;
