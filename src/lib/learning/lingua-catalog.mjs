export const LINGUA_LANGUAGES = Object.freeze([
  { code: "en", name: "English", nativeName: "English" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "mr", name: "Marathi", nativeName: "मराठी" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "ko", name: "Korean", nativeName: "한국어" },
  { code: "zh", name: "Mandarin Chinese", nativeName: "中文" },
  { code: "ar", name: "Arabic", nativeName: "العربية", direction: "rtl" },
]);

export const LINGUA_SECTIONS = Object.freeze([
  { id: "speaking", title: "Speaking", description: "Build confidence with guided conversation practice.", availability: "Coming soon" },
  { id: "lessons", title: "Lessons", description: "Follow structured, level-aware learning paths.", availability: "Coming soon" },
  { id: "vocabulary", title: "Vocabulary", description: "Grow a useful vocabulary with contextual examples.", availability: "Coming soon" },
  { id: "grammar", title: "Grammar", description: "Understand patterns and use them in real sentences.", availability: "Coming soon" },
  { id: "listening", title: "Listening", description: "Practise understanding spoken language at your pace.", availability: "Coming soon" },
  { id: "writing", title: "Writing", description: "Develop clear writing through guided exercises.", availability: "Coming soon" },
  { id: "roleplay", title: "Roleplay", description: "Explore everyday situations through guided scenarios.", availability: "Coming soon" },
  { id: "progress", title: "Progress", description: "A personal learning record and progress insights.", availability: "Not connected" },
]);

export function getLinguaLanguage(code) {
  return LINGUA_LANGUAGES.find((language) => language.code === code) ?? null;
}

export function isLinguaLanguageCode(code) {
  return getLinguaLanguage(code) !== null;
}
