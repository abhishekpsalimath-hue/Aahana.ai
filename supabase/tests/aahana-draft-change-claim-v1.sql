-- Verify draft-change claim scope, owner approval separation and Student Mode exclusion.
do $$
declare
  owner_a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  draft_record jsonb;
  read_record jsonb;
  claimed jsonb;
  now_at timestamptz := now();
begin
  draft_record := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','2026-12-10:agent-draft-claim','ownerId',owner_a::text,
    'idempotencyKey','daily:2026-12-10:agent-draft-claim','title','Build approved-scope draft',
    'state','queued','workstream','core-assistant','actionScope','draft-change',
    'priority',80,'maxAttempts',3,'attempt',0,
    'createdAt',(extract(epoch from now_at)*1000)::bigint,
    'updatedAt',(extract(epoch from now_at)*1000)::bigint,
    'lease',null,'checkpoints','[]'::jsonb,'ownerApproval',null
  ));
  read_record := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','2026-12-10:agent-readonly-not-draft-claim','ownerId',owner_a::text,
    'idempotencyKey','2026-12-10:agent-readonly-not-draft-claim-idem','title','Read-only task',
    'state','queued','workstream','core-assistant','actionScope','read-only',
    'priority',99,'maxAttempts',3,'attempt',0,
    'createdAt',(extract(epoch from now_at)*1000)::bigint,
    'updatedAt',(extract(epoch from now_at)*1000)::bigint,
    'lease',null,'checkpoints','[]'::jsonb,'ownerApproval',null
  ));
  perform public.aahana_enqueue_agent_task_v2(owner_a,'daily:2026-12-10:agent-draft-claim',draft_record,'{}'::jsonb);
  perform public.aahana_enqueue_agent_task_v2(owner_a,'2026-12-10:agent-readonly-not-draft-claim-idem',read_record,'{}'::jsonb);

  claimed := public.aahana_claim_draft_change_agent_task_v1(
    owner_a,'ci-coding-worker','core-assistant',now_at,now_at + interval '1 minute','{}'::jsonb
  );
  if claimed is null then
    raise exception 'draft worker returned null; persisted row=%', (
      select jsonb_build_object('status',t.status,'workstream',t.workstream,
        'actionScope',t.orchestration_record #>> '{task,actionScope}',
        'taskState',t.orchestration_record #>> '{task,state}',
        'scheduledAt',t.scheduled_at,'nowAt',now_at,
        'attemptCount',t.attempt_count,'maxAttempts',t.max_attempts)
      from public.aahana_agent_tasks t
      where t.owner_user_id=owner_a and t.orchestration_task_id='2026-12-10:agent-draft-claim'
    );
  end if;
  if claimed #>> '{task,taskId}' <> '2026-12-10:agent-draft-claim' then
    raise exception 'draft worker claimed an unexpected task: %', claimed #>> '{task,taskId}';
  end if;
  if claimed #>> '{task,actionScope}' <> 'draft-change' then
    raise exception 'draft worker claimed a task outside draft-change scope';
  end if;
  if claimed #> '{task,ownerApproval}' is distinct from 'null'::jsonb then
    raise exception 'claim incorrectly created owner approval';
  end if;
  if public.aahana_claim_draft_change_agent_task_v1(
    owner_a,'ci-coding-worker','student-mode',now_at,now_at + interval '1 minute','{}'::jsonb
  ) is not null then
    raise exception 'draft worker must never claim Student Mode';
  end if;
end $$;
