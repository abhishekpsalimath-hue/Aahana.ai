-- Fail closed: a workflow owner cannot approve their own Flow workflow.
-- Independent reviewer approval is intentionally unavailable until a separately
-- authenticated reviewer assignment and decision path is implemented.
-- Owners may still submit, reject, and revoke their own workflow requests.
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
  v_status text;
  v_event public.flow_approval_events;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_decision is null
     or p_decision not in ('submitted', 'approved', 'rejected', 'revoked')
     or p_note is null
     or char_length(p_note) > 2000 then
    raise exception 'Invalid approval decision' using errcode = '22023';
  end if;

  if p_decision = 'approved' then
    raise exception 'Independent reviewer approval is required'
      using errcode = '42501';
  end if;

  select * into v_workflow
  from public.flow_workflows
  where id = p_workflow_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'Workflow not found' using errcode = 'P0002';
  end if;

  if p_decision = 'submitted' and v_workflow.status not in ('draft', 'rejected') then
    raise exception 'Workflow cannot be submitted from current state' using errcode = '22023';
  elsif p_decision = 'rejected' and v_workflow.status not in ('draft', 'pending_approval') then
    raise exception 'Workflow cannot be rejected from current state' using errcode = '22023';
  elsif p_decision = 'revoked' and v_workflow.status <> 'approved' then
    raise exception 'Only approved workflow can be revoked' using errcode = '22023';
  end if;

  v_status := case
    when p_decision = 'submitted' then 'pending_approval'
    when p_decision in ('rejected', 'revoked') then 'rejected'
    else v_workflow.status
  end;

  update public.flow_workflows
  set status = v_status, updated_at = now()
  where id = v_workflow.id and user_id = v_user_id;

  insert into public.flow_approval_events (
    workflow_id, user_id, decision, note, definition_revision
  )
  values (
    v_workflow.id, v_user_id, p_decision, p_note, v_workflow.revision
  )
  returning * into v_event;

  return jsonb_build_object(
    'approval', to_jsonb(v_event),
    'workflowStatus', v_status
  );
end;
$function$;

revoke all on function public.flow_record_approval(uuid, text, text) from public, anon;
grant execute on function public.flow_record_approval(uuid, text, text) to authenticated;
