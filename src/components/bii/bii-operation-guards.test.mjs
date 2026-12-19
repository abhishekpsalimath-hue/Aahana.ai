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
