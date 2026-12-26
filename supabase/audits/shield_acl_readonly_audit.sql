-- Read-only Shield table ACL, RLS, and default-privilege audit.
-- Run in the Supabase SQL editor with a read-only operator session.
-- This query inspects effective table privileges, existing RLS policies,
-- and schema-level default privileges for future objects.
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
  c.relname as table_name,
  r.rolname as role_name,
  c.relrowsecurity as row_level_security_enabled,
  has_schema_privilege(r.rolname, n.oid, 'USAGE') as schema_usage,
  has_table_privilege(r.rolname, c.oid, 'SELECT') as can_select,
  has_table_privilege(r.rolname, c.oid, 'INSERT') as can_insert,
  has_table_privilege(r.rolname, c.oid, 'UPDATE') as can_update,
  has_table_privilege(r.rolname, c.oid, 'DELETE') as can_delete,
  has_table_privilege(r.rolname, c.oid, 'TRUNCATE') as can_truncate,
  has_table_privilege(r.rolname, c.oid, 'REFERENCES') as can_references,
  has_table_privilege(r.rolname, c.oid, 'TRIGGER') as can_trigger,
  case when current_setting('server_version_num')::integer >= 170000
    then has_table_privilege(r.rolname, c.oid, 'MAINTAIN')
    else false
  end as can_maintain,
  coalesce((
    select string_agg(
      format(
        '%s:%s->%s=%s',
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
        x.privilege_type
      ),
      '; ' order by owner_role.rolname, grantee_role.rolname nulls first,
        d.defaclobjtype, x.privilege_type
    )
    from pg_default_acl d
    join pg_namespace default_schema on default_schema.oid = d.defaclnamespace
    join pg_roles owner_role on owner_role.oid = d.defaclrole
    cross join lateral aclexplode(d.defaclacl) x
    left join pg_roles grantee_role on grantee_role.oid = x.grantee
    where default_schema.nspname = n.nspname
  ), 'no schema default ACL entries') as schema_default_privileges,
  coalesce((
    select string_agg(
      format('%s [%s]', p.cmd, array_to_string(p.roles, ',')),
      '; ' order by p.policyname
    )
    from pg_policies p
    where p.schemaname = n.nspname
      and p.tablename = c.relname
  ), 'no policies') as rls_policies
from target_tables t
join pg_namespace n on n.nspname = 'public'
join pg_class c on c.relnamespace = n.oid
  and c.relname = t.table_name
  and c.relkind in ('r', 'p')
cross join target_roles tr
join pg_roles r on r.rolname = tr.role_name
order by c.relname, r.rolname;
