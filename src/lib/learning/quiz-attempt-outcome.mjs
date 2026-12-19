/**
 * Build a compact learning outcome from one quiz response.
 * An incorrect first response immediately reveals the explanatory hint in the
 * current Student Mode flow, so hintUsed is true on that first incorrect try.
 */
export function createQuizAttemptOutcome({ questionIndex, optionIndex, correctIndex, attempt } = {}) {
  if (!Number.isInteger(questionIndex) || questionIndex < 0 ||
      !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3 ||
      !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3 ||
      !Number.isInteger(attempt) || attempt < 1) {
    return null;
  }

  const correct = optionIndex === correctIndex;
  const conceptId = `question-${questionIndex + 1}`;
  return Object.freeze({
    conceptId,
    correct,
    misconceptionId: correct ? null : `${conceptId}-choice-${optionIndex}`,
    attempt: Math.min(attempt, 10),
    hintUsed: !correct,
  });
}
