-- Keep the database persistence contract aligned with the application-side
-- 64,000-character assistant reply ceiling. The previous 16,000-character
-- database guard silently rejected otherwise valid long responses.
create or replace function public.save_ai_reply(
  p_conversation_id uuid,
  p_content text
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_message_id uuid;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  if p_content is null
     or length(btrim(p_content)) = 0
     or length(p_content) > 64000 then
    raise exception 'invalid assistant response' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.conversations c
    where c.id = p_conversation_id
      and c.user_id = v_user_id
  ) then
    raise exception 'conversation not found' using errcode = '42501';
  end if;

  insert into public.messages(user_id, conversation_id, role, content)
  values (v_user_id, p_conversation_id, 'assistant', p_content)
  returning id into v_message_id;

  return v_message_id;
end;
$function$;

revoke all on function public.save_ai_reply(uuid, text) from public, anon;
grant execute on function public.save_ai_reply(uuid, text) to authenticated, service_role;
