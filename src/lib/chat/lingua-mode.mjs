export const LINGUA_LANGUAGES = Object.freeze([
  "en-US", "kn-IN", "hi-IN", "ta-IN", "te-IN", "ml-IN",
  "mr-IN", "bn-IN", "es-ES", "fr-FR", "de-DE", "ja-JP",
  "ko-KR", "zh-CN", "ar-SA",
]);

export function isLinguaLanguage(value) {
  return LINGUA_LANGUAGES.includes(value);
}

export function getLinguaSpeechCapabilities(scope = globalThis) {
  return {
    recognition: Boolean(scope?.SpeechRecognition || scope?.webkitSpeechRecognition),
    synthesis: Boolean(scope?.speechSynthesis && scope?.SpeechSynthesisUtterance),
  };
}
