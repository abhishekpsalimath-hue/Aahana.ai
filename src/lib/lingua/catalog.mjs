export const LINGUA_LANGUAGES = Object.freeze([
  { id: "en", name: "English", nativeName: "English" },
  { id: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { id: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { id: "te", name: "Telugu", nativeName: "తెలుగు" },
  { id: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { id: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { id: "mr", name: "Marathi", nativeName: "मराठी" },
  { id: "bn", name: "Bengali", nativeName: "বাংলা" },
  { id: "es", name: "Spanish", nativeName: "Español" },
  { id: "fr", name: "French", nativeName: "Français" },
  { id: "de", name: "German", nativeName: "Deutsch" },
  { id: "ja", name: "Japanese", nativeName: "日本語" },
  { id: "ko", name: "Korean", nativeName: "한국어" },
  { id: "zh", name: "Mandarin Chinese", nativeName: "中文" },
  { id: "ar", name: "Arabic", nativeName: "العربية" },
]);

export const LINGUA_SECTIONS = Object.freeze([
  { id: "speaking", title: "Speaking", detail: "Build confidence through everyday conversations.", icon: "◌" },
  { id: "lessons", title: "Lessons", detail: "Follow a structured path from beginner foundations.", icon: "✦" },
  { id: "vocabulary", title: "Vocabulary", detail: "Learn useful words, phrases and expressions.", icon: "Aa" },
  { id: "grammar", title: "Grammar", detail: "Understand sentence patterns and how they work.", icon: "⌘" },
  { id: "listening", title: "Listening", detail: "Train your ear with language in context.", icon: "◖" },
  { id: "writing", title: "Writing", detail: "Practise spelling, sentences and short messages.", icon: "✎" },
  { id: "roleplay", title: "Roleplay", detail: "Explore practical situations and guided dialogues.", icon: "↗" },
  { id: "progress", title: "Progress", detail: "A future home for learning milestones and revision.", icon: "◎" },
]);

export function getLinguaLanguage(languageId) {
  return LINGUA_LANGUAGES.find((language) => language.id === languageId) || null;
}

export function getLinguaSection(sectionId) {
  return LINGUA_SECTIONS.find((section) => section.id === sectionId) || null;
}
