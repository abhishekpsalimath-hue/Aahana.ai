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

test("recognizes Odia script without assuming a different Indic language", () => {
  const guidance = getLanguageGuidance("ଓଡ଼ିଆ ଭାଷାରେ ଉତ୍ତର ଦିଅନ୍ତୁ");
  assert.match(guidance, /Odia script/);
  assert.match(guidance, /preserve the script/);
  assert.ok(SUPPORTED_SCRIPT_LABELS.includes("Odia"));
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


test("recognizes Kannada written in Latin transliteration and preserves that script", () => {
  const guidance = getLanguageGuidance("ivattina AI updates mattu recent developments heli");
  assert.match(guidance, /Kannada using Latin transliteration/);
  assert.match(guidance, /using Latin transliteration, preserving the user's chosen script/);
  assert.match(guidance, /Do not switch to the native writing system or English/);
});

test("recognizes Hindi written in Latin transliteration and preserves that script", () => {
  const guidance = getLanguageGuidance("aaj ki taaza khabrein sources ke saath bataiye");
  assert.match(guidance, /Hindi using Latin transliteration/);
  assert.match(guidance, /preserving the user's chosen script/);
});

test("does not guess a transliterated language from one borrowed or ambiguous word", () => {
  assert.equal(getLanguageGuidance("Explain what ivattu means in English"), "");
  assert.equal(getLanguageGuidance("Can you explain the word kya?"), "");
  assert.equal(getLanguageGuidance("I need help with my project today"), "");
});

test("does not guess when Kannada and Hindi transliteration markers are tied", () => {
  assert.equal(getLanguageGuidance("aaj kya ivattu hege"), "");
});
