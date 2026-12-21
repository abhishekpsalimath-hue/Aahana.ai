import { validateQuizPack } from "./quiz-bank-policy.mjs";

function extractCandidate(content) {
  const cleaned = content.trim().replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  const start = cleaned.indexOf("{");
  if (start < 0) return null;
  const end = cleaned.lastIndexOf("}");
  return end >= start ? cleaned.slice(start, end + 1) : cleaned.slice(start);
}

/**
 * Classify model output before it reaches the interactive Student Mode quiz.
 * Only a fully parsed and schema-valid Aahana quiz is eligible for playback.
 */
export function inspectQuizPayload(content) {
  if (typeof content !== "string" || !content.trim()) return { kind: "text", quiz: null };
  const candidate = extractCandidate(content);
  if (!candidate) return { kind: "text", quiz: null };
  const quizLike = /"questions"\s*:/i.test(candidate) || /"type"\s*:\s*"aahana_quiz_v1"/i.test(candidate);
  if (!quizLike) return { kind: "text", quiz: null };
  try {
    const parsed = JSON.parse(candidate);
    const quiz = validateQuizPack(parsed);
    return quiz ? { kind: "valid", quiz } : { kind: "invalid", quiz: null };
  } catch {
    return { kind: "invalid", quiz: null };
  }
}
