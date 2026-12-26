/**
 * SAARTH company-workforce provider catalogue and dry-run planner.
 * Metadata only: no credentials, provider calls, billing, or task execution.
 */
const PROVIDERS = Object.freeze([
  Object.freeze({ id:"chatgpt", label:"ChatGPT", role:"orchestrator", taskClasses:Object.freeze(["decompose","research","acceptance-audit","coordination"]), mode:"orchestration_only", enabled:true, credentialReady:true, budgetUsd:0, maxConcurrency:1 }),
  Object.freeze({ id:"meta-muse", label:"Meta Muse Code", role:"primary-implementation", taskClasses:Object.freeze(["repository-read-audit","isolated-code-draft","test-analysis"]), mode:"read_or_draft_only", enabled:false, credentialReady:false, budgetUsd:0, maxConcurrency:0 }),
  Object.freeze({ id:"claude-code", label:"Claude Code", role:"optional-implementation-review", taskClasses:Object.freeze(["architecture-review","isolated-code-draft","code-review"]), mode:"read_or_draft_only", enabled:false, credentialReady:false, budgetUsd:0, maxConcurrency:0 }),
  Object.freeze({ id:"grok", label:"Grok", role:"independent-review", taskClasses:Object.freeze(["security-review","regression-review","research-review"]), mode:"read_only", enabled:false, credentialReady:false, budgetUsd:0, maxConcurrency:0 }),
  Object.freeze({ id:"dots", label:"Dots", role:"monitoring", taskClasses:Object.freeze(["status-monitoring","reminder"]), mode:"monitoring_only", enabled:false, credentialReady:false, budgetUsd:0, maxConcurrency:0 }),
]);
const BY_ID = new Map(PROVIDERS.map(provider=>[provider.id,provider]));
const REPOSITORY_ALLOWLIST = Object.freeze(["abhishekpsalimath-hue/Aahana.ai","abhishekpsalimath-hue/bandi-platform"]);
export function listWorkforceProviders(){ return PROVIDERS; }
export function getWorkforceProvider(id){ return typeof id==="string" ? BY_ID.get(id) ?? null : null; }
export function getWorkforceRepositoryAllowlist(){ return REPOSITORY_ALLOWLIST; }

/**
 * Explains a proposed provider assignment without starting work.
 * Every result is non-executable; a future runtime must separately enforce
 * owner approval, credentials, budgets, leases, sandbox and independent review.
 */
export function planWorkforceProviderTask({taskClass,repository,preferredProviderId=null}={}) {
  if(typeof taskClass!=="string" || !taskClass.trim()) return {status:"rejected",reason:"task_class_required",executable:false};
  if(typeof repository!=="string" || !REPOSITORY_ALLOWLIST.includes(repository)) return {status:"rejected",reason:"repository_not_allowlisted",executable:false};
  const candidates=PROVIDERS.filter(p=>p.taskClasses.includes(taskClass));
  if(preferredProviderId && !candidates.some(p=>p.id===preferredProviderId)) {
    return {status:"rejected",reason:"preferred_provider_not_eligible_for_task_class",executable:false};
  }
  const provider=preferredProviderId ? candidates.find(p=>p.id===preferredProviderId) : candidates[0];
  if(!provider) return {status:"unassigned",reason:"no_provider_for_task_class",executable:false};
  const blockers=[];
  if(!provider.enabled) blockers.push("provider_disabled");
  if(!provider.credentialReady) blockers.push("credential_not_configured");
  if(provider.budgetUsd<=0 && provider.mode!=="orchestration_only") blockers.push("zero_budget_ceiling");
  if(provider.maxConcurrency<=0) blockers.push("concurrency_disabled");
  return Object.freeze({
    status:blockers.length ? "blocked" : "planned",
    providerId:provider.id,
    taskClass,
    repository,
    mode:provider.mode,
    blockers:Object.freeze(blockers),
    executable:false,
    requiresOwnerApproval:true,
    note:"Dry-run only. No provider session, credential access, network request, billing, branch, or task execution occurred.",
  });
}
