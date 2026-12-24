/**
 * Aahana company-scale workforce registry.
 * Role-template catalogue only: no workers are provisioned and no runtime is enabled.
 * Kept separate from the five-seat Aahana agent registry and Bii's two specialist roles.
 */
export const COMPANY_WORKFORCE_REGISTRY_ID = "aahana-company-workforce";
export const COMPANY_WORKFORCE_REGISTRY_VERSION = 1;
export const AAHANA_AGENT_SEAT_COUNT = 5;

const LEVEL = Object.freeze({ executive:0, department_head:1, director:2, manager:3, team_lead:4, specialist:5, analyst:5, coordinator:6, support:7, intern:8 });
const DEPARTMENTS = Object.freeze([
  ["engineering","Engineering","cto"],["product_design","Product & Design","cpo"],["research","Research","cto"],
  ["data_analytics","Data & Analytics","cdo"],["qa_reliability","QA & Reliability","cto"],["security","Security","ciso"],
  ["infrastructure_devops","Infrastructure & DevOps","cto"],["customer_success","Customer Support & Success","coo"],
  ["marketing_content","Marketing & Content","cmo"],["sales_partnerships","Sales & Partnerships","cro"],
  ["finance_procurement","Finance & Procurement","cfo"],["people_operations","People Operations","chro"],
  ["documentation_knowledge","Documentation & Knowledge","coo"],
]);
const CAPABILITIES = Object.freeze({
  executive:["workforce:read","workforce:delegate","tasks:prioritise","reports:read"],
  department_head:["workforce:read","workforce:delegate","tasks:assign","tasks:prioritise","reports:read"],
  director:["workforce:read","workforce:delegate","tasks:assign","reports:read"],
  manager:["workforce:read","workforce:delegate","tasks:assign","tasks:draft","reports:read","knowledge:read"],
  team_lead:["workforce:read","workforce:delegate","tasks:assign","tasks:draft","knowledge:read"],
  specialist:["tasks:draft","knowledge:read"], analyst:["tasks:draft","knowledge:read","analytics:read"],
  coordinator:["tasks:draft","workflow:coordinate"], support:["tasks:draft","support:triage"],
  intern:["knowledge:read","tasks:draft"],
});
const SCOPES = Object.freeze({
  executive:["company:internal"], department_head:["company:internal","department:own"],
  director:["department:own","project:assigned"], manager:["department:own","project:assigned"],
  team_lead:["department:own","project:assigned"], specialist:["project:assigned"],
  analyst:["project:assigned","analytics:approved"], coordinator:["project:assigned","workflow:assigned"],
  support:["support:assigned"], intern:["project:assigned:read-only"],
});
const KPIS = Object.freeze({
  executive:["company_outcomes","risk_and_governance","cross_department_delivery"],
  department_head:["department_outcomes","budget_discipline","risk_escalation"],
  director:["portfolio_delivery","quality","dependency_resolution"],
  manager:["team_throughput","quality","blocked_work_age"],
  team_lead:["sprint_delivery","review_quality","handoff_quality"],
  specialist:["accepted_deliverables","quality","cycle_time"],
  analyst:["analysis_accuracy","evidence_quality","cycle_time"],
  coordinator:["workflow_completion","handoff_accuracy","response_time"],
  support:["triage_accuracy","resolution_quality","response_time"],
  intern:["learning_milestones","draft_quality","policy_compliance"],
});
function template(roleId,title,level,departmentId,reportsTo,charter) {
  return Object.freeze({
    roleId,title,level,seniority:LEVEL[level],departmentId,reportsTo,charter,
    capabilities:Object.freeze([...CAPABILITIES[level]]),dataScopes:Object.freeze([...SCOPES[level]]),
    defaultBudgetUsd:0,defaultComputeUnits:0,kpis:KPIS[level],
    escalationRole:reportsTo,resourceOwnership:Object.freeze([departmentId?`department:${departmentId}`:"company:internal"]),
    delegationEnabled:LEVEL[level]<=LEVEL.team_lead,
    executionMode:["specialist","analyst","coordinator","support","intern"].includes(level)?"read_draft_only":"approval_gated",
  });
}
const executives=[
  ["ceo","Chief Executive Officer","executive",null,null,"Sets company direction, priorities and owner escalations."],
  ["coo","Chief Operating Officer","executive",null,"ceo","Owns operating cadence, delivery coordination and throughput."],
  ["cto","Chief Technology Officer","executive",null,"ceo","Owns engineering, architecture, reliability and technical delivery."],
  ["cfo","Chief Financial Officer","executive",null,"ceo","Owns financial planning, budget visibility and procurement review."],
  ["cmo","Chief Marketing Officer","executive",null,"ceo","Owns approved positioning, marketing and content operations."],
  ["ciso","Chief Information Security Officer","executive",null,"ceo","Owns security governance and security escalation."],
  ["cpo","Chief Product Officer","executive",null,"ceo","Owns product strategy, product quality and design priorities."],
  ["cdo","Chief Data Officer","executive",null,"ceo","Owns data governance and analytics quality."],
  ["chro","Chief People Officer","executive",null,"ceo","Owns people operations and workforce policy."],
  ["cro","Chief Revenue Officer","executive",null,"ceo","Owns sales, partnerships and revenue operations."],
];
const roleTemplates=executives.map(args=>template(...args));
const levels=[
  ["head","Department Head","department_head"],["director","Director","director"],["manager","Manager","manager"],
  ["team_lead","Team Lead","team_lead"],["specialist","Specialist","specialist"],["analyst","Analyst","analyst"],
  ["coordinator","Coordinator","coordinator"],["support","Support Associate","support"],["intern","Intern","intern"],
];
for (const [departmentId,departmentName,executiveOwner] of DEPARTMENTS) {
  for (const [suffix,title,level] of levels) {
    const reportsTo=suffix==="head"?executiveOwner:suffix==="director"?`${departmentId}.head`:
      suffix==="manager"?`${departmentId}.director`:suffix==="team_lead"?`${departmentId}.manager`:`${departmentId}.team_lead`;
    roleTemplates.push(template(`${departmentId}.${suffix}`,`${departmentName} ${title}`,level,departmentId,reportsTo,
      `Delivers the ${departmentName.toLowerCase()} charter within assigned scope, budget and approval boundaries.`));
  }
}
export const COMPANY_WORKFORCE_ROLE_TEMPLATES=Object.freeze(roleTemplates);
export const COMPANY_WORKFORCE_DEPARTMENTS=DEPARTMENTS;
export function getCompanyWorkforceRoleTemplate(roleId) {
  return COMPANY_WORKFORCE_ROLE_TEMPLATES.find(role=>role.roleId===roleId)||null;
}
export function getCompanyWorkforceRegistrySummary() {
  return Object.freeze({registryId:COMPANY_WORKFORCE_REGISTRY_ID,version:COMPANY_WORKFORCE_REGISTRY_VERSION,
    separateFromAgentRegistry:true,aahanaAgentSeatCount:AAHANA_AGENT_SEAT_COUNT,departmentCount:DEPARTMENTS.length,
    roleTemplateCount:COMPANY_WORKFORCE_ROLE_TEMPLATES.length,provisionedWorkerCount:0,productionExecutionEnabled:false});
}
function subset(requested=[],allowed=[]) { return requested.every(value=>allowed.includes(value)); }
function scopesWithinAuthority(requested=[],allowed=[]) {
  return requested.every(scope=>allowed.includes(scope) ||
    (scope==="project:assigned:read-only" && allowed.includes("project:assigned")));
}
/** Checks a proposed delegation only; it never provisions a worker or grants authority. */
export function evaluateWorkforceDelegation({
  managerRoleId,childRoleId,requestedCapabilities=[],requestedDataScopes=[],requestedBudgetUsd=0,requestedComputeUnits=0,
}={}) {
  const manager=getCompanyWorkforceRoleTemplate(managerRoleId), child=getCompanyWorkforceRoleTemplate(childRoleId);
  if(!manager||!child)return {allowed:false,reason:"unknown_role_template"};
  if(!manager.delegationEnabled)return {allowed:false,reason:"delegation_not_permitted"};
  if(child.seniority<=manager.seniority)return {allowed:false,reason:"cannot_delegate_upward_or_sideways"};
  if(manager.departmentId&&child.departmentId!==manager.departmentId)return {allowed:false,reason:"cross_department_delegation_requires_owner_approval"};
  if(!subset(requestedCapabilities,manager.capabilities)||!subset(requestedCapabilities,child.capabilities)||
      !scopesWithinAuthority(requestedDataScopes,manager.dataScopes)||!subset(requestedDataScopes,child.dataScopes))
    return {allowed:false,reason:"permission_or_data_scope_escalation"};
  if(!Number.isFinite(requestedBudgetUsd)||requestedBudgetUsd<0||requestedBudgetUsd>manager.defaultBudgetUsd)
    return {allowed:false,reason:"budget_exceeds_authority"};
  if(!Number.isFinite(requestedComputeUnits)||requestedComputeUnits<0||requestedComputeUnits>manager.defaultComputeUnits)
    return {allowed:false,reason:"compute_exceeds_authority"};
  if(child.level==="intern"&&(requestedCapabilities.some(x=>!["knowledge:read","tasks:draft"].includes(x))||
      requestedDataScopes.some(x=>x!=="project:assigned:read-only")))
    return {allowed:false,reason:"intern_read_draft_only_boundary"};
  return {allowed:true,reason:"within_template_bounds",requiresOwnerAuthorisation:true,provisioned:false};
}
export function validateWorkforceRoleGrant({actorId,subjectId,actorIsOwner=false}={}) {
  if(!actorIsOwner)return {allowed:false,reason:"owner_authorisation_required"};
  if(!actorId||!subjectId||actorId===subjectId)return {allowed:false,reason:"self_grant_or_missing_identity_rejected"};
  return {allowed:true,reason:"owner_authorised_grant_candidate",provisioned:false};
}
