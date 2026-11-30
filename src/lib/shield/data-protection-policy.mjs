const CLASSIFICATIONS = Object.freeze(["public", "internal", "confidential", "restricted"]);
const REQUIREMENTS = Object.freeze({
  public: { encryptionAtRest: false, encryptionInTransit: true, mfa: false, audit: false, approvalForExport: false },
  internal: { encryptionAtRest: true, encryptionInTransit: true, mfa: false, audit: true, approvalForExport: false },
  confidential: { encryptionAtRest: true, encryptionInTransit: true, mfa: true, audit: true, approvalForExport: true },
  restricted: { encryptionAtRest: true, encryptionInTransit: true, mfa: true, audit: true, approvalForExport: true },
});

export function getDataProtectionRequirements(classification) {
  if (!CLASSIFICATIONS.includes(classification)) {
    return { valid: false, error: "Choose a supported data classification." };
  }
  return { valid: true, classification, requirements: Object.freeze({ ...REQUIREMENTS[classification] }) };
}

export function evaluateDataAccess({ classification, action, controls = {}, humanApproval = false } = {}) {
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
