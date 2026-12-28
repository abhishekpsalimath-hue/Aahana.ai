import test from "node:test";
import assert from "node:assert/strict";
import { suggestWorkflowTemplate } from "./workflow-planner.mjs";

test("empty and non-string requests do not suggest a workflow", () => {
  for (const request of ["", "   ", null, undefined, 42, {}]) {
    const result = suggestWorkflowTemplate(request);
    assert.equal(result.matched, false);
    assert.equal(result.templateId, null);
    assert.equal(result.confidence, "none");
  }
});

test("NFKC and punctuation normalization preserve clear inventory intent", () => {
  const result = suggestWorkflowTemplate("ＩＮＶＥＮＴＯＲＹ!!! cycle count");
  assert.equal(result.matched, true);
  assert.equal(result.templateId, "inventory");
  assert.equal(result.confidence, "moderate");
});

test("two intents with equal evidence fail closed instead of choosing arbitrarily", () => {
  const result = suggestWorkflowTemplate("Review an invoice and audit inventory");
  assert.equal(result.matched, false);
  assert.equal(result.templateId, null);
  assert.equal(result.confidence, "none");
  assert.match(result.reason, /No clear starter matched/);
});

test("a term must match as a whole phrase, not as a substring", () => {
  const result = suggestWorkflowTemplate("Leadership development plan");
  assert.equal(result.matched, false);
  assert.equal(result.templateId, null);
});

test("multiple terms for one intent produce a moderate suggestion", () => {
  const result = suggestWorkflowTemplate("Customer support ticket and complaint triage");
  assert.equal(result.matched, true);
  assert.equal(result.templateId, "support");
  assert.equal(result.confidence, "moderate");
});

test("single clear intent remains a low-confidence suggestion", () => {
  const result = suggestWorkflowTemplate("Please prepare an invoice");
  assert.equal(result.matched, true);
  assert.equal(result.templateId, "invoice");
  assert.equal(result.confidence, "low");
});

test("unrecognized requests remain manual-choice only", () => {
  const result = suggestWorkflowTemplate("Make something useful for my team");
  assert.equal(result.matched, false);
  assert.equal(result.templateId, null);
  assert.equal(result.confidence, "none");
  assert.equal(result.planner, "keyword-assisted-v2");
});

import test from "node:test";
import assert from "node:assert/strict";
import { suggestWorkflowTemplate } from "./workflow-planner.mjs";

test("hyphenated follow-up is normalized to the existing enquiries phrase", () => {
  for (const request of ["Create a follow-up workflow", "Create a follow up workflow", "Create a FOLLOW-UP workflow"]) {
    const result = suggestWorkflowTemplate(request);
    assert.equal(result.matched, true, request);
    assert.equal(result.templateId, "enquiries", request);
  }
});

test("hyphen normalization does not create substring matches", () => {
  const result = suggestWorkflowTemplate("Leadership-development plan");
  assert.equal(result.matched, false);
  assert.equal(result.templateId, null);
});
