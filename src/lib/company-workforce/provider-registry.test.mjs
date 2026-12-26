import test from "node:test";
import assert from "node:assert/strict";
import { getWorkforceProvider, getWorkforceRepositoryAllowlist, listWorkforceProviders, planWorkforceProviderTask } from "./provider-registry.mjs";

test("provider catalogue has the five approved provider roles and immutable records",()=>{
 const providers=listWorkforceProviders();
 assert.deepEqual(providers.map(p=>p.id),["chatgpt","meta-muse","claude-code","grok","dots"]);
 assert.equal(new Set(providers.map(p=>p.id)).size,5);
 assert.ok(providers.every(p=>Object.isFrozen(p)&&Object.isFrozen(p.taskClasses)));
});
test("external coding and review providers fail closed with zero budgets",()=>{
 for(const id of ["meta-muse","claude-code","grok","dots"]){
  const p=getWorkforceProvider(id);
  assert.equal(p.enabled,false); assert.equal(p.credentialReady,false);
  assert.equal(p.budgetUsd,0); assert.equal(p.maxConcurrency,0);
 }
});
test("ChatGPT is orchestration-only and cannot be selected for code execution",()=>{
 const p=getWorkforceProvider("chatgpt");
 assert.equal(p.mode,"orchestration_only");
 assert.equal(p.taskClasses.includes("isolated-code-draft"),false);
});
test("dry-run identifies Meta Muse as primary but blocks execution safely",()=>{
 const plan=planWorkforceProviderTask({taskClass:"repository-read-audit",repository:"abhishekpsalimath-hue/Aahana.ai"});
 assert.equal(plan.providerId,"meta-muse");
 assert.equal(plan.status,"blocked"); assert.equal(plan.executable,false);
 assert.deepEqual(plan.blockers,["provider_disabled","credential_not_configured","zero_budget_ceiling","concurrency_disabled"]);
});
test("dry-run supports an explicitly selected eligible reviewer without activating it",()=>{
 const plan=planWorkforceProviderTask({taskClass:"security-review",repository:"abhishekpsalimath-hue/Aahana.ai",preferredProviderId:"grok"});
 assert.equal(plan.providerId,"grok"); assert.equal(plan.executable,false);
 assert.ok(plan.blockers.includes("credential_not_configured"));
});
test("unknown task classes and non-allowlisted repositories are rejected",()=>{
 assert.equal(planWorkforceProviderTask({taskClass:"deploy-production",repository:"abhishekpsalimath-hue/Aahana.ai"}).reason,"no_provider_for_task_class");
 assert.equal(planWorkforceProviderTask({taskClass:"repository-read-audit",repository:"attacker/unknown"}).reason,"repository_not_allowlisted");
 assert.equal(planWorkforceProviderTask({taskClass:"",repository:"abhishekpsalimath-hue/Aahana.ai"}).reason,"task_class_required");
});
test("preferred provider cannot escape its declared task-class boundary",()=>{
 const plan=planWorkforceProviderTask({taskClass:"security-review",repository:"abhishekpsalimath-hue/Aahana.ai",preferredProviderId:"meta-muse"});
 assert.deepEqual(plan,{status:"rejected",reason:"preferred_provider_not_eligible_for_task_class",executable:false});
});
test("repository allowlist is immutable and contains only the two approved ventures",()=>{
 assert.deepEqual(getWorkforceRepositoryAllowlist(),["abhishekpsalimath-hue/Aahana.ai","abhishekpsalimath-hue/bandi-platform"]);
 assert.throws(()=>getWorkforceRepositoryAllowlist().push("other/repo"),TypeError);
});
