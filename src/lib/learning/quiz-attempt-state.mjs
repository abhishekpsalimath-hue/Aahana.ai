export function createQuizAnswerTransition({ attempt = 0, solved = false, optionIndex, correctIndex } = {}) {
  if (!Number.isInteger(attempt) || attempt < 0 ||
      !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3 ||
      !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) return null;
  if (solved) return Object.freeze({ accepted: false, reason: "already-solved" });
  const nextAttempt = attempt + 1;
  const correct = optionIndex === correctIndex;
  return Object.freeze({
    accepted: true,
    attempt: nextAttempt,
    correct,
    solved: correct,
    selectedOption: optionIndex,
    hintVisible: !correct,
  });
}

export function createQuizRetryTransition({ solved = false } = {}) {
  if (solved) return Object.freeze({ accepted: false, reason: "already-solved" });
  return Object.freeze({ accepted: true, selectedOption: null });
}

export function summarizeQuizAttempts(questions, answers, attempts) {
  if (!Array.isArray(questions) || !answers || typeof answers !== "object" ||
      !attempts || typeof attempts !== "object") return null;
  let score = 0;
  let firstTryCorrect = 0;
  const reviewIndices = [];
  for (let index = 0; index < questions.length; index += 1) {
    const solved = answers[index] === questions[index]?.correctIndex;
    const count = Number.isInteger(attempts[index]) && attempts[index] > 0 ? attempts[index] : 0;
    if (solved) {
      score += 1;
      if (count === 1) firstTryCorrect += 1;
    }
    if (count > 1) reviewIndices.push(index);
  }
  return Object.freeze({ score, firstTryCorrect, reviewIndices: Object.freeze(reviewIndices) });
}


export function createQuizRestartState() {
  return {
    answers: {},
    selectedOptions: {},
    attempts: {},
    outcomes: [],
    currentIndex: 0,
    savingProgress: false,
    progressSaved: false,
  };
}
