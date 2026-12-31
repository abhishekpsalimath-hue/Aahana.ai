import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const auditSql = await readFile(
  new URL("../../../supabase/audits/shield_acl_readonly_audit.sql", import.meta.url),
  "utf8",
);

test("Shield ACL audit covers every protected table and relevant role", () => {
  for (const table of [
    "shield_assessments",
    "shield_evidence_reviews",
    "shield_reviewer_authorizations",
    "shield_verification_events",
  ]) {
    assert.ok(auditSql.includes(`('${table}')`), `missing ${table}`);
  }

  for (const role of ["anon", "authenticated", "service_role"]) {
    assert.ok(auditSql.includes(`('${role}')`), `missing ${role}`);
  }

  for (const privilege of [
    "SELECT",
    "INSERT",
    "UPDATE",
    "DELETE",
    "TRUNCATE",
    "REFERENCES",
    "TRIGGER",
    "MAINTAIN",
  ]) {
    assert.ok(
      auditSql.includes(`has_table_privilege(r.rolname, c.oid, '${privilege}')`),
      `missing table ACL ${privilege} privilege check`,
    );
  }
});

test("Shield ACL audit distinguishes table ACL privileges from direct ACL entries and RLS", () => {
  assert.match(auditSql, /table ACL privileges alone do not/i);
  assert.match(auditSql, /as\s+table_acl_can_select/i);
  assert.match(auditSql, /as\s+table_acl_can_insert/i);
  assert.match(auditSql, /as\s+table_acl_can_update/i);
  assert.match(auditSql, /as\s+table_acl_can_delete/i);
  assert.match(auditSql, /as\s+table_acl_can_maintain/i);
  assert.match(auditSql, /aclexplode\(c\.relacl\)/i);
  assert.match(auditSql, /x\.grantee\s*=\s*r\.oid\s+or\s+x\.grantee\s*=\s*0/i);
  assert.match(auditSql, /as\s+direct_table_acl/i);
  assert.match(auditSql, /x\.is_grantable/i);
  assert.match(auditSql, /no explicit direct ACL entry/i);
});

test("Shield ACL audit surfaces missing tables and roles instead of silently dropping them", () => {
  assert.match(auditSql, /c\.oid\s+is\s+not\s+null\s+as\s+table_exists/i);
  assert.match(auditSql, /r\.oid\s+is\s+not\s+null\s+as\s+role_exists/i);
  assert.match(auditSql, /left\s+join\s+pg_class\s+c/i);
  assert.match(auditSql, /left\s+join\s+pg_roles\s+r/i);
  assert.match(auditSql, /coalesce\(has_table_privilege\(r\.rolname,\s*c\.oid,\s*'SELECT'\),\s*false\)\s+as\s+table_acl_can_select/i);
});

test("Shield ACL audit includes RLS state and policy inventory", () => {
  assert.match(auditSql, /c\.relrowsecurity\s+as\s+row_level_security_enabled/i);
  assert.match(auditSql, /from\s+pg_policies\s+p/i);
  assert.match(auditSql, /array_to_string\(p\.roles/i);
});

test("Shield ACL audit checks PostgreSQL 17 MAINTAIN without breaking PostgreSQL 16", () => {
  assert.ok(auditSql.includes("current_setting('server_version_num')::integer >= 170000"));
  assert.ok(auditSql.includes("has_table_privilege(r.rolname, c.oid, 'MAINTAIN')"));
});

test("Shield ACL audit reports schema default privileges for future objects", () => {
  assert.match(auditSql, /from\s+pg_default_acl\s+d/i);
  assert.match(auditSql, /aclexplode\(d\.defaclacl\)/i);
  assert.match(auditSql, /default_schema\.oid\s*=\s*n\.oid/i);
  assert.match(auditSql, /owner_role\.rolname/i);
  assert.match(auditSql, /x\.is_grantable/i);
  assert.match(auditSql, /grantable=%s/i);
  assert.match(auditSql, /coalesce\(grantee_role\.rolname,\s*'PUBLIC'\)/i);
  for (const objectType of ["table", "sequence", "function"]) {
    assert.ok(auditSql.includes(`'${objectType}'`), `missing ${objectType} default ACL label`);
  }
});

test("Shield ACL audit is a read-only SELECT query", () => {
  const executableSql = auditSql.replace(/^\s*--.*$/gm, "").trim();
  assert.match(executableSql, /^with\s+target_tables\b/i);
  assert.doesNotMatch(
    executableSql,
    /^\s*(?:insert|update|delete|truncate|alter|grant|revoke|drop|create|call|do)\b/gim,
  );
});


test("Shield ACL audit includes global default privileges as well as public-schema defaults", () => {
  assert.ok(auditSql.includes("d.defaclnamespace = 0 or default_schema.oid = n.oid"));
  assert.ok(auditSql.includes("case when d.defaclnamespace = 0 then 'GLOBAL'"));
});
