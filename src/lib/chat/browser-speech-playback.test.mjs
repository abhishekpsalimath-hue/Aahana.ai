import test from "node:test";
import assert from "node:assert/strict";
import { playBrowserSpeech } from "./browser-speech-playback.mjs";

class FakeUtterance {
  constructor(text) { this.text = text; }
}

test("reports unavailable browser speech APIs instead of claiming playback", async () => {
  assert.deepEqual(await playBrowserSpeech({ text: "Hello" }), { ok: false, reason: "speech-unavailable" });
  assert.deepEqual(await playBrowserSpeech({ text: " " }), { ok: false, reason: "empty-text" });
});

test("uses the installed locale-matched voice and resolves on actual end event", async () => {
  let spoken;
  const events = [];
  const voice = { name: "English US", lang: "en-US", localService: true };
  const resultPromise = playBrowserSpeech({
    text: "Hello explorer", language: "en-US", Utterance: FakeUtterance,
    speechSynthesis: {
      getVoices: () => [voice],
      speak: (utterance) => { spoken = utterance; queueMicrotask(() => utterance.onend()); },
    },
    onEvent: (event) => events.push(event),
  });
  spoken.onstart();
  assert.equal(spoken.voice, voice);
  assert.equal(spoken.text, "Hello explorer");
  assert.deepEqual(events, [{ type: "start", voice: "English US" }]);
  assert.deepEqual(await resultPromise, { ok: true, reason: "ended", voice: "English US" });
});

test("surfaces browser playback errors including interruption", async () => {
  const result = await playBrowserSpeech({
    text: "Hello", Utterance: FakeUtterance,
    speechSynthesis: {
      getVoices: () => [],
      speak: (utterance) => queueMicrotask(() => utterance.onerror({ error: "interrupted" })),
    },
  });
  assert.deepEqual(result, { ok: false, reason: "interrupted", voice: null });
});

test("catches synchronous speech engine failures", async () => {
  const result = await playBrowserSpeech({
    text: "Hello", Utterance: FakeUtterance,
    speechSynthesis: { getVoices: () => [], speak: () => { throw new Error("blocked"); } },
  });
  assert.deepEqual(result, { ok: false, reason: "speak-threw", voice: null });
});

test("returns a stable unavailable result when voice enumeration throws", async () => {
  const result = await playBrowserSpeech({
    text: "Hello", Utterance: FakeUtterance,
    speechSynthesis: { getVoices: () => { throw new Error("unavailable"); }, speak() {} },
  });
  assert.deepEqual(result, { ok: false, reason: "speech-unavailable" });
});

test("does not start playback when the cancellation signal is already aborted", async () => {
  const controller = new AbortController();
  controller.abort();
  let speakCalls = 0;
  const result = await playBrowserSpeech({
    text: "Hello", signal: controller.signal, Utterance: FakeUtterance,
    speechSynthesis: { getVoices: () => [], speak() { speakCalls += 1; }, cancel() {} },
  });
  assert.deepEqual(result, { ok: false, reason: "cancelled" });
  assert.equal(speakCalls, 0);
});

test("cancels active browser speech when the supplied signal aborts", async () => {
  const controller = new AbortController();
  let spoken;
  let cancelCalls = 0;
  const resultPromise = playBrowserSpeech({
    text: "Hello", signal: controller.signal, Utterance: FakeUtterance,
    speechSynthesis: {
      getVoices: () => [],
      speak: (utterance) => { spoken = utterance; },
      cancel: () => { cancelCalls += 1; },
    },
  });
  controller.abort();
  assert.equal(cancelCalls, 1);
  assert.deepEqual(await resultPromise, { ok: false, reason: "cancelled", voice: null });
  spoken.onend();
  assert.deepEqual(await resultPromise, { ok: false, reason: "cancelled", voice: null });
});

test("synchronous browser error emitted by cancel cannot overwrite cancellation", async () => {
  const controller = new AbortController();
  let spoken;
  const resultPromise = playBrowserSpeech({
    text: "Hello", signal: controller.signal, Utterance: FakeUtterance,
    speechSynthesis: {
      getVoices: () => [],
      speak: (utterance) => { spoken = utterance; },
      cancel: () => spoken.onerror({ error: "canceled" }),
    },
  });
  controller.abort();
  assert.deepEqual(await resultPromise, { ok: false, reason: "cancelled", voice: null });
});

test("cancel failure remains observable even if cancel emits a synchronous browser error", async () => {
  const controller = new AbortController();
  let spoken;
  const resultPromise = playBrowserSpeech({
    text: "Hello", signal: controller.signal, Utterance: FakeUtterance,
    speechSynthesis: {
      getVoices: () => [],
      speak: (utterance) => { spoken = utterance; },
      cancel: () => {
        spoken.onerror({ error: "canceled" });
        throw new Error("cancel failed");
      },
    },
  });
  controller.abort();
  assert.deepEqual(await resultPromise, { ok: false, reason: "cancel-failed", voice: null });
});

test("does not let observer callback exceptions escape the browser event handler", async () => {
  let spoken;
  const resultPromise = playBrowserSpeech({
    text: "Hello", Utterance: FakeUtterance,
    speechSynthesis: { getVoices: () => [], speak: (utterance) => { spoken = utterance; } },
    onEvent: () => { throw new Error("observer failed"); },
  });
  assert.doesNotThrow(() => spoken.onstart());
  spoken.onend();
  assert.deepEqual(await resultPromise, { ok: true, reason: "ended", voice: null });
});
