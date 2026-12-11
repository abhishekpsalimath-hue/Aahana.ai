import { learningCategories } from "./learning-catalog.js";

const gradeBandIds = new Set(["early-years", "primary", "middle", "secondary", "higher-secondary", "college", "postgraduate", "professional", "adult", "not-sure"]);
const curriculumOptions = new Set(["Not specified", "CBSE", "ICSE", "Karnataka State Board", "Other Indian State Board", "Cambridge International", "International Baccalaureate (IB)", "England National Curriculum", "US Common Core", "Other / help me choose"]);
const learningModeIds = new Set(["story", "visual", "play", "adventure", "talk", "experiment"]);

export function validateLearningProfile(rawProfile) {
  if (!rawProfile || typeof rawProfile !== "object" || Array.isArray(rawProfile)) return null;
  const subject = typeof rawProfile.subject === "string" ? rawProfile.subject : "";
  const matchedCategory = learningCategories.find((item) => item.subjects.includes(subject));
  if (!matchedCategory) return null;

  return {
    category: matchedCategory.name,
    subject,
    gradeBand: gradeBandIds.has(rawProfile.gradeBand) ? rawProfile.gradeBand : "not-sure",
    schoolGrade: typeof rawProfile.schoolGrade === "string" && /^[\\p{L}\\p{N} .-]{0,24}$/u.test(rawProfile.schoolGrade.trim()) ? rawProfile.schoolGrade.trim() : "",
    curriculum: curriculumOptions.has(rawProfile.curriculum) ? rawProfile.curriculum : "Not specified",
    language: typeof rawProfile.language === "string" && /^[\\p{L}\\p{N} .,'-]{1,35}$/u.test(rawProfile.language.trim()) ? rawProfile.language.trim() : "Use my language",
    learningMode: learningModeIds.has(rawProfile.learningMode) ? rawProfile.learningMode : "adventure",
  };
}
