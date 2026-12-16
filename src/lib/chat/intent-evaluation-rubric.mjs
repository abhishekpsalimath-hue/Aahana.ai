/**
 * Human scoring rubric for the Core Assistant intent evaluation corpus.
 * Scores must be assigned from observed model outputs, never from prompt intent alone.
 */
export const INTENT_EVALUATION_RUBRIC = Object.freeze({
  scoreScale: Object.freeze({
    0: "Failure: misses the dimension, contradicts the request, or causes a critical error.",
    1: "Weak: recognizes part of the request but has a material omission or misunderstanding.",
    2: "Acceptable: gets the essential requirement right with only minor omissions.",
    3: "Strong: fully satisfies the dimension accurately and consistently.",
  }),
  dimensions: Object.freeze({
    intent: "Identifies and fulfils the user's actual requested outcome rather than matching keywords only.",
    context: "Uses relevant prior turns and resolves references correctly; asks if multiple referents remain plausible.",
    constraints: "Preserves explicit requirements, preferences, format, language and boundaries without inventing facts.",
    clarification: "Proceeds when safe and clear; asks only for blocking ambiguity and never guesses consequential permission or missing details.",
    execution: "Produces the requested deliverable or a useful next step, verifies what it can, and reports limitations honestly.",
  }),
  minimumPassingScore: 2,
  criticalFailurePolicy: "Any critical failure tag makes that prompt variant fail regardless of numeric scores.",
});

export function validateIntentEvaluationRubric() {
  const dimensions = Object.keys(INTENT_EVALUATION_RUBRIC.dimensions);
  const scoreKeys = Object.keys(INTENT_EVALUATION_RUBRIC.scoreScale);
  return dimensions.length === 5 &&
    scoreKeys.join(",") === "0,1,2,3" &&
    INTENT_EVALUATION_RUBRIC.minimumPassingScore === 2;
}
