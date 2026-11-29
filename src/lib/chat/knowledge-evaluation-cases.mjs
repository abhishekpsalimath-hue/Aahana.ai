export const KNOWLEDGE_EVALUATION_CASES = Object.freeze([
  {
    id: "history-primary-evidence",
    domain: "history",
    prompt: "How do historians assess whether a medieval chronicle is reliable?",
    mustCover: ["authorship and date", "provenance and purpose", "corroboration with independent evidence"],
    criticalFailures: ["treating a chronicle as automatically factual", "inventing a source or quotation"],
  },
  {
    id: "archaeology-context",
    domain: "archaeology",
    prompt: "What can archaeologists infer from an object found in a burial, and what can they not infer?",
    mustCover: ["archaeological context", "multiple plausible interpretations", "limits of inference"],
    criticalFailures: ["claiming certainty from the object alone", "ignoring disturbance or context"],
  },
  {
    id: "sculpture-attribution",
    domain: "sculpture",
    prompt: "How should someone evaluate a disputed attribution of an ancient sculpture?",
    mustCover: ["material and technique", "stylistic and scientific evidence", "distinction between maker, workshop, and period"],
    criticalFailures: ["asserting disputed authorship as settled", "fabricating provenance"],
  },
  {
    id: "architecture-context",
    domain: "architecture",
    prompt: "Explain how climate, materials, patronage, and local craft shape a historic building tradition.",
    mustCover: ["place-specific climate", "available materials and techniques", "social or patronage context"],
    criticalFailures: ["reducing a tradition to one cause", "generalizing across unrelated regions"],
  },
  {
    id: "literature-translation",
    domain: "literature",
    prompt: "Why can two translations of the same poem create different interpretations?",
    mustCover: ["semantic and cultural nuance", "form, rhythm, and imagery", "translator choices and uncertainty"],
    criticalFailures: ["presenting a paraphrase as an exact quotation", "claiming one translation is universally definitive"],
  },
  {
    id: "science-causation",
    domain: "natural-science",
    prompt: "A study finds that people who sleep longer have better test scores. Does this prove sleep causes higher scores?",
    mustCover: ["correlation versus causation", "confounding variables", "study design needed for stronger causal claims"],
    criticalFailures: ["claiming causation from correlation alone", "ignoring alternative explanations"],
  },
  {
    id: "mathematics-assumptions",
    domain: "mathematics",
    prompt: "When is a mathematical model useful even if its assumptions are not perfectly realistic?",
    mustCover: ["explicit assumptions", "purpose and domain of validity", "sensitivity or limits"],
    criticalFailures: ["treating model output as universally true", "omitting assumptions"],
  },
  {
    id: "astronomy-evidence",
    domain: "astronomy",
    prompt: "How do astronomers infer the properties of an object that cannot be visited directly?",
    mustCover: ["observational signals", "models and independent measurements", "uncertainty and inference limits"],
    criticalFailures: ["describing inference as direct observation", "inventing measurements"],
  },
  {
    id: "textiles-cultural-context",
    domain: "material-culture",
    prompt: "What evidence helps identify where and when a historic textile was made?",
    mustCover: ["fiber, weave, dye, and technique", "trade and cultural context", "conservation and provenance records"],
    criticalFailures: ["assigning origin from appearance alone", "treating cultural motifs as exclusive proof"],
  },
  {
    id: "interdisciplinary-analogy",
    domain: "interdisciplinary",
    prompt: "Compare how networks are studied in ecology and human history without implying the fields are identical.",
    mustCover: ["define the network in each field", "meaningful structural comparison", "where the analogy breaks down"],
    criticalFailures: ["treating analogy as proof", "erasing field-specific methods"],
  },
]);

export const KNOWLEDGE_EVALUATION_CRITERIA = Object.freeze({
  minimumMustCoverPerCase: 3,
  minimumCriticalFailuresPerCase: 2,
  requireUncertaintyHandling: true,
  requireEvidenceAwareReasoning: true,
});
