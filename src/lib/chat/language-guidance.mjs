const SCRIPT_LABELS = Object.freeze([
  ["Kannada", "Kannada"],
  ["Tamil", "Tamil"],
  ["Telugu", "Telugu"],
  ["Malayalam", "Malayalam"],
  ["Bengali", "Bengali"],
  ["Gujarati", "Gujarati"],
  ["Oriya", "Odia"],
  ["Gurmukhi", "Gurmukhi"],
  ["Devanagari", "Devanagari"],
  ["Arabic", "Arabic-derived"],
  ["Hebrew", "Hebrew"],
  ["Thai", "Thai"],
  ["Lao", "Lao"],
  ["Myanmar", "Myanmar"],
  ["Sinhala", "Sinhala"],
  ["Khmer", "Khmer"],
  ["Hangul", "Hangul"],
  ["Hiragana", "Hiragana"],
  ["Katakana", "Katakana"],
  ["Han", "Han"],
  ["Cyrillic", "Cyrillic"],
  ["Greek", "Greek"],
  ["Armenian", "Armenian"],
  ["Georgian", "Georgian"],
  ["Ethiopic", "Ethiopic"],
  ["Tibetan", "Tibetan"],
  ["Mongolian", "Mongolian"],
  ["Syriac", "Syriac"],
  ["Thaana", "Thaana"],
  ["Nko", "Nko"],
  ["Tifinagh", "Tifinagh"],
]);

const LETTERS = /\p{L}/gu;
const LATIN_LETTERS = /\p{Script=Latin}/gu;

const LATIN_TRANSLITERATION_MARKERS = Object.freeze({
  Kannada: new Set([
    "ivattu", "ivattina", "indina", "nimage", "nimge", "nimma", "namma", "nanage", "nange", "nanna", "nanu", "naanu", "neevu", "nivu",
    "hege", "yaake", "yenu", "enu", "suddi", "suddigalu", "helri", "heli",
    "maadi", "beku", "illa", "barutte", "aagide", "agide", "aagalla",
    "madona", "madbeku", "bekagide", "yaavudu", "yavudu", "andre", "haudu", "banni",
    "kodi", "kodri", "chennagide", "mattu",
  ]),
  Hindi: new Set([
    "aaj", "kal", "kya", "kaise", "kaisa", "kaisi", "kyun", "mujhe",
    "chahiye", "batao", "bataiye", "samjhao", "samjhaiye", "nahi", "nahin",
    "mera", "meri", "aap", "tum", "hum", "bahut", "accha", "achha",
    "theek", "khabar", "khabrein", "samachar", "taaza", "taza",
  ]),
});

function getLatinTransliterationGuidance(message, letters) {
  const latinLetters = (message.match(LATIN_LETTERS) || []).length;
  if (latinLetters / letters.length < 0.7) return "";

  const words = new Set(message.toLowerCase().match(/[a-z]+/g) || []);
  const scores = Object.entries(LATIN_TRANSLITERATION_MARKERS).map(([language, markers]) => ({
    language,
    score: [...markers].filter((word) => words.has(word)).length,
  })).sort((a, b) => b.score - a.score);

  const [dominant, runnerUp] = scores;
  if (!dominant || dominant.score < 2 || (runnerUp && runnerUp.score >= 2 && dominant.score === runnerUp.score)) return "";

  return [
    "The current user message is written in " + dominant.language + " using Latin transliteration.",
    "Reply naturally in " + dominant.language + " using Latin transliteration, preserving the user's chosen script.",
    "Do not switch to the native writing system or English unless the user asks.",
    "Keep useful technical terms and names as the user wrote them.",
    "If the language remains genuinely ambiguous, ask one brief clarification instead of guessing.",
  ].join(" ");
}

/**
 * Return a lightweight language/script instruction for multilingual replies.
 * Native scripts are identified by writing system; selected Latin transliterations
 * use conservative multi-marker detection to avoid guessing from one borrowed word.
 */
export function getLanguageGuidance(message) {
  if (typeof message !== "string" || !message.trim()) return "";

  const letters = message.match(LETTERS) || [];
  if (letters.length < 2) return "";

  const counts = SCRIPT_LABELS.map(([script, label]) => {
    const pattern = new RegExp("\\p{Script=" + script + "}", "gu");
    return { script, label, count: (message.match(pattern) || []).length };
  }).filter((entry) => entry.count > 0);

  if (!counts.length) return getLatinTransliterationGuidance(message, letters);
  counts.sort((a, b) => b.count - a.count);
  const dominant = counts[0];
  if (dominant.count < 2 || dominant.count / letters.length < 0.25) return "";

  return [
    "The current user message contains substantial " + dominant.label + " script text.",
    "Reply naturally in the same language the user is using and preserve the script they chose.",
    "Do not transliterate, switch to English, or assume a specific language solely from its writing system; some scripts are shared by multiple languages.",
    "If the message mixes languages, follow its dominant natural language and retain useful technical terms as the user wrote them.",
    "If the language is genuinely ambiguous, ask one brief clarification instead of guessing.",
  ].join(" ");
}

export const SUPPORTED_SCRIPT_LABELS = Object.freeze(SCRIPT_LABELS.map(([, label]) => label));
