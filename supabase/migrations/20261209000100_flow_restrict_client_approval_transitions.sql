-- Fail closed until Flow has a separately authenticated reviewer authority.
-- Workflow owners may request review, but cannot manufacture approval decisions
-- by calling this SECURITY DEFINER RPC directly.
create or replace function public.flow_record_approval(
  p_workflow_id uuid,
  p_decision text,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_workflow public.flow_workflows;
  v_event public.flow_approval_events;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_decision is distinct from 'submitted' then
    raise exception 'Only review requests are accepted until an independently authenticated Flow reviewer is configured'
      using errcode = '42501';
  end if;

  if p_note is null or char_length(p_note) > 2000 then
    raise exception 'Invalid review note' using errcode = '22023';
  end if;

  select * into v_workflow
  from public.flow_workflows
  where id = p_workflow_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'Workflow not found' using errcode = 'P0002';
  end if;

  if v_workflow.status not in ('draft', 'rejected') then
    raise exception 'Workflow cannot be submitted from current state' using errcode = '22023';
  end if;

  update public.flow_workflows
  set status = 'pending_approval', updated_at = now()
  where id = v_workflow.id and user_id = v_user_id;

  insert into public.flow_approval_events (
    workflow_id, user_id, decision, note, definition_revision
  )
  values (
    v_workflow.id, v_user_id, 'submitted', p_note, v_workflow.revision
  )
  returning * into v_event;

  return jsonb_build_object(
    'approval', to_jsonb(v_event),
    'workflowStatus', 'pending_approval'
  );
end;
$function$;

revoke all on function public.flow_record_approval(uuid, text, text) from public, anon;
grant execute on function public.flow_record_approval(uuid, text, text) to authenticated;
