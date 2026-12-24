import { validateWorkflow } from "./workflow-model.mjs";

const ROW_KEYS = Object.freeze([
  "id", "workflow_key", "name", "definition", "status", "revision", "created_at", "updated_at",
]);

function readOwnDataRecord(value) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const fields = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !ROW_KEYS.includes(key)) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      fields[key] = descriptor.value;
    }
    return fields;
  } catch {
    return null;
  }
}

/**
 * Only expose persisted workflow rows whose saved definition still satisfies
 * the same contract used for writes and dry-run planning. Invalid legacy rows
 * are counted for diagnostics but never hydrated into the interactive editor.
 */
export function filterValidSavedWorkflows(rows) {
  if (!Array.isArray(rows)) return { workflows: [], invalidWorkflowCount: 0 };
  const workflows = [];
  let invalidWorkflowCount = 0;

  for (const row of rows) {
    const fields = readOwnDataRecord(row);
    if (!fields ||
        typeof fields.id !== "string" || !fields.id ||
        typeof fields.workflow_key !== "string" || !fields.workflow_key ||
        typeof fields.name !== "string" || !fields.name.trim() ||
        !Number.isSafeInteger(fields.revision) || fields.revision < 1 ||
        !fields.definition || typeof fields.definition !== "object" ||
        Array.isArray(fields.definition)) {
      invalidWorkflowCount += 1;
      continue;
    }

    const validation = validateWorkflow(fields.definition);
    if (!validation.valid ||
        fields.definition.id !== fields.workflow_key ||
        fields.definition.name !== fields.name) {
      invalidWorkflowCount += 1;
      continue;
    }

    workflows.push(Object.fromEntries(ROW_KEYS
      .filter((key) => Object.hasOwn(fields, key))
      .map((key) => [key, fields[key]])));
  }

  return { workflows, invalidWorkflowCount };
}
