export function createQuizAttemptOutcome({ questionIndex, optionIndex, correctIndex, attempt } = {}) {
  if (!Number.isInteger(questionIndex) || questionIndex < 0 ||
      !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3 ||
      !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3 ||
      !Number.isInteger(attempt) || attempt < 1) return null;

  const correct = optionIndex === correctIndex;
  return Object.freeze({
    conceptId: "question-" + (questionIndex + 1),
    correct,
    misconceptionId: correct ? null : "question-" + (questionIndex + 1) + "-choice-" + optionIndex,
    attempt: Math.min(attempt, 10),
    // The quiz reveals the hint immediately after every incorrect answer.
    // Record the learner-visible hint exposure on that same attempt.
    hintUsed: !correct,
  });
}
