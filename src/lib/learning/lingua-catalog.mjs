export const LINGUA_LANGUAGES = Object.freeze([
  Object.freeze({ code: "en", name: "English", nativeName: "English" , direction: "ltr" }),
  Object.freeze({ code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" , direction: "ltr" }),
  Object.freeze({ code: "hi", name: "Hindi", nativeName: "हिन्दी" , direction: "ltr" }),
  Object.freeze({ code: "te", name: "Telugu", nativeName: "తెలుగు" , direction: "ltr" }),
  Object.freeze({ code: "ta", name: "Tamil", nativeName: "தமிழ்" , direction: "ltr" }),
  Object.freeze({ code: "ml", name: "Malayalam", nativeName: "മലയാളം" , direction: "ltr" }),
  Object.freeze({ code: "mr", name: "Marathi", nativeName: "मराठी" , direction: "ltr" }),
  Object.freeze({ code: "bn", name: "Bengali", nativeName: "বাংলা" , direction: "ltr" }),
  Object.freeze({ code: "es", name: "Spanish", nativeName: "Español" , direction: "ltr" }),
  Object.freeze({ code: "fr", name: "French", nativeName: "Français" , direction: "ltr" }),
  Object.freeze({ code: "de", name: "German", nativeName: "Deutsch" , direction: "ltr" }),
  Object.freeze({ code: "ja", name: "Japanese", nativeName: "日本語" , direction: "ltr" }),
  Object.freeze({ code: "ko", name: "Korean", nativeName: "한국어" , direction: "ltr" }),
  Object.freeze({ code: "zh", name: "Mandarin Chinese", nativeName: "中文" , direction: "ltr" }),
  Object.freeze({ code: "ar", name: "Arabic", nativeName: "العربية", direction: "rtl" }),
]);

export const LINGUA_SECTIONS = Object.freeze([
  Object.freeze({ id: "speaking", title: "Speaking", description: "Build confidence with guided conversation practice.", availability: "Coming soon" }),
  Object.freeze({ id: "lessons", title: "Lessons", description: "Follow structured, level-aware learning paths.", availability: "Coming soon" }),
  Object.freeze({ id: "vocabulary", title: "Vocabulary", description: "Grow a useful vocabulary with contextual examples.", availability: "Coming soon" }),
  Object.freeze({ id: "grammar", title: "Grammar", description: "Understand patterns and use them in real sentences.", availability: "Coming soon" }),
  Object.freeze({ id: "listening", title: "Listening", description: "Practise understanding spoken language at your pace.", availability: "Coming soon" }),
  Object.freeze({ id: "writing", title: "Writing", description: "Develop clear writing through guided exercises.", availability: "Coming soon" }),
  Object.freeze({ id: "roleplay", title: "Roleplay", description: "Explore everyday situations through guided scenarios.", availability: "Coming soon" }),
  Object.freeze({ id: "progress", title: "Progress", description: "A personal learning record and progress insights.", availability: "Not connected" }),
]);

export function getLinguaLanguage(code) {
  return LINGUA_LANGUAGES.find((language) => language.code === code) ?? null;
}

export function isLinguaLanguageCode(code) {
  return getLinguaLanguage(code) !== null;
}
