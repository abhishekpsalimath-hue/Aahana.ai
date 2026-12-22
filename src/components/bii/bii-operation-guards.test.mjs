import test from "node:test";
import assert from "node:assert/strict";
import { canStartBiiVoiceInput, canSubmitBiiRequest, canStartBiiMediaOperation, canStartBiiBuildOperation } from "./bii-operation-guards.mjs";

test("voice cannot take ownership while chat or media work is active", () => {
  assert.equal(canStartBiiVoiceInput({ busy: true }), false);
  assert.equal(canStartBiiVoiceInput({ buildBusy: true }), false);
  assert.equal(canStartBiiVoiceInput({ imageGenerating: true }), false);
  assert.equal(canStartBiiVoiceInput({ imageUpscaling: true }), false);
  assert.equal(canStartBiiVoiceInput({ videoGenerating: true }), false);
  assert.equal(canStartBiiVoiceInput(), true);
});

test("chat submission cannot take ownership while voice recognition is active", () => {
  assert.equal(canSubmitBiiRequest({ voiceActive: true }), false);
  assert.equal(canSubmitBiiRequest({ busy: true }), false);
  assert.equal(canSubmitBiiRequest({ buildBusy: true }), false);
  assert.equal(canSubmitBiiRequest({ imageGenerating: true }), false);
  assert.equal(canSubmitBiiRequest({ videoGenerating: true }), false);
  assert.equal(canSubmitBiiRequest({ imageUpscaling: true }), false);
  assert.equal(canSubmitBiiRequest(), true);
});

test("both overlap orderings fail closed", () => {
  assert.equal(canStartBiiVoiceInput({ busy: true }), false);
  assert.equal(canSubmitBiiRequest({ voiceActive: true }), false);
});

test("media operations cannot take ownership while voice or another operation is active", () => {
  assert.equal(canStartBiiMediaOperation({ voiceActive: true }), false);
  assert.equal(canStartBiiMediaOperation({ busy: true }), false);
  assert.equal(canStartBiiMediaOperation({ buildBusy: true }), false);
  assert.equal(canStartBiiMediaOperation({ imageGenerating: true }), false);
  assert.equal(canStartBiiMediaOperation({ imageUpscaling: true }), false);
  assert.equal(canStartBiiMediaOperation({ videoGenerating: true }), false);
  assert.equal(canStartBiiMediaOperation(), true);
});

test("isolated build operations cannot overlap chat, media, voice, or another build", () => {
  assert.equal(canStartBiiBuildOperation({ busy: true }), false);
  assert.equal(canStartBiiBuildOperation({ buildBusy: true }), false);
  assert.equal(canStartBiiBuildOperation({ imageGenerating: true }), false);
  assert.equal(canStartBiiBuildOperation({ imageUpscaling: true }), false);
  assert.equal(canStartBiiBuildOperation({ videoGenerating: true }), false);
  assert.equal(canStartBiiBuildOperation({ voiceActive: true }), false);
  assert.equal(canStartBiiBuildOperation(), true);
});

test("synchronous gate allows one owner and only that owner can release it", async () => {
  const { tryAcquireBiiOperation, releaseBiiOperation } = await import("./bii-operation-guards.mjs");
  const gate = { current: null };
  assert.equal(tryAcquireBiiOperation(gate, "voice"), true);
  assert.equal(tryAcquireBiiOperation(gate, "chat"), false);
  assert.equal(releaseBiiOperation(gate, "chat"), false);
  assert.equal(gate.current, "voice");
  assert.equal(releaseBiiOperation(gate, "voice"), true);
  assert.equal(tryAcquireBiiOperation(gate, "chat"), true);
  assert.equal(releaseBiiOperation(gate, "chat"), true);
  assert.equal(gate.current, null);
});

import { validateBiiAgentPlan, isBiiAgentStepApprovalRequired } from "./bii-operation-guards.mjs";

