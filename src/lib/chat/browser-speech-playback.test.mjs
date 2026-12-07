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

test("surfaces browser playback errors", async () => {
  const result = await playBrowserSpeech({
    text: "Hello", Utterance: FakeUtterance,
    speechSynthesis: {
      getVoices: () => [],
      speak: (utterance) => queueMicrotask(() => utterance.onerror({ error: "not-allowed" })),
    },
  });
  assert.deepEqual(result, { ok: false, reason: "not-allowed", voice: null });
});

test("catches synchronous speech engine failures", async () => {
  const result = await playBrowserSpeech({
    text: "Hello", Utterance: FakeUtterance,
    speechSynthesis: { getVoices: () => [], speak: () => { throw new Error("blocked"); } },
  });
  assert.deepEqual(result, { ok: false, reason: "speak-threw", voice: null });
});


test("reports a recoverable failure when voice enumeration throws", async () => {
  const result = await playBrowserSpeech({
    text: "Hello", Utterance: FakeUtterance,
    speechSynthesis: { getVoices: () => { throw new Error("voice registry unavailable"); }, speak() {} },
  });
  assert.deepEqual(result, { ok: false, reason: "speech-initialization-failed" });
});

test("reports a recoverable failure when utterance construction throws", async () => {
  class BrokenUtterance { constructor() { throw new Error("constructor unavailable"); } }
  const result = await playBrowserSpeech({
    text: "Hello", Utterance: BrokenUtterance,
    speechSynthesis: { getVoices: () => [], speak() {} },
  });
  assert.deepEqual(result, { ok: false, reason: "speech-initialization-failed" });
});

test("does not allow an observer callback exception to escape a browser event", async () => {
  let spoken;
  const resultPromise = playBrowserSpeech({
    text: "Hello", Utterance: FakeUtterance,
    speechSynthesis: {
      getVoices: () => [],
      speak: (utterance) => { spoken = utterance; },
    },
    onEvent: () => { throw new Error("observer failed"); },
  });
  assert.doesNotThrow(() => spoken.onstart());
  spoken.onend();
  assert.deepEqual(await resultPromise, { ok: true, reason: "ended", voice: null });
});


test("settles with cancelled when the active speech session is aborted", async () => {
  let spoken;
  const controller = new AbortController();
  const resultPromise = playBrowserSpeech({
    text: "Hello", Utterance: FakeUtterance, signal: controller.signal,
    speechSynthesis: { getVoices: () => [], speak: (utterance) => { spoken = utterance; } },
  });
  controller.abort();
  assert.deepEqual(await resultPromise, { ok: false, reason: "cancelled", voice: null });
  assert.equal(spoken.onend, null);
  assert.equal(spoken.onerror, null);
});

test("does not start speech when its signal was already aborted", async () => {
  const controller = new AbortController();
  controller.abort();
  let speakCalled = false;
  const result = await playBrowserSpeech({
    text: "Hello", Utterance: FakeUtterance, signal: controller.signal,
    speechSynthesis: { getVoices: () => [], speak: () => { speakCalled = true; } },
  });
  assert.deepEqual(result, { ok: false, reason: "cancelled" });
  assert.equal(speakCalled, false);
});
