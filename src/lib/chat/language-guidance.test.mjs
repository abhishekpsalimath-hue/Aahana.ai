import test from "node:test";
import assert from "node:assert/strict";
import { getLanguageGuidance, SUPPORTED_SCRIPT_LABELS } from "./language-guidance.mjs";

test("returns no extra instruction for empty text or ordinary Latin-script text", () => {
  assert.equal(getLanguageGuidance(""), "");
  assert.equal(getLanguageGuidance("Hello, can you help me?"), "");
  assert.equal(getLanguageGuidance(null), "");
});

test("recognizes Kannada and tells the assistant to preserve the user's language and script", () => {
  const guidance = getLanguageGuidance("ನಮಸ್ಕಾರ, ನನಗೆ ಸಹಾಯ ಮಾಡುತ್ತೀರಾ?");
  assert.match(guidance, /Kannada script/);
  assert.match(guidance, /preserve the script/);
  assert.match(guidance, /Do not transliterate/);
});

test("recognizes other Indian scripts without guessing a specific language", () => {
  assert.match(getLanguageGuidance("வணக்கம், எனக்கு உதவி செய்யுங்கள்"), /Tamil script/);
  assert.match(getLanguageGuidance("తెలుగు భాషలో సమాధానం ఇవ్వండి"), /Telugu script/);
  assert.match(getLanguageGuidance("मराठीमध्ये उत्तर द्या"), /Devanagari script/);
  assert.match(getLanguageGuidance("മലയാളത്തിൽ മറുപടി നൽകൂ"), /Malayalam script/);
});

test("recognizes international writing systems", () => {
  assert.match(getLanguageGuidance("안녕하세요, 도와주세요"), /Hangul script/);
  assert.match(getLanguageGuidance("こんにちは、手伝ってください"), /Hiragana script/);
  assert.match(getLanguageGuidance("مرحبا، ساعدني من فضلك"), /Arabic-derived script/);
});

test("recognizes additional African, Central Asian, and regional scripts", () => {
  assert.match(getLanguageGuidance("ሰላም እንዴት ነህ"), /Ethiopic script/);
  assert.match(getLanguageGuidance("བཀྲ་ཤིས་བདེ་ལེགས"), /Tibetan script/);
  assert.match(getLanguageGuidance("ᠰᠠᠶᠢᠨ ᠪᠠᠢᠨᠠ"), /Mongolian script/);
  assert.match(getLanguageGuidance("ܫܠܡܐ ܥܠܝܟ"), /Syriac script/);
  assert.match(getLanguageGuidance("އައްސަލާމު ޢަލިކުމް"), /Thaana script/);
  assert.match(getLanguageGuidance("ߊ߬ߟߎ߫ ߣߌ߫ ߛߊ߲߬ߓߊ߬"), /Nko script/);
  assert.match(getLanguageGuidance("ⴰⵣⵓⵍ ⴰⵎⴻⴽⵜⵉ"), /Tifinagh script/);
});

test("handles mixed-script text and avoids overclaiming language identity", () => {
  const guidance = getLanguageGuidance("ನನಗೆ help ಬೇಕು");
  assert.match(guidance, /Kannada script/);
  assert.match(guidance, /assume a specific language solely/);
  assert.ok(SUPPORTED_SCRIPT_LABELS.includes("Gurmukhi"));
});

test("every supported script label has a representative recognition example", () => {
  const samples = [
    ["Kannada", "ನಮಸ್ಕಾರ ಎಲ್ಲರಿಗೂ"],
    ["Tamil", "வணக்கம் நண்பர்களே"],
    ["Telugu", "తెలుగు భాష"],
    ["Malayalam", "മലയാളം ഭാഷ"],
    ["Bengali", "বাংলা ভাষা"],
    ["Gujarati", "ગુજરાતી ભાષા"],
    ["Gurmukhi", "ਪੰਜਾਬੀ ਭਾਸ਼ਾ"],
    ["Devanagari", "हिन्दी भाषा"],
    ["Arabic-derived", "مرحبا بالعالم"],
    ["Hebrew", "שלום עולם"],
    ["Thai", "สวัสดีครับ"],
    ["Lao", "ສະບາຍດີ ໂລກ"],
    ["Myanmar", "မင်္ဂလာပါ ကမ္ဘာ"],
    ["Sinhala", "ආයුබෝවන් ලෝකය"],
    ["Khmer", "សួស្តី ពិភពលោក"],
    ["Hangul", "안녕하세요 세계"],
    ["Hiragana", "こんにちは せかい"],
    ["Katakana", "コンニチハ セカイ"],
    ["Han", "你好 世界"],
    ["Cyrillic", "Привет мир"],
    ["Greek", "Γειά σου κόσμε"],
    ["Armenian", "Բարև աշխարհ"],
    ["Georgian", "გამარჯობა მსოფლიო"],
    ["Ethiopic", "ሰላም ዓለም"],
    ["Tibetan", "བཀྲ་ཤིས་བདེ་ལེགས"],
    ["Mongolian", "ᠰᠠᠶᠢᠨ ᠪᠠᠢᠨᠠ"],
    ["Syriac", "ܫܠܡܐ ܥܠܡܐ"],
    ["Thaana", "އައްސަލާމު ދުނިޔެ"],
    ["Nko", "ߊ߬ߟߎ߫ ߣߌ߫ ߛߊ߲߬ߓߊ߬"],
    ["Tifinagh", "ⴰⵣⵓⵍ ⴰⵎⴰⵣⵉⵖ"],
  ];

  assert.equal(samples.length, SUPPORTED_SCRIPT_LABELS.length);
  for (const [label, sample] of samples) {
    assert.ok(SUPPORTED_SCRIPT_LABELS.includes(label), label);
    assert.match(getLanguageGuidance(sample), new RegExp(label + " script"), label);
  }
});

test("short fragments, transliteration, and Latin-only code do not trigger script switching", () => {
  for (const sample of [
    "ನ",
    "namaskara, hegiddira",
    "const userName = getUserProfile();",
    "ನಮಸ್ಕಾರ hello",
  ]) {
    assert.equal(getLanguageGuidance(sample), "", sample);
  }
});
