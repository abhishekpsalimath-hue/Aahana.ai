const CLASSIFICATIONS = Object.freeze(["public", "internal", "confidential", "restricted"]);
const REQUIREMENTS = Object.freeze({
  public: { encryptionAtRest: false, encryptionInTransit: true, mfa: false, audit: false, approvalForExport: false },
  internal: { encryptionAtRest: true, encryptionInTransit: true, mfa: false, audit: true, approvalForExport: false },
  confidential: { encryptionAtRest: true, encryptionInTransit: true, mfa: true, audit: true, approvalForExport: true },
  restricted: { encryptionAtRest: true, encryptionInTransit: true, mfa: true, audit: true, approvalForExport: true },
});
const INPUT_KEYS = new Set(["classification", "action", "controls", "humanApproval"]);
const CONTROL_KEYS = new Set(["encryptionAtRest", "encryptionInTransit", "mfa", "audit"]);

function readPlainData(value, allowedKeys) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== "string" || !allowedKeys.has(key))) return null;
    const result = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

export function getDataProtectionRequirements(classification) {
  if (!CLASSIFICATIONS.includes(classification)) {
    return { valid: false, error: "Choose a supported data classification." };
  }
  return { valid: true, classification, requirements: Object.freeze({ ...REQUIREMENTS[classification] }) };
}

export function evaluateDataAccess(input = {}) {
  const values = readPlainData(input, INPUT_KEYS);
  if (!values || (values.humanApproval !== undefined && typeof values.humanApproval !== "boolean")) {
    return { allowed: false, reason: "Data access policy input is malformed.", missingControls: [] };
  }
  const { classification, action, humanApproval = false } = values;
  const controls = values.controls === undefined ? Object.create(null) : readPlainData(values.controls, CONTROL_KEYS);
  if (!controls || Object.values(controls).some((value) => typeof value !== "boolean")) {
    return { allowed: false, reason: "Protection controls must be explicit boolean data fields.", missingControls: [] };
  }
  const policy = getDataProtectionRequirements(classification);
  if (!policy.valid) return { allowed: false, reason: policy.error, missingControls: [] };
  const required = policy.requirements;
  const checks = [
    ["encryptionAtRest", required.encryptionAtRest],
    ["encryptionInTransit", required.encryptionInTransit],
    ["mfa", required.mfa],
    ["audit", required.audit],
  ];
  const missingControls = checks.filter(([key, needed]) => needed && controls[key] !== true).map(([key]) => key);
  if (missingControls.length) return { allowed: false, reason: "Required protection controls are not confirmed.", missingControls };
  if (action === "export" && required.approvalForExport && humanApproval !== true) {
    return { allowed: false, reason: "A human approval is required before exporting this data.", missingControls: [] };
  }
  if (!["read", "write", "export"].includes(action)) {
    return { allowed: false, reason: "Unsupported data operation.", missingControls: [] };
  }
  return { allowed: true, reason: "Policy checks passed; server-side authorization and storage enforcement are still required.", missingControls: [] };
}

export const DATA_CLASSIFICATIONS = CLASSIFICATIONS;
