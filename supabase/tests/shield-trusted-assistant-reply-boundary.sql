-- Run after the proposed assistant-reply trust-boundary migration on PostgreSQL 16.
begin;

do $test$
declare
  v_new_oid oid := to_regprocedure('public.save_ai_reply_from_server(uuid,uuid,text)');
  v_old_oid oid := to_regprocedure('public.save_ai_reply(uuid,text)');
  v_definer boolean;
  v_config text[];
begin
  if v_new_oid is null then
    raise exception 'trusted assistant reply RPC is missing';
  end if;
  if has_function_privilege('authenticated', v_new_oid, 'EXECUTE') then
    raise exception 'authenticated role must not execute trusted assistant reply RPC';
  end if;
  if not has_function_privilege('service_role', v_new_oid, 'EXECUTE') then
    raise exception 'service_role must execute trusted assistant reply RPC';
  end if;
  if v_old_oid is not null and has_function_privilege('authenticated', v_old_oid, 'EXECUTE') then
    raise exception 'authenticated role must not execute legacy assistant reply RPC';
  end if;

  select p.prosecdef, p.proconfig
    into v_definer, v_config
    from pg_proc p
    where p.oid = v_new_oid;
  if v_definer is distinct from true then
    raise exception 'trusted RPC must remain SECURITY DEFINER';
  end if;
  if not ('search_path=""' = any(coalesce(v_config, array[]::text[]))) then
    raise exception 'trusted RPC must pin an empty search_path';
  end if;
end;
$test$;

rollback;
