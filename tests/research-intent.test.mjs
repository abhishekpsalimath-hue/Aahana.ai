import test from "node:test";
import assert from "node:assert/strict";
import { shouldSearchWeb } from "../src/lib/chat/research-intent.mjs";

test("live research is selected for explicit freshness and source requests", () => {
  for (const prompt of [
    "What is the latest in battery technology?",
    "Research recent peer-reviewed studies on ocean microplastics.",
    "Find official documentation and verify the current API behaviour.",
    "Give me a deep dive with evidence and sources.",
    "What changed in November 2026?",
    "Compare current prices for these models.",
  ]) assert.equal(shouldSearchWeb(prompt), true, prompt);
});

test("live research recognises natural time references and explicit online lookup requests", () => {
  for (const prompt of [
    "What happened in the market last night?",
    "Give me this morning's technology updates.",
    "What changed over the past 24 hours?",
    "Check online whether this API version is still supported.",
    "Look this up on the internet and include source links.",
    "Find the latest product announcements from this week.",
  ]) assert.equal(shouldSearchWeb(prompt), true, prompt);
});

test("live research recognises regional-language freshness requests", () => {
  for (const prompt of [
    "ಇತ್ತೀಚಿನ AI ಸಂಶೋಧನೆಗಳ ಬಗ್ಗೆ ಮೂಲಗಳೊಂದಿಗೆ ವಿವರಿಸಿ",
    "आज की ताज़ा खबरें स्रोतों के साथ बताइए",
    "சமீபத்திய விண்வெளி ஆராய்ச்சியைத் தேடுங்கள்",
    "తాజా సాంకేతిక వార్తలను మూలాలతో వివరించండి",
    "ഇന്നത്തെ പുതിയ വാർത്തകൾ ഉറവിടങ്ങളോടെ പറയൂ",
  ]) assert.equal(shouldSearchWeb(prompt), true, prompt);
});

test("live research recognises temporal phrasing across regional languages", () => {
  for (const prompt of [
    "ನಿನ್ನೆ ನಡೆದ ಪ್ರಮುಖ ಬೆಳವಣಿಗೆಗಳನ್ನು ವಿವರಿಸಿ",
    "कल रात क्या हुआ?",
    "நேற்று நடந்த முக்கிய நிகழ்வுகள் என்ன?",
    "నిన్నటి తాజా పరిణామాలు చెప్పండి",
    "ഇന്നലെ നടന്ന പ്രധാന കാര്യങ്ങൾ എന്തൊക്കെയാണ്?",
    "গত সপ্তাহের গুরুত্বপূর্ণ খবর কী?",
    "昨晚有什么重要消息？",
    "어젯밤 주요 소식 알려줘",
    "Quelles sont les nouvelles d'hier soir ?",
    "Was ist letzte Woche passiert?",
  ]) assert.equal(shouldSearchWeb(prompt), true, prompt);
});

test("stable conceptual questions do not force a live search", () => {
  for (const prompt of [
    "Explain photosynthesis in simple words.",
    "What is a binary search tree?",
    "Teach me the basics of orbital mechanics.",
    "Write a short poem about rain.",
    "How does a transformer work?",
  ]) assert.equal(shouldSearchWeb(prompt), false, prompt);
});

test("image analysis does not accidentally invoke web research", () => {
  assert.equal(shouldSearchWeb("Identify this plant", { dataUrl: "data:image/png;base64,..." }), false);
});

test("live research recognises more international languages and scripts", () => {
  for (const prompt of [
    "আজকের সাম্প্রতিক খবর উৎসসহ বলুন",
    "આજના તાજેતરના સમાચાર સ્ત્રોતો સાથે આપો",
    "ਅੱਜ ਦੀਆਂ ਤਾਜ਼ਾ ਖ਼ਬਰਾਂ ਸਰੋਤਾਂ ਸਮੇਤ ਦੱਸੋ",
    "آج کی تازہ ترین خبریں ذرائع کے ساتھ بتائیں",
    "أحدث الأخبار اليوم مع المصادر",
    "今天的最新新闻，请附上来源",
    "今日の最新ニュースを出典付きで教えて",
    "오늘 최신 뉴스를 출처와 함께 알려줘",
    "Последние новости сегодня с источниками",
    "Dame las últimas noticias de hoy con fuentes.",
    "Donne-moi les dernières actualités avec des sources.",
    "Gib mir die neuesten Nachrichten heute mit Quellen.",
  ]) assert.equal(shouldSearchWeb(prompt), true, prompt);
});

test("research topic classification recognises news and sports outcomes", async () => {
  const { getResearchTopic } = await import("../src/lib/chat/research-intent.mjs");
  for (const prompt of [
    "latest breaking news about AI",
    "Who won last night's match?",
    "Give me the final score and standings.",
    "இன்றைய முக்கிய செய்திகள்",
    "తాజా వార్తలు",
    "Последние новости сегодня",
    "ಇಂದಿನ ಪ್ರಮುಖ ಸುದ್ದಿ",
    "आज की ताज़ा खबरें",
    "আজকের সর্বশেষ খবর",
    "આજના તાજા સમાચાર",
    "ਅੱਜ ਦੀਆਂ ਤਾਜ਼ਾ ਖ਼ਬਰਾਂ",
    "آج کی تازہ ترین خبریں",
    "أحدث الأخبار اليوم",
    "今天的最新新闻",
    "今日の最新ニュース",
    "오늘 최신 뉴스",
    "Últimas noticias de hoy",
    "Les dernières actualités",
    "Die neuesten Nachrichten",
  ]) assert.equal(getResearchTopic(prompt), "news", prompt);
  for (const prompt of [
    "Explain how photosynthesis works",
    "Explain orbital mechanics",
    "Teach me Kannada grammar",
  ]) assert.equal(getResearchTopic(prompt), "general", prompt);
});
