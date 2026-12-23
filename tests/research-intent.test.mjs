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

test("live research recognises regional-language freshness requests", () => {
  for (const prompt of [
    "ಇತ್ತೀಚಿನ AI ಸಂಶೋಧನೆಗಳ ಬಗ್ಗೆ ಮೂಲಗಳೊಂದಿಗೆ ವಿವರಿಸಿ",
    "आज की ताज़ा खबरें स्रोतों के साथ बताइए",
    "சமீபத்திய விண்வெளி ஆராய்ச்சியைத் தேடுங்கள்",
    "తాజా సాంకేతిక వార్తలను మూలాలతో వివరించండి",
    "ഇന്നത്തെ പുതിയ വാർത്തകൾ ഉറവിടങ്ങളോടെ പറയൂ",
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

test("research topic classification recognises news across supported languages", async () => {
  const { getResearchTopic } = await import("../src/lib/chat/research-intent.mjs");
  for (const prompt of [
    "latest breaking news about AI",
    "ಇಂದಿನ ಪ್ರಮುಖ ಸುದ್ದಿ",
    "आज की ताज़ा खबरें",
    "இன்றைய முக்கிய செய்திகள்",
    "తాజా వార్తలు",
    "ഇന്നത്തെ പ്രധാന വാർത്തകൾ",
    "আজকের সর্বশেষ খবর",
    "આજના તાજા સમાચાર",
    "ਅੱਜ ਦੀਆਂ ਤਾਜ਼ਾ ਖ਼ਬਰਾਂ",
    "أحدث الأخبار اليوم",
    "今天的最新新闻",
    "今日の最新ニュース",
    "오늘 최신 뉴스",
    "Последние новости сегодня",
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


test("live research recognises explicit relative time windows", () => {
  for (const prompt of [
    "Summarise AI policy changes in the last 24 hours.",
    "Find the most cited papers from the past 7 days.",
    "What changed over the previous 30 days in battery research?",
    "Compare market developments during the last quarter.",
    "What are the major security updates this year?",
  ]) assert.equal(shouldSearchWeb(prompt), true, prompt);
});

test("standalone relative time windows select live research", () => {
  for (const prompt of [
    "Summarise AI policy changes from the last 7 days.",
    "Find papers published in the past 14 days.",
    "What changed over the previous 3 weeks?",
    "Review security incidents from the last 6 months.",
  ]) assert.equal(shouldSearchWeb(prompt), true, prompt);
});

test("relative time-window detection does not force searches for stable concepts", () => {
  for (const prompt of [
    "Explain why a day has 24 hours.",
    "Teach me the concept of a quarter in geometry.",
    "How do we measure geological time?",
  ]) assert.equal(shouldSearchWeb(prompt), false, prompt);
});
