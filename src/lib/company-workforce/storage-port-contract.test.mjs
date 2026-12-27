import test from "node:test";
import assert from "node:assert/strict";
import {getWorkforceStoragePortContract,inspectWorkforceStorageAdapter} from "./storage-port-contract.mjs";
const adapter=()=>Object.fromEntries(getWorkforceStoragePortContract().requiredMethods.map(name=>[name,async()=>({})]));
test("declares atomic persistence guarantees without claiming a live connection",()=>{const c=getWorkforceStoragePortContract();assert.equal(c.connected,false);assert.equal(c.productionReady,false);assert.equal(c.mutatesData,false);assert.ok(c.requiredGuarantees.includes("exclusive_lease_claim"));});
test("rejects absent and partial adapters",()=>{assert.equal(inspectWorkforceStorageAdapter(null).reason,"adapter_required");const result=inspectWorkforceStorageAdapter({transaction(){}});assert.equal(result.accepted,false);assert.ok(result.missingMethods.length>0);assert.ok(result.missingGuarantees.length>0);});
test("accepts complete shape only as a structural candidate",()=>{const a=adapter();a.guarantees=[...getWorkforceStoragePortContract().requiredGuarantees];const result=inspectWorkforceStorageAdapter(a);assert.equal(result.accepted,true);assert.equal(result.productionReady,false);assert.equal(result.requiresIndependentConcurrencyAndFailureTests,true);});
