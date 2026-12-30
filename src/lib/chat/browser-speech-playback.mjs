import { selectSpeechVoice } from "./speech-voice-selection.mjs";

/**
 * Start browser speech playback and settle only on playback events.
 * Callers may pass an AbortSignal to cancel the active utterance.
 */
export function playBrowserSpeech({ text, language = "en-US", speechSynthesis, Utterance, onEvent, signal } = {}) {
  const content = typeof text === "string" ? text.trim() : "";
  if (!content) return Promise.resolve({ ok: false, reason: "empty-text" });
  if (signal !== undefined && (!signal || typeof signal.addEventListener !== "function" ||
      typeof signal.removeEventListener !== "function" || typeof signal.aborted !== "boolean")) {
    return Promise.resolve({ ok: false, reason: "invalid-cancellation-signal" });
  }
  if (signal?.aborted) return Promise.resolve({ ok: false, reason: "cancelled" });
  if (!speechSynthesis || typeof speechSynthesis.speak !== "function" ||
      typeof speechSynthesis.getVoices !== "function" || typeof Utterance !== "function") {
    return Promise.resolve({ ok: false, reason: "speech-unavailable" });
  }
  if (signal && typeof speechSynthesis.cancel !== "function") {
    return Promise.resolve({ ok: false, reason: "cancellation-unavailable" });
  }

  let utterance;
  let voiceName = null;
  try {
    const voice = selectSpeechVoice(speechSynthesis.getVoices(), language);
    utterance = new Utterance(content);
    if (voice) utterance.voice = voice;
    if (language) utterance.lang = language;
    voiceName = voice?.name ?? null;
  } catch {
    return Promise.resolve({ ok: false, reason: "speech-unavailable" });
  }

  return new Promise((resolve) => {
    let settled = false;
    let aborting = false;
    let abortListener;
    const cleanup = () => {
      if (signal && abortListener) {
        try { signal.removeEventListener("abort", abortListener); } catch { /* Ignore cleanup failures. */ }
      }
    };
    const finish = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };
    utterance.onstart = () => {
      if (typeof onEvent === "function") {
        try { onEvent({ type: "start", voice: voiceName }); } catch { /* Observer errors do not break playback. */ }
      }
    };
    utterance.onend = () => {
      if (!aborting) finish({ ok: true, reason: "ended", voice: voiceName });
    };
    utterance.onerror = (event) => {
      if (aborting) return;
      finish({
        ok: false,
        reason: typeof event?.error === "string" ? event.error : "playback-error",
        voice: voiceName,
      });
    };

    if (signal) {
      abortListener = () => {
        aborting = true;
        try {
          speechSynthesis.cancel();
          finish({ ok: false, reason: "cancelled", voice: voiceName });
        } catch {
          finish({ ok: false, reason: "cancel-failed", voice: voiceName });
        }
      };
      try {
        signal.addEventListener("abort", abortListener, { once: true });
        if (signal.aborted) abortListener();
      } catch {
        finish({ ok: false, reason: "invalid-cancellation-signal", voice: voiceName });
      }
    }
    if (settled) return;
    try {
      speechSynthesis.speak(utterance);
    } catch {
      finish({ ok: false, reason: "speak-threw", voice: voiceName });
    }
  });
}
