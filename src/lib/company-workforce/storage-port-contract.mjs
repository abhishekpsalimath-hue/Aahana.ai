const REQUIRED_METHODS=Object.freeze(["transaction","appendAuditEvent","insertTaskIfAbsent","claimTaskAtomically","updateTaskWithLease","getTask","listTasks"]);
const REQUIRED_GUARANTEES=Object.freeze(["atomic_transactions","unique_idempotency","exclusive_lease_claim","compare_and_set_lease","append_only_audit","owner_scope_enforced"]);
const freeze=value=>Object.freeze(value);

/** Declares the minimum production adapter contract without connecting a database. */
export function getWorkforceStoragePortContract(){
 return freeze({version:1,requiredMethods:REQUIRED_METHODS,requiredGuarantees:REQUIRED_GUARANTEES,productionReady:false,connected:false,mutatesData:false});
}

/** Fail-closed structural check; declarations are claims, not proof of implementation. */
export function inspectWorkforceStorageAdapter(adapter){
 if(!adapter || typeof adapter!=="object") return freeze({accepted:false,reason:"adapter_required",productionReady:false});
 const missingMethods=REQUIRED_METHODS.filter(name=>typeof adapter[name]!=="function");
 const guarantees=Array.isArray(adapter.guarantees)?adapter.guarantees:[];
 const missingGuarantees=REQUIRED_GUARANTEES.filter(name=>!guarantees.includes(name));
 if(missingMethods.length || missingGuarantees.length) return freeze({accepted:false,reason:"storage_contract_incomplete",missingMethods:freeze(missingMethods),missingGuarantees:freeze(missingGuarantees),productionReady:false});
 return freeze({accepted:true,reason:"structural_contract_only",missingMethods:freeze([]),missingGuarantees:freeze([]),productionReady:false,requiresIndependentConcurrencyAndFailureTests:true});
}
