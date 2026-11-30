import test from "node:test";
import assert from "node:assert/strict";
import { getLanguageGuidance } from "../src/lib/chat/language-guidance.mjs";
import { parseImageGenerationInput } from "../src/lib/creative/image-generation.mjs";
import { resolveImageModel, supportsImageAspectRatio, ACCURACY_IMAGE_MODEL } from "../src/lib/creative/image-provider.mjs";
import { suggestWorkflowTemplate } from "../src/lib/flow/workflow-planner.mjs";
import { classifySecurityEvent } from "../src/lib/shield/security-event-triage.mjs";
import { createAutonomousTask, transitionAutonomousTask } from "../src/lib/agent/autonomous-task-contract.mjs";

test("Core Assistance detects script context without forcing a language selector", () => {
  const guidance = getLanguageGuidance("ನಮಸ್ಕಾರ, ನನಗೆ ಸಹಾಯ ಮಾಡಿ");
  assert.match(guidance, /same language/u);
  assert.match(guidance, /Do not transliterate/u);
  assert.equal(getLanguageGuidance("Can you help me?"), "");
});

test("Image generation preserves explicit composition ratios and supported quality models", () => {
  const input = parseImageGenerationInput({ prompt: "A cinematic landscape, 16:9, sunrise over mountains", quality: "masterpiece" });
  assert.equal(input.ok, true);
  assert.equal(input.aspectRatio, "16:9");
  assert.equal(input.width, 1024);
  assert.equal(input.height, 576);
  assert.equal(resolveImageModel("flux-2-dev"), ACCURACY_IMAGE_MODEL);
  assert.equal(supportsImageAspectRatio(ACCURACY_IMAGE_MODEL, "16:9"), true);
  assert.throws(() => resolveImageModel("unapproved-model"), /Unsupported/u);
});

test("Flow planner recognizes common business outcomes and avoids ambiguous guesses", () => {
  assert.equal(suggestWorkflowTemplate("Capture every customer enquiry and assign each lead").templateId, "enquiries");
  assert.equal(suggestWorkflowTemplate("Prepare an Excel daily report and email summary").templateId, "daily");
  assert.equal(suggestWorkflowTemplate("Do something useful").matched, false);
});

test("Shield triage rejects accessor-backed and malformed event records", () => {
  const accessorEvent = { eventId: "evt_1", tenantId: "tenant_1", occurredAt: "2026-11-30T10:00:00Z" };
  Object.defineProperty(accessorEvent, "type", { enumerable: true, get() { return "suspicious_sign_in"; } });
  assert.equal(classifySecurityEvent(accessorEvent).accepted, false);
  assert.equal(classifySecurityEvent({ eventId: "evt_2", tenantId: "tenant_1", type: "suspicious_sign_in", occurredAt: "not-a-date" }).accepted, false);
  assert.equal(classifySecurityEvent({ eventId: "evt_3", tenantId: "tenant_1", type: "suspicious_sign_in", occurredAt: "2026-11-30T10:00:00Z", rawPayload: "private data" }).accepted, false);
});

test("Autonomous tasks reject reuse of the same retry idempotency key", () => {
  const created = createAutonomousTask({
    id: "retry-check",
    tenantId: "tenant_1",
    ownerId: "user_1",
    title: "Prepare a report",
    description: "Prepare a draft report from approved workspace information.",
    capabilities: ["read-workspace"],
  });
  assert.equal(created.ok, true);
  const running = transitionAutonomousTask(created.task, "running");
  const failed = transitionAutonomousTask(running.task, "failed");
  const retry = transitionAutonomousTask(failed.task, "queued", { retryKey: "retry-key-001" });
  assert.equal(retry.ok, true);
  const secondRun = transitionAutonomousTask(retry.task, "running");
  const secondFailure = transitionAutonomousTask(secondRun.task, "failed");
  assert.equal(transitionAutonomousTask(secondFailure.task, "queued", { retryKey: "retry-key-001" }).ok, false);
  assert.equal(transitionAutonomousTask(secondFailure.task, "queued", { retryKey: "retry-key-002" }).ok, true);
});
