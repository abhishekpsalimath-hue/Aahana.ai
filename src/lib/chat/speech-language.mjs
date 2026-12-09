const speechScripts = [
  [/[\u0C80-\u0CFF]/gu, "kn-IN"],
  [/[\u0B80-\u0BFF]/gu, "ta-IN"],
  [/[\u0C00-\u0C7F]/gu, "te-IN"],
  [/[\u0D00-\u0D7F]/gu, "ml-IN"],
  [/[\u0D80-\u0DFF]/gu, "si-LK"],
  [/[\u0980-\u09FF]/gu, "bn-IN"],
  [/[\u0A80-\u0AFF]/gu, "gu-IN"],
  [/[\u0A00-\u0A7F]/gu, "pa-IN"],
  [/[\u0B00-\u0B7F]/gu, "or-IN"],
  [/[\u0900-\u097F]/gu, "hi-IN"],
  [/[\u0E00-\u0E7F]/gu, "th-TH"],
  [/[\u0E80-\u0EFF]/gu, "lo-LA"],
  [/[\u1000-\u109F]/gu, "my-MM"],
  [/[\u1200-\u137F]/gu, "am-ET"],
  [/[\u1780-\u17FF]/gu, "km-KH"],
  [/[\uAC00-\uD7AF]/gu, "ko-KR"],
  [/[\u3040-\u309F]/gu, "ja-JP"],
  [/[\u30A0-\u30FF]/gu, "ja-JP"],
  [/[\u4E00-\u9FFF]/gu, "zh-CN"],
  [/[\u0370-\u03FF]/gu, "el-GR"],
  [/[\u0400-\u04FF]/gu, "ru-RU"],
  [/[\u0530-\u058F]/gu, "hy-AM"],
  [/[\u10A0-\u10FF\u2D00-\u2D2F]/gu, "ka-GE"],
  [/[\u0590-\u05FF]/gu, "he-IL"],
  [/[\u0600-\u06FF]/gu, "ar-SA"],
];

function countMatches(value, pattern) {
  return [...value.matchAll(pattern)].length;
}

function countLetters(value) {
  return (value.match(/\\p{L}/gu) || []).length;
}

/** Infer a browser speech locale from the text script, with a device-locale fallback. */
export function inferSpeechLanguage(value, fallback = "en-IN") {
  const text = typeof value === "string" ? value : "";
  const safeFallback = typeof fallback === "string" && /^[a-z]{2,3}(?:-[A-Z]{2})?$/i.test(fallback)
    ? fallback
    : "en-IN";
  const totalLetters = countLetters(text);
  if (!totalLetters) return safeFallback;

  let best = { count: 0, language: safeFallback };
  for (const [pattern, language] of speechScripts) {
    const count = countMatches(text, pattern);
    if (count > best.count) best = { count, language };
  }
  // A small foreign-script fragment inside an otherwise Latin message should
  // not override the language used for speech. Require a meaningful share of
  // the message before selecting a script-derived locale.
  if (best.count > 0 && best.count / totalLetters >= 0.25) {
    // Urdu and Persian share the Arabic block; distinctive letters provide a conservative hint.
    if (/[ٹڈڑںھۓے]/u.test(text)) return "ur-PK";
    if (/[پچژگ]/u.test(text)) return "fa-IR";
    return best.language;
  }
  if (/[ăâđêôơưạ-ỹ]/iu.test(text)) return "vi-VN";
  if (/[ãõ]/iu.test(text)) return "pt-BR";
  if (/[¿¡ñáéíóú]/iu.test(text)) return "es-ES";
  if (/[ğışİç]/u.test(text)) return "tr-TR";
  if (/[äöüß]/iu.test(text)) return "de-DE";
  if (/[àâçéèêëîïôûùÿœ]/iu.test(text)) return "fr-FR";
  return safeFallback;
}
