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
  task_id text;
  token text;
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

  task_id := claimed #>> '{task,taskId}';
  token := claimed #>> '{task,lease,claimToken}';
  recovered := public.aahana_recover_expired_agent_tasks_v2(
    owner_a,now_at + interval '31 seconds',10,'{}'::jsonb
  );
  if jsonb_array_length(recovered) <> 1 or recovered #>> '{0,task,state}' <> 'queued' then
    raise exception 'expired lease was not safely recovered to queued';
  end if;
  if exists(select 1 from public.aahana_agent_tasks where orchestration_task_id=task_id and lease_token is not null) then
    raise exception 'lease token was not cleared during recovery';
  end if;
  if token is null then raise exception 'claim did not issue a lease token'; end if;
end $$;