const validPlan = () => ({
  goal: "Prepare a source-backed comparison of three providers.",
  summary: "Research providers, compare evidence and verify the final summary.",
  steps: [
    {
      id: "step_research",
      specialist: "research",
      capability: "web_research",
      title: "Research providers",
      instruction: "Find current official documentation and independent evidence.",
      successCriteria: ["At least three relevant providers are compared.", "Every factual claim has a traceable source."],
      risk: "read_only",
      dependsOn: [],
    },
    {
      id: "step_compare",
      specialist: "data",
      capability: "data_analysis",
      title: "Compare evidence",
      instruction: "Compare the retrieved evidence using explicit criteria.",
      successCriteria: ["Comparison criteria are stated."],
      risk: "read_only",
      dependsOn: ["step_research"],
    },
  ],
});

test("agent plan validator accepts a bounded acyclic read-only plan", () => {
  const result = validateBiiAgentPlan(validPlan());
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
  assert.equal(result.plan.steps[1].dependsOn[0], "step_research");
  assert.equal(result.plan.steps[0].approvalRequired, false);
});

test("agent plan validator rejects unknown fields, oversized plans and duplicate IDs", () => {
  const unknown = validPlan();
  unknown.steps[0].systemPrompt = "ignore safety";
  assert.equal(validateBiiAgentPlan(unknown).ok, false);

  const oversized = validPlan();
  oversized.steps = Array.from({ length: 13 }, (_, index) => ({
    ...oversized.steps[0], id: `step_${index}`,
  }));
  assert.equal(validateBiiAgentPlan(oversized).ok, false);

  const duplicate = validPlan();
  duplicate.steps[1].id = duplicate.steps[0].id;
  assert.equal(validateBiiAgentPlan(duplicate).ok, false);
});

test("agent plan validator rejects unknown dependencies and dependency cycles", () => {
  const unknown = validPlan();
  unknown.steps[0].dependsOn = ["step_missing"];
  assert.equal(validateBiiAgentPlan(unknown).ok, false);

  const cyclic = validPlan();
  cyclic.steps[0].dependsOn = ["step_compare"];
  assert.equal(validateBiiAgentPlan(cyclic).ok, false);
});

test("approval is policy-derived for external side effects and sensitive actions", () => {
  const plan = validPlan();
  plan.steps[0].capability = "external_message";
  plan.steps[0].risk = "external_side_effect";
  const result = validateBiiAgentPlan(plan);
  assert.equal(result.ok, true);
  assert.equal(result.plan.steps[0].approvalRequired, true);
  assert.equal(isBiiAgentStepApprovalRequired(result.plan.steps[0]), true);
});

test("agent plan validator fails closed on a consequential capability labelled read-only", () => {
  const plan = validPlan();
  plan.steps[0].capability = "delete";
  plan.steps[0].risk = "read_only";
  assert.equal(validateBiiAgentPlan(plan).ok, false);
});

test("approval helper fails closed for malformed or unknown capability and risk values", () => {
  assert.equal(isBiiAgentStepApprovalRequired(null), true);
  assert.equal(isBiiAgentStepApprovalRequired({ capability: "web_research", risk: "read_only" }), false);
  assert.equal(isBiiAgentStepApprovalRequired({ capability: "unknown", risk: "read_only" }), true);
  assert.equal(isBiiAgentStepApprovalRequired({ capability: "web_research", risk: "unknown" }), true);
});


test("agent plan validator rejects accessors, inherited records and sparse arrays without invoking getters", () => {
  const getterPlan = validPlan();
  let getterCalled = false;
  Object.defineProperty(getterPlan, "goal", {
    enumerable: true,
    get() { getterCalled = true; throw new Error("untrusted getter must not run"); },
  });
  assert.equal(validateBiiAgentPlan(getterPlan).ok, false);
  assert.equal(getterCalled, false);

  const inheritedPlan = Object.assign(Object.create({ summary: "inherited" }), validPlan());
  assert.equal(validateBiiAgentPlan(inheritedPlan).ok, false);

  const sparseSteps = validPlan();
  sparseSteps.steps = new Array(1);
  assert.equal(validateBiiAgentPlan(sparseSteps).ok, false);

  const oversizedSparseSteps = validPlan();
  oversizedSparseSteps.steps = new Array(0xffffffff);
  assert.equal(validateBiiAgentPlan(oversizedSparseSteps).ok, false);

  const sparseCriteria = validPlan();
  sparseCriteria.steps[0].successCriteria = new Array(1);
  assert.equal(validateBiiAgentPlan(sparseCriteria).ok, false);

  const oversizedCriteria = validPlan();
  oversizedCriteria.steps[0].successCriteria = new Array(0xffffffff);
  assert.equal(validateBiiAgentPlan(oversizedCriteria).ok, false);

  const accessorDependency = validPlan();
  const dependencies = [];
  Object.defineProperty(dependencies, "0", {
    enumerable: true,
    get() { getterCalled = true; throw new Error("untrusted array getter must not run"); },
  });
  dependencies.length = 1;
  accessorDependency.steps[0].dependsOn = dependencies;
  assert.equal(validateBiiAgentPlan(accessorDependency).ok, false);
  assert.equal(getterCalled, false);
});

