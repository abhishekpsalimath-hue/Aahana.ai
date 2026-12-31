-- Read-only Shield table ACL, RLS, and default-privilege audit.
-- Run in the Supabase SQL editor with a read-only operator session.
-- Reports table ACL privileges separately from explicit direct ACL entries,
-- plus RLS policies and schema-level defaults. Table ACL privileges alone do not
-- establish effective row access; RLS policy evaluation is reported separately.
-- Missing target tables and roles are returned explicitly rather than omitted.
-- It does not alter roles, grants, policies, tables, or data.

with target_tables(table_name) as (
  values
    ('shield_assessments'),
    ('shield_evidence_reviews'),
    ('shield_reviewer_authorizations'),
    ('shield_verification_events')
),
target_roles(role_name) as (
  values ('anon'), ('authenticated'), ('service_role')
)
select
  n.nspname as schema_name,
  t.table_name,
  tr.role_name,
  c.oid is not null as table_exists,
  r.oid is not null as role_exists,
  c.relrowsecurity as row_level_security_enabled,
  coalesce(has_schema_privilege(r.rolname, n.oid, 'USAGE'), false) as schema_usage,
  coalesce(has_table_privilege(r.rolname, c.oid, 'SELECT'), false) as table_acl_can_select,
  coalesce(has_table_privilege(r.rolname, c.oid, 'INSERT'), false) as table_acl_can_insert,
  coalesce(has_table_privilege(r.rolname, c.oid, 'UPDATE'), false) as table_acl_can_update,
  coalesce(has_table_privilege(r.rolname, c.oid, 'DELETE'), false) as table_acl_can_delete,
  coalesce(has_table_privilege(r.rolname, c.oid, 'TRUNCATE'), false) as table_acl_can_truncate,
  coalesce(has_table_privilege(r.rolname, c.oid, 'REFERENCES'), false) as table_acl_can_references,
  coalesce(has_table_privilege(r.rolname, c.oid, 'TRIGGER'), false) as table_acl_can_trigger,
  case when current_setting('server_version_num')::integer >= 170000
    then coalesce(has_table_privilege(r.rolname, c.oid, 'MAINTAIN'), false)
    else false
  end as table_acl_can_maintain,
  coalesce((
    select string_agg(
      format('%s:%s->%s=%s', grantor_role.rolname,
        coalesce(grantee_role.rolname, 'PUBLIC'), x.privilege_type, x.is_grantable),
      '; ' order by grantor_role.rolname, grantee_role.rolname nulls first, x.privilege_type
    )
    from aclexplode(c.relacl) x
    left join pg_roles grantor_role on grantor_role.oid = x.grantor
    left join pg_roles grantee_role on grantee_role.oid = x.grantee
    where x.grantee = r.oid or x.grantee = 0
  ), 'no explicit direct ACL entry') as direct_table_acl,
  coalesce((
    select string_agg(
      format(
        '%s:%s:%s->%s=%s (grantable=%s)',
        case when d.defaclnamespace = 0 then 'GLOBAL' else default_schema.nspname end,
        case d.defaclobjtype
          when 'r' then 'table'
          when 'S' then 'sequence'
          when 'f' then 'function'
          when 'T' then 'type'
          when 'n' then 'schema'
          else d.defaclobjtype::text
        end,
        owner_role.rolname,
        coalesce(grantee_role.rolname, 'PUBLIC'),
        x.privilege_type,
        x.is_grantable
      ),
      '; ' order by default_schema.nspname nulls first, owner_role.rolname,
        grantee_role.rolname nulls first, d.defaclobjtype, x.privilege_type
    )
    from pg_default_acl d
    left join pg_namespace default_schema on default_schema.oid = d.defaclnamespace
    join pg_roles owner_role on owner_role.oid = d.defaclrole
    cross join lateral aclexplode(d.defaclacl) x
    left join pg_roles grantee_role on grantee_role.oid = x.grantee
    where d.defaclnamespace = 0 or default_schema.oid = n.oid
  ), 'no schema or global default ACL entries') as schema_default_privileges,
  coalesce((
    select string_agg(
      format('%s [%s]', p.cmd, array_to_string(p.roles, ',')),
      '; ' order by p.policyname
    )
    from pg_policies p
    where p.schemaname = n.nspname
      and p.tablename = t.table_name
  ), 'no policies') as rls_policies
from target_tables t
cross join target_roles tr
cross join pg_namespace n
left join pg_class c on c.relnamespace = n.oid
  and c.relname = t.table_name
  and c.relkind in ('r', 'p')
left join pg_roles r on r.rolname = tr.role_name
where n.nspname = 'public'
order by t.table_name, tr.role_name;
