import test from "node:test";
import assert from "node:assert/strict";
import { AAHANA_AGENT_SEAT_COUNT, COMPANY_WORKFORCE_DEPARTMENTS, COMPANY_WORKFORCE_REGISTRY_ID,
  COMPANY_WORKFORCE_ROLE_TEMPLATES, evaluateWorkforceDelegation, getCompanyWorkforceRegistrySummary,
  getCompanyWorkforceRoleTemplate, validateWorkforceRoleGrant } from "./registry.mjs";

test("company workforce is separate from exactly five Aahana agent seats",()=>{
 const s=getCompanyWorkforceRegistrySummary();
 assert.equal(COMPANY_WORKFORCE_REGISTRY_ID,"aahana-company-workforce");
 assert.equal(s.separateFromAgentRegistry,true); assert.equal(s.aahanaAgentSeatCount,5);
 assert.equal(AAHANA_AGENT_SEAT_COUNT,5); assert.equal(s.provisionedWorkerCount,0);
 assert.equal(s.productionExecutionEnabled,false);
});
test("all 13 departments have the complete reporting ladder",()=>{
 assert.equal(COMPANY_WORKFORCE_DEPARTMENTS.length,13);
 for(const [id] of COMPANY_WORKFORCE_DEPARTMENTS) for(const suffix of
  ["head","director","manager","team_lead","specialist","analyst","coordinator","support","intern"])
  assert.ok(getCompanyWorkforceRoleTemplate(`${id}.${suffix}`));
 assert.equal(COMPANY_WORKFORCE_ROLE_TEMPLATES.length,127);
 const roleIds=new Set(COMPANY_WORKFORCE_ROLE_TEMPLATES.map(role=>role.roleId));
 for(const role of COMPANY_WORKFORCE_ROLE_TEMPLATES) if(role.reportsTo) assert.ok(roleIds.has(role.reportsTo), `Unknown reporting role: ${role.roleId} -> ${role.reportsTo}`);
 assert.equal(getCompanyWorkforceRoleTemplate("cfo").reportsTo,"ceo");
});
test("interns default to read/draft-only with zero budget and compute",()=>{
 const r=getCompanyWorkforceRoleTemplate("engineering.intern");
 assert.equal(r.executionMode,"read_draft_only"); assert.deepEqual(r.capabilities,["knowledge:read","tasks:draft"]);
 assert.deepEqual(r.dataScopes,["project:assigned:read-only"]); assert.equal(r.defaultBudgetUsd,0);
 assert.equal(r.defaultComputeUnits,0);
});
test("delegation rejects privilege escalation and cross-department assignment",()=>{
 assert.deepEqual(evaluateWorkforceDelegation({managerRoleId:"engineering.manager",childRoleId:"engineering.intern",
  requestedCapabilities:["workforce:delegate"],requestedDataScopes:["department:own"]}),
  {allowed:false,reason:"permission_or_data_scope_escalation"});
 assert.deepEqual(evaluateWorkforceDelegation({managerRoleId:"engineering.manager",childRoleId:"marketing_content.intern"}),
  {allowed:false,reason:"cross_department_delegation_requires_owner_approval"});
});
test("bounded delegation still requires owner authorisation and does not provision",()=>{
 const r=evaluateWorkforceDelegation({managerRoleId:"engineering.manager",childRoleId:"engineering.intern",
  requestedCapabilities:["knowledge:read","tasks:draft"],requestedDataScopes:["project:assigned:read-only"]});
 assert.equal(r.allowed,true); assert.equal(r.requiresOwnerAuthorisation,true); assert.equal(r.provisioned,false);
});
test("specialists cannot delegate and junior roles cannot receive elevated scopes",()=>{
 assert.deepEqual(evaluateWorkforceDelegation({managerRoleId:"engineering.specialist",childRoleId:"engineering.intern"}),
  {allowed:false,reason:"delegation_not_permitted"});
 assert.deepEqual(evaluateWorkforceDelegation({managerRoleId:"engineering.manager",childRoleId:"engineering.intern",
  requestedCapabilities:["tasks:draft"],requestedDataScopes:["department:own"]}),
  {allowed:false,reason:"permission_or_data_scope_escalation"});
});
test("role grants require owner authority and reject self-grants",()=>{
 assert.deepEqual(validateWorkforceRoleGrant({actorId:"agent-1",subjectId:"worker-1"}),
  {allowed:false,reason:"owner_authorisation_required"});
 assert.deepEqual(validateWorkforceRoleGrant({actorId:"owner-1",subjectId:"owner-1",actorIsOwner:true}),
  {allowed:false,reason:"self_grant_or_missing_identity_rejected"});
 assert.equal(validateWorkforceRoleGrant({actorId:"owner-1",subjectId:"worker-1",actorIsOwner:true}).allowed,true);
});
