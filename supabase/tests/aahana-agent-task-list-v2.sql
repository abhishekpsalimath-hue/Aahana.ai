begin;

insert into public.aahana_agent_tasks(
  owner_user_id,title,task,status,source,priority,approval_required,attempt_count,max_attempts,
  scheduled_at,idempotency_key,workstream,orchestration_task_id,orchestration_record,revision,created_at,updated_at
) values
(
  '11111111-1111-4111-8111-111111111111','Owner one task A','Owner one task A','queued','owner_request',50,false,0,3,
  now(),'list-owner-one-a','core-assistant','list-task-a',
  jsonb_build_object('revision',1,'task',jsonb_build_object('taskId','list-task-a','ownerId','11111111-1111-4111-8111-111111111111','title','Owner one task A')),
  1,now()-interval '2 minutes',now()-interval '2 minutes'
),
(
  '11111111-1111-4111-8111-111111111111','Owner one task B','Owner one task B','queued','owner_request',50,false,0,3,
  now(),'list-owner-one-b','flow','list-task-b',
  jsonb_build_object('revision',1,'task',jsonb_build_object('taskId','list-task-b','ownerId','11111111-1111-4111-8111-111111111111','title','Owner one task B')),
  1,now()-interval '1 minute',now()-interval '1 minute'
),
(
  '22222222-2222-4222-8222-222222222222','Owner two task','Owner two task','queued','owner_request',50,false,0,3,
  now(),'list-owner-two','shield','list-task-c',
  jsonb_build_object('revision',1,'task',jsonb_build_object('taskId','list-task-c','ownerId','22222222-2222-4222-8222-222222222222','title','Owner two task')),
  1,now(),now()
);

do $$
declare
  v_owner_one uuid := '11111111-1111-4111-8111-111111111111';
  v_owner_two uuid := '22222222-2222-4222-8222-222222222222';
  v_records jsonb;
begin
  v_records := public.aahana_list_owned_agent_tasks_v2(v_owner_one, 1);
  if jsonb_array_length(v_records) <> 1 then
    raise exception 'Expected one record for bounded owner-one list';
  end if;
  if v_records #>> '{0,task,ownerId}' <> v_owner_one::text
     or v_records #>> '{0,task,taskId}' <> 'list-task-b' then
    raise exception 'Owner-one list returned the wrong or out-of-order task';
  end if;

  v_records := public.aahana_list_owned_agent_tasks_v2(v_owner_two, 50);
  if jsonb_array_length(v_records) <> 1
     or v_records #>> '{0,task,ownerId}' <> v_owner_two::text then
    raise exception 'Owner-two list crossed owner boundaries';
  end if;

  if has_function_privilege('anon','public.aahana_list_owned_agent_tasks_v2(uuid,integer)','EXECUTE')
     or has_function_privilege('authenticated','public.aahana_list_owned_agent_tasks_v2(uuid,integer)','EXECUTE')
     or not has_function_privilege('service_role','public.aahana_list_owned_agent_tasks_v2(uuid,integer)','EXECUTE') then
    raise exception 'Owner task list RPC grants are not service-role-only';
  end if;

  begin
    perform public.aahana_list_owned_agent_tasks_v2(v_owner_one, 0);
    raise exception 'Invalid task list limit was accepted';
  exception when invalid_parameter_value then
    null;
  end;
end;
$$;

rollback;
