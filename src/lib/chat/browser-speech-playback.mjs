import { selectSpeechVoice } from "./speech-voice-selection.mjs";

/**
 * Start real browser speech playback and settle only on playback events.
 * This is a browser adapter; callers inject the native APIs for testability.
 */
export function playBrowserSpeech({ text, language = "en-US", speechSynthesis, Utterance, onEvent, signal } = {}) {
  const content = typeof text === "string" ? text.trim() : "";
  if (!content) return Promise.resolve({ ok: false, reason: "empty-text" });
  if (!speechSynthesis || typeof speechSynthesis.speak !== "function" ||
      typeof speechSynthesis.getVoices !== "function" || typeof Utterance !== "function") {
    return Promise.resolve({ ok: false, reason: "speech-unavailable" });
  }

  let voices;
  let utterance;
  try {
    voices = speechSynthesis.getVoices();
    utterance = new Utterance(content);
  } catch {
    return Promise.resolve({ ok: false, reason: "speech-initialization-failed" });
  }
  if (signal?.aborted) return Promise.resolve({ ok: false, reason: "cancelled" });

  const voice = selectSpeechVoice(Array.isArray(voices) ? voices : [], language);
  if (voice) utterance.voice = voice;
  if (language) utterance.lang = language;
  if (typeof onEvent === "function") {
    utterance.onstart = () => {
      try { onEvent({ type: "start", voice: voice?.name ?? null }); } catch { /* Observer callbacks cannot break playback. */ }
    };
  }

  return new Promise((resolve) => {
    let settled = false;
    const cleanup = () => {
      signal?.removeEventListener?.("abort", onAbort);
      utterance.onstart = null;
      utterance.onend = null;
      utterance.onerror = null;
    };
    const finish = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };
    const onAbort = () => finish({ ok: false, reason: "cancelled", voice: voice?.name ?? null });
    utterance.onend = () => finish({ ok: true, reason: "ended", voice: voice?.name ?? null });
    utterance.onerror = (event) => finish({
      ok: false,
      reason: typeof event?.error === "string" ? event.error : "playback-error",
      voice: voice?.name ?? null,
    });
    signal?.addEventListener?.("abort", onAbort, { once: true });
    if (signal?.aborted) { onAbort(); return; }
    try {
      speechSynthesis.speak(utterance);
    } catch {
      finish({ ok: false, reason: "speak-threw", voice: voice?.name ?? null });
    }
  });
}
