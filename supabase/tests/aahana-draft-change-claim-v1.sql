-- Verify draft-change claim scope, owner approval separation and Student Mode exclusion.
do $$
declare
  owner_a uuid := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  draft_record jsonb;
  read_record jsonb;
  claimed jsonb;
  now_at timestamptz := now();
begin
  draft_record := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-draft-claim-1','ownerId',owner_a::text,
    'idempotencyKey','ci-draft-claim-idem','title','Build approved-scope draft',
    'state','queued','workstream','core-assistant','actionScope','draft-change',
    'priority',80,'maxAttempts',3,'attempt',0,
    'createdAt',(extract(epoch from now_at)*1000)::bigint,
    'updatedAt',(extract(epoch from now_at)*1000)::bigint,
    'lease',null,'checkpoints','[]'::jsonb,'ownerApproval',null
  ));
  read_record := jsonb_build_object('revision',1,'task',jsonb_build_object(
    'taskId','ci-readonly-not-draft-claim','ownerId',owner_a::text,
    'idempotencyKey','ci-readonly-not-draft-claim-idem','title','Read-only task',
    'state','queued','workstream','core-assistant','actionScope','read-only',
    'priority',99,'maxAttempts',3,'attempt',0,
    'createdAt',(extract(epoch from now_at)*1000)::bigint,
    'updatedAt',(extract(epoch from now_at)*1000)::bigint,
    'lease',null,'checkpoints','[]'::jsonb,'ownerApproval',null
  ));
  perform public.aahana_enqueue_agent_task_v2(owner_a,'ci-draft-claim-idem',draft_record,'{}'::jsonb);
  perform public.aahana_enqueue_agent_task_v2(owner_a,'ci-readonly-not-draft-claim-idem',read_record,'{}'::jsonb);

  claimed := public.aahana_claim_draft_change_agent_task_v1(
    owner_a,'ci-coding-worker','core-assistant',now_at,now_at + interval '1 minute','{}'::jsonb
  );
  if claimed #>> '{task,taskId}' <> 'ci-draft-claim-1' then
    raise exception 'draft worker did not claim the queued draft-change task';
  end if;
  if claimed #>> '{task,actionScope}' <> 'draft-change' then
    raise exception 'draft worker claimed a task outside draft-change scope';
  end if;
  if claimed #> '{task,ownerApproval}' is distinct from 'null'::jsonb then
    raise exception 'claim incorrectly created owner approval';
  end if;

  -- Student Mode is rejected at the claim boundary (22023), not treated as an empty queue.
  begin
    perform public.aahana_claim_draft_change_agent_task_v1(
      owner_a,'ci-coding-worker','student-mode',now_at,now_at + interval '1 minute','{}'::jsonb
    );
    raise exception 'draft worker must reject Student Mode claim scope';
  exception
    when sqlstate '22023' then null;
  end;
end $$;
