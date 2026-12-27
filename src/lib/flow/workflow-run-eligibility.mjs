import { createDryRunPlan } from "./workflow-model.mjs";

const ROW_KEYS = new Set(["id", "workflow_key", "name", "revision", "definition"]);
const DEFINITION_KEYS = new Set(["id", "name", "steps"]);

function readOwnDataRecord(value, allowedKeys) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const fields = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !allowedKeys.has(key)) return null;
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
 * Re-check the persisted row identity before producing a dry-run plan.
 * Invalid workflow definitions still produce the normal blocked plan; rows
 * whose definition identity disagrees with persisted metadata fail closed.
 */
export function createPersistedWorkflowDryRun(row) {
  const fields = readOwnDataRecord(row, ROW_KEYS);
  if (!fields ||
      typeof fields.id !== "string" || !fields.id ||
      typeof fields.workflow_key !== "string" || !fields.workflow_key ||
      typeof fields.name !== "string" || !fields.name.trim() ||
      !Number.isSafeInteger(fields.revision) || fields.revision < 1) {
    return Object.freeze({ ok: false, code: "invalid_persisted_workflow" });
  }

  const definition = readOwnDataRecord(fields.definition, DEFINITION_KEYS);
  if (!definition ||
      typeof definition.id !== "string" ||
      typeof definition.name !== "string" ||
      definition.id !== fields.workflow_key ||
      definition.name !== fields.name) {
    return Object.freeze({ ok: false, code: "persisted_workflow_metadata_mismatch" });
  }

  return Object.freeze({
    ok: true,
    plan: createDryRunPlan(fields.definition),
  });
}
