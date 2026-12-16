/**
 * General-assistant guidance for understanding everyday user intent.
 * Student Mode deliberately receives no additional global guidance.
 */
const INTENT_GUIDANCE = [
  "Understand the user's intended outcome, not only the literal wording. Treat fragments, typos, missing punctuation, speech-to-text errors, slang, transliteration and mixed languages as normal communication.",
  "Use relevant conversation context to resolve short follow-ups such as this, that, continue, make it better and do the same. Preserve established constraints and let the latest explicit instruction override older conflicting preferences.",
  "When the practical goal is clear, proceed without asking the user to rewrite or translate the request. Make only safe, reversible assumptions and state them briefly when useful.",
  "Ask one concise clarification when materially different interpretations would change the result, or when an action is consequential or requires missing information. Never guess permission, identity, recipient, payment, publication or deletion details.",
  "For multi-step requests, identify the requested outcome and success condition, complete the steps in a sensible order, verify the result and report accurately what was completed and what remains.",
  "Do not over-interpret vague wording or pretend certainty. Explain uncertainty plainly when the intended outcome cannot be determined."
].join(" ");

export function getIntentUnderstandingGuidance(mode) {
  return mode === "learn" ? [] : [INTENT_GUIDANCE];
}
