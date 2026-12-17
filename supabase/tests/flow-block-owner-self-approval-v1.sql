-- Regression guard for owner self-approval.
-- This migration intentionally blocks approval in the owner-scoped RPC until
-- the independent reviewer authorization path is fully integrated.
do $test$
declare
  v_definition text;
begin
  v_definition := pg_get_functiondef(
    'public.flow_record_approval(uuid,text,text)'::regprocedure
  );

  if position('Independent reviewer approval is required' in v_definition) = 0 then
    raise exception 'Owner-scoped Flow approval RPC is missing the independent-reviewer guard';
  end if;

  if has_function_privilege('anon', 'public.flow_record_approval(uuid,text,text)', 'EXECUTE') then
    raise exception 'Anonymous callers must not execute the Flow approval RPC';
  end if;

  if not has_function_privilege('authenticated', 'public.flow_record_approval(uuid,text,text)', 'EXECUTE') then
    raise exception 'Authenticated owners must retain access to submit/reject/revoke their own workflow';
  end if;
end
$test$;
