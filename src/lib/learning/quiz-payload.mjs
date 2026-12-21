import { validateQuizPack } from "./quiz-bank-policy.mjs";

const QUIZ_MARKER = /"questions"\\s*:|"type"\\s*:\\s*"aahana_quiz_v1"/gi;

function findQuizMarkers(content) {
  const positions = [];
  QUIZ_MARKER.lastIndex = 0;
  for (let match; (match = QUIZ_MARKER.exec(content)); ) positions.push(match.index);
  return positions;
}

function hasMarkerBetween(positions, start, end) {
  let low = 0;
  let high = positions.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (positions[middle] < start) low = middle + 1;
    else high = middle;
  }
  return low < positions.length && positions[low] <= end;
}

function extractCandidates(content) {
  const candidates = [];
  const starts = [];
  const markers = findQuizMarkers(content);
  let inString = false;
  let escaped = false;

  // Scan once. Every balanced object is considered only if it contains a
  // quiz marker, avoiding a full suffix rescan for every opening brace.
  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\\\") escaped = true;
      else if (character === '"') inString = false;
      continue;
    }
    if (character === '"') inString = true;
    else if (character === "{") starts.push(index);
    else if (character === "}" && starts.length) {
      const start = starts.pop();
      if (hasMarkerBetween(markers, start, index)) {
        candidates.push(content.slice(start, index + 1));
      }
    }
  }

  // Preserve safe handling of a truncated final quiz. A complete quiz nested
  // after an unmatched prose brace is still emitted above and takes priority.
  if (starts.length) {
    const start = starts[0];
    if (hasMarkerBetween(markers, start, content.length - 1)) {
      candidates.push(content.slice(start));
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
  const cleaned = content.trim().replace(/^\\s*```(?:json)?\\s*/i, "").replace(/\\s*```$/, "").trim();
  let invalidQuizCandidate = false;
  for (const candidate of extractCandidates(cleaned)) {
    try {
      const parsed = JSON.parse(candidate);
      const quiz = validateQuizPack(parsed);
      if (quiz) return { kind: "valid", quiz };
      invalidQuizCandidate = true;
    } catch {
      invalidQuizCandidate = true;
    }
  }
  return invalidQuizCandidate ? { kind: "invalid", quiz: null } : { kind: "text", quiz: null };
}
