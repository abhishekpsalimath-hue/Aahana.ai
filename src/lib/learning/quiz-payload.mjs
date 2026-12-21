import { validateQuizPack } from "./quiz-bank-policy.mjs";

function extractCandidates(content) {
  const candidates = [];
  for (let start = 0; start < content.length; start += 1) {
    if (content[start] !== "{") continue;
    let depth = 0;
    let inString = false;
    let escaped = false;
    let end = -1;
    for (let index = start; index < content.length; index += 1) {
      const character = content[index];
      if (inString) {
        if (escaped) escaped = false;
        else if (character === "\\\\") escaped = true;
        else if (character === '"') inString = false;
        continue;
      }
      if (character === '"') inString = true;
      else if (character === "{") depth += 1;
      else if (character === "}") {
        depth -= 1;
        if (depth === 0) {
          end = index;
          break;
        }
      }
    }
    if (end >= start) {
      candidates.push(content.slice(start, end + 1));
      start = end;
    } else {
      candidates.push(content.slice(start));
      break;
    }
  }
  return candidates;
}

/**
 * Classify model output before it reaches the interactive Student Mode quiz.
 * Only a fully parsed and schema-valid Aahana quiz is eligible for playback.
 */
export function inspectQuizPayload(content) {
  if (typeof content !== "string" || !content.trim()) return { kind: "text", quiz: null };
  const cleaned = content.trim().replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  for (const candidate of extractCandidates(cleaned)) {
    const quizLike = /"questions"\s*:/i.test(candidate) || /"type"\s*:\s*"aahana_quiz_v1"/i.test(candidate);
    if (!quizLike) continue;
    try {
      const parsed = JSON.parse(candidate);
      const quiz = validateQuizPack(parsed);
      return quiz ? { kind: "valid", quiz } : { kind: "invalid", quiz: null };
    } catch {
      return { kind: "invalid", quiz: null };
    }
  }
  return { kind: "text", quiz: null };
}
