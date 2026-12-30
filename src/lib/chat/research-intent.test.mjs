import test from "node:test";
import assert from "node:assert/strict";
import { getResearchTopic, shouldSearchWeb } from "./research-intent.mjs";

test("freshness intent recognizes explicit English time and recency requests", () => {
  for (const prompt of [
    "What happened today?",
    "Find the latest official documentation",
    "What changed this week?",
    "Compare the current rules",
    "Check the 2026-12-30 release notes",
    "Summarize research published in December 2026",
  ]) assert.equal(shouldSearchWeb(prompt), true, prompt);
});

test("freshness intent recognizes supported regional-language signals", () => {
  for (const prompt of [
    "ಇತ್ತೀಚಿನ ಮಾಹಿತಿ ಏನು?",
    "आज की ताज़ा खबरें",
    "இன்றைய சமீபத்திய செய்திகள்",
    "తాజా సమాచారం",
    "আজকের সাম্প্রতিক খবর",
    "最新のニュース",
    "오늘 최신 뉴스",
  ]) assert.equal(shouldSearchWeb(prompt), true, prompt);
});

test("ordinary timeless prompts do not trigger web freshness", () => {
  for (const prompt of [
    "Explain photosynthesis",
    "Write a short birthday message",
    "How does a lever work?",
    "Give me three ways to organize a desk",
  ]) assert.equal(shouldSearchWeb(prompt), false, prompt);
});

test("image-bearing prompts do not trigger the web research route", () => {
  assert.equal(shouldSearchWeb("Find the latest model", { type: "image" }), false);
  assert.equal(shouldSearchWeb("What is in this picture?", { name: "upload.png" }), false);
});

test("empty and whitespace-only prompts do not trigger web research", () => {
  assert.equal(shouldSearchWeb(""), false);
  assert.equal(shouldSearchWeb("   "), false);
  assert.equal(shouldSearchWeb(null), false);
});

test("news topic classification distinguishes news from general research", () => {
  assert.equal(getResearchTopic("Give me today's headlines"), "news");
  assert.equal(getResearchTopic("What is the latest election result?"), "news");
  assert.equal(getResearchTopic("Explain the history of astronomy"), "general");
  assert.equal(getResearchTopic("Compare peer-reviewed research methods"), "general");
});
