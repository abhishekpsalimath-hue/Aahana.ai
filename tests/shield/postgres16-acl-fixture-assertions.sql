DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM audit_results
    WHERE table_name = 'shield_assessments'
      AND role_name = 'anon'
      AND table_exists IS TRUE
      AND role_exists IS TRUE
      AND row_level_security_enabled IS TRUE
      AND table_acl_can_select IS TRUE
      AND direct_table_acl LIKE '%anon->SELECT=true%'
  ) THEN
    RAISE EXCEPTION 'direct table ACL grant-option fixture was not reported correctly';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM audit_results
    WHERE table_name = 'shield_assessments'
      AND role_name = 'anon'
      AND schema_default_privileges LIKE '%fixture_owner->anon=SELECT (grantable=true)%'
  ) THEN
    RAISE EXCEPTION 'schema default ACL grant-option fixture was not reported correctly';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM audit_results
    WHERE table_name = 'shield_assessments'
      AND role_name = 'authenticated'
      AND table_acl_can_insert IS TRUE
      AND table_acl_can_select IS FALSE
  ) THEN
    RAISE EXCEPTION 'role-specific table ACL fixture was not reported correctly';
  END IF;
END
$$;
