import { learningCategories } from "./learning-catalog.js";

const gradeBandIds = new Set(["early-years", "primary", "middle", "secondary", "higher-secondary", "college", "postgraduate", "professional", "adult", "not-sure"]);
const curriculumOptions = new Set(["Not specified", "CBSE", "ICSE", "Karnataka State Board", "Other Indian State Board", "Cambridge International", "International Baccalaureate (IB)", "England National Curriculum", "US Common Core", "Other / help me choose"]);
const learningModeIds = new Set(["story", "visual", "play", "adventure", "talk", "experiment"]);

export function validateLearningProfile(rawProfile) {
  if (!rawProfile || typeof rawProfile !== "object" || Array.isArray(rawProfile)) return null;
  const subject = typeof rawProfile.subject === "string" ? rawProfile.subject : "";
  const matchingCategories = learningCategories.filter((item) => item.subjects.includes(subject));
  const selectedCategory = typeof rawProfile.category === "string"
    ? matchingCategories.find((item) => item.name === rawProfile.category)
    : null;
  const matchedCategory = selectedCategory || (matchingCategories.length === 1 ? matchingCategories[0] : null);
  if (!matchedCategory) return null;

  return {
    category: matchedCategory.name,
    subject,
    gradeBand: gradeBandIds.has(rawProfile.gradeBand) ? rawProfile.gradeBand : "not-sure",
    schoolGrade: typeof rawProfile.schoolGrade === "string" && /^[\p{L}\p{N} .-]{0,24}$/u.test(rawProfile.schoolGrade.trim()) ? rawProfile.schoolGrade.trim() : "",
    curriculum: curriculumOptions.has(rawProfile.curriculum) ? rawProfile.curriculum : "Not specified",
    language: typeof rawProfile.language === "string" && /^[\p{L}\p{N} .,'-]{1,35}$/u.test(rawProfile.language.trim()) ? rawProfile.language.trim() : "Use my language",
    learningMode: learningModeIds.has(rawProfile.learningMode) ? rawProfile.learningMode : "adventure",
  };
}

/**
 * Restore a saved subject/category selection without relying on catalogue order.
 * Ambiguous subjects must remain unselected unless a saved or current category
 * explicitly identifies one of their canonical catalogue memberships.
 */
export function resolveLearningResumeSelection(subject, savedCategory, currentCategory) {
  if (typeof subject !== "string" || !subject) {
    return { subject: "", category: "Explore anything" };
  }
  const matchingCategories = learningCategories.filter((item) => item.subjects.includes(subject));
  const savedMatch = matchingCategories.find((item) => item.name === savedCategory);
  const currentMatch = matchingCategories.find((item) => item.name === currentCategory);
  const resolvedCategory = savedMatch || currentMatch || (matchingCategories.length === 1 ? matchingCategories[0] : null);
  if (!resolvedCategory) return { subject: "", category: "Explore anything" };
  return { subject, category: resolvedCategory.name };
}
