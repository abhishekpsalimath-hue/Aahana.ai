/**
 * Filter the built-in Flow starter catalogue without mutating its source list.
 * Search is local-only and never creates, saves or executes a workflow.
 */
export function filterWorkflowTemplates(templates, query = "") {
  if (!Array.isArray(templates)) return [];
  const normalized = typeof query === "string" ? query.trim().toLowerCase() : "";
  if (!normalized) return templates.slice();
  return templates.filter((template) => {
    if (!template || typeof template !== "object") return false;
    return [template.name, template.category, template.detail].some(
      (value) => typeof value === "string" && value.toLowerCase().includes(normalized),
    );
  });
}
