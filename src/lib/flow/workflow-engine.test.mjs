import test from "node:test";
import assert from "node:assert/strict";
import { createFlowRun, transitionFlowRun, validateFlowDefinition } from "./workflow-engine.mjs";

const ownerId = "owner-001";
const definition = {
  flowId: "flow-001", ownerId, name: "Prepare release",
  description: "A bounded internal workflow.",
  createdAt: 100,
  steps: [
    { stepId: "inspect", type: "assistant", title: "Inspect release", actionScope: "read-only" },
    { stepId: "approve", type: "approval", title: "Review release", actionScope: "draft-change" },
  ],
};
const makeRun = () => createFlowRun({ definition, runId: "run-001", idempotencyKey: "flow:release:1", now: 1000 });

test("validates bounded Flow definitions and unique registered steps", () => {
  assert.equal(validateFlowDefinition(definition).steps.length, 2);
  assert.throws(() => validateFlowDefinition({ ...definition, steps: [{ stepId: "x", type: "shell", title: "Run" }] }), /not registered/);
  assert.throws(() => validateFlowDefinition({ ...definition, steps: [{ stepId: "x", type: "assistant", title: "A" }, { stepId: "x", type: "assistant", title: "B" }] }), /unique/);
  assert.throws(() => validateFlowDefinition({ ...definition, steps: [{ stepId: "x", type: "assistant", title: "A", command: "rm -rf" }] }), /unsupported fields/);
  assert.throws(() => validateFlowDefinition({ ...definition, steps: Array.from({ length: 21 }, (_, i) => ({ stepId: "s" + i, type: "assistant", title: "A" })) }), /1 and 20/);
});

test("runs a read-only step and records evidence before advancing", () => {
  const run = makeRun();
  const started = transitionFlowRun({ definition, run, ownerId, expectedRevision: 1, event: "start", now: 1100 }).run;
  const next = transitionFlowRun({
    definition, run: started, ownerId, expectedRevision: 2, event: "step-complete", now: 1200,
    result: { status: "verified", summary: "Release checks inspected", evidenceRef: "test://flow/release-checks" },
  }).run;
  assert.equal(next.state, "running");
  assert.equal(next.currentStepIndex, 1);
  assert.equal(next.stepResults.length, 1);
  assert.equal(next.revision, 3);
});

test("draft-change steps require owner approval and reject unverified decisions", () => {
  const run = makeRun();
  const started = transitionFlowRun({ definition, run, ownerId, expectedRevision: 1, event: "start", now: 1100 }).run;
  const first = transitionFlowRun({
    definition, run: started, ownerId, expectedRevision: 2, event: "step-complete", now: 1200,
    result: { status: "verified", summary: "Checks passed", evidenceRef: "test://flow/checks" },
  }).run;
  const pending = transitionFlowRun({ definition, run: first, ownerId, expectedRevision: 3, event: "request-approval", now: 1300 }).run;
  assert.equal(pending.state, "awaiting-owner-approval");
  assert.throws(() => transitionFlowRun({ definition, run: pending, ownerId, expectedRevision: 4, event: "approve", now: 1400, decision: { approverId: "other", evidenceRef: "approval://review/1" } }), /verified owner decision/);
  const approved = transitionFlowRun({ definition, run: pending, ownerId, expectedRevision: 4, event: "approve", now: 1400, decision: { approverId: ownerId, evidenceRef: "approval://review/1" } }).run;
  const done = transitionFlowRun({
    definition, run: approved, ownerId, expectedRevision: 5, event: "step-complete", now: 1500,
    result: { status: "verified", summary: "Owner approved release", evidenceRef: "test://flow/approved" },
  }).run;
  assert.equal(done.state, "succeeded");
  assert.equal(done.completedAt, 1500);
});

test("enforces owner scope, optimistic revision and monotonic time", () => {
  const run = makeRun();
  assert.equal(transitionFlowRun({ definition, run, ownerId, expectedRevision: 9, event: "start", now: 1100 }).status, "conflict");
  assert.throws(() => transitionFlowRun({ definition, run, ownerId: "other", expectedRevision: 1, event: "start", now: 1100 }), /owner/);
  assert.throws(() => transitionFlowRun({ definition, run, ownerId, expectedRevision: 1, event: "start", now: 999 }), /backwards/);
});

test("enforces retry budgets and terminal cancellation", () => {
  const oneStep = { ...definition, steps: [definition.steps[0]] };
  let run = createFlowRun({ definition: oneStep, runId: "run-002", idempotencyKey: "flow:2", now: 1000, maxAttempts: 1 });
  run = transitionFlowRun({ definition: oneStep, run, ownerId, expectedRevision: 1, event: "start", now: 1100 }).run;
  run = transitionFlowRun({ definition: oneStep, run, ownerId, expectedRevision: 2, event: "fail", now: 1200 }).run;
  assert.throws(() => transitionFlowRun({ definition: oneStep, run, ownerId, expectedRevision: 3, event: "retry", now: 1300 }), /retry budget/);
  const cancelled = transitionFlowRun({ definition: oneStep, run: makeRun(), ownerId, expectedRevision: 1, event: "cancel", now: 1100 }).run;
  assert.equal(cancelled.state, "cancelled");
  assert.throws(() => transitionFlowRun({ definition: oneStep, run: cancelled, ownerId, expectedRevision: 2, event: "start", now: 1200 }), /Terminal/);
});