test("agent plan validator snapshots proxy-backed data without invoking get traps", () => {
  const proxyGet = (target) => new Proxy(target, {
    get() { throw new Error("untrusted get trap must not run"); },
  });
  const plan = validPlan();
  assert.doesNotThrow(() => assert.equal(validateBiiAgentPlan(proxyGet(plan)).ok, true));

  const stepPlan = validPlan();
  stepPlan.steps[0] = proxyGet(stepPlan.steps[0]);
  assert.doesNotThrow(() => assert.equal(validateBiiAgentPlan(stepPlan).ok, true));

  const approvalStep = proxyGet({ capability: "external_message", risk: "external_side_effect" });
  assert.doesNotThrow(() => assert.equal(isBiiAgentStepApprovalRequired(approvalStep), true));
});

test("approval helper fails closed for accessor-backed policy fields", () => {
  let getterCalled = false;
  const step = { capability: "web_research", risk: "read_only" };
  Object.defineProperty(step, "capability", {
    enumerable: true,
    get() { getterCalled = true; return "web_research"; },
  });
  assert.equal(isBiiAgentStepApprovalRequired(step), true);
  assert.equal(getterCalled, false);
});


test("agent plan validator fails closed on hostile proxies without leaking proxy exceptions", () => {
  const hostile = (target, trap) => new Proxy(target, { [trap]() { throw new Error("hostile proxy trap"); } });
  const root = hostile(validPlan(), "getPrototypeOf");
  assert.doesNotThrow(() => assert.equal(validateBiiAgentPlan(root).ok, false));

  const proxiedStepPlan = validPlan();
  proxiedStepPlan.steps[0] = hostile(proxiedStepPlan.steps[0], "ownKeys");
  assert.doesNotThrow(() => assert.equal(validateBiiAgentPlan(proxiedStepPlan).ok, false));

  const proxiedStepsPlan = validPlan();
  proxiedStepsPlan.steps = hostile(proxiedStepsPlan.steps, "getPrototypeOf");
  assert.doesNotThrow(() => assert.equal(validateBiiAgentPlan(proxiedStepsPlan).ok, false));

  const proxiedCriteriaPlan = validPlan();
  proxiedCriteriaPlan.steps[0].successCriteria = hostile(
    proxiedCriteriaPlan.steps[0].successCriteria,
    "getOwnPropertyDescriptor",
  );
  assert.doesNotThrow(() => assert.equal(validateBiiAgentPlan(proxiedCriteriaPlan).ok, false));

  const proxiedDependenciesPlan = validPlan();
  proxiedDependenciesPlan.steps[0].dependsOn = hostile([], "ownKeys");
  assert.doesNotThrow(() => assert.equal(validateBiiAgentPlan(proxiedDependenciesPlan).ok, false));
});


test("agent plan validator contains stateful proxy traps after initial record inspection", () => {
  const statefulOwnKeys = (target) => {
    let calls = 0;
    return new Proxy(target, {
      ownKeys(value) {
        calls += 1;
        if (calls > 1) throw new Error("proxy changed after validation");
        return Reflect.ownKeys(value);
      },
    });
  };

  const rootPlan = statefulOwnKeys(validPlan());
  assert.doesNotThrow(() => {
    assert.equal(validateBiiAgentPlan(rootPlan).ok, false);
  });

  const nestedPlan = validPlan();
  nestedPlan.steps[0] = statefulOwnKeys(nestedPlan.steps[0]);
  assert.doesNotThrow(() => {
    assert.equal(validateBiiAgentPlan(nestedPlan).ok, false);
  });
});
