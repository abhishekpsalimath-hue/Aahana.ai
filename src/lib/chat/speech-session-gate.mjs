/**
 * Small monotonic gate for ignoring late speech-synthesis callbacks after cancel/restart.
 * It owns no browser APIs and can be tested without microphone or audio hardware.
 */
export function createSpeechSessionGate() {
  let currentSession = 0;
  return Object.freeze({
    begin() {
      currentSession += 1;
      return currentSession;
    },
    cancel() {
      currentSession += 1;
      return currentSession;
    },
    isCurrent(session) {
      return Number.isSafeInteger(session) && session > 0 && session === currentSession;
    },
  });
}
