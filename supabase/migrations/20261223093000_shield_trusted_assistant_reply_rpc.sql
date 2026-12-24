-- Proposal only: move assistant-message persistence behind a service-role-only
-- server boundary. Do not apply until migration lineage is reconciled and reviewed.
create or replace function public.save_ai_reply_from_server(
  p_conversation_id uuid,
  p_user_id uuid,
  p_content text
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_message_id uuid;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'trusted server role required' using errcode = '42501';
  end if;

  if p_user_id is null
     or p_conversation_id is null
     or p_content is null
     or length(btrim(p_content)) = 0
     or length(p_content) > 64000 then
    raise exception 'invalid assistant response' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.conversations c
    where c.id = p_conversation_id
      and c.user_id = p_user_id
  ) then
    raise exception 'conversation not found' using errcode = '42501';
  end if;

  insert into public.messages(user_id, conversation_id, role, content)
  values (p_user_id, p_conversation_id, 'assistant', p_content)
  returning id into v_message_id;

  return v_message_id;
end;
$function$;

revoke all on function public.save_ai_reply_from_server(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.save_ai_reply_from_server(uuid, uuid, text) to service_role;

-- Retain the old signature for migration compatibility, but remove its direct
-- authenticated execution path. The old auth.uid()-based function is not used
-- by the server route after this migration.
revoke all on function public.save_ai_reply(uuid, text) from public, anon, authenticated, service_role;
