const ROLE_PERMISSIONS = Object.freeze({
  owner: new Set(["workspace.read", "members.manage", "integrations.manage", "workflows.manage", "security.read", "security.manage", "data.export"]),
  admin: new Set(["workspace.read", "members.manage", "integrations.manage", "workflows.manage", "security.read", "security.manage"]),
  operator: new Set(["workspace.read", "workflows.manage", "security.read"]),
  analyst: new Set(["workspace.read", "workflows.read", "security.read"]),
  viewer: new Set(["workspace.read", "workflows.read"]),
});
const SENSITIVE = new Set(["members.manage", "integrations.manage", "security.manage", "data.export"]);
const INPUT_KEYS = new Set(["actorTenantId", "resourceTenantId", "role", "permission", "mfaVerified", "humanApproval"]);

function readPolicyInput(input) {
  try {
    if (!input || typeof input !== "object" || Array.isArray(input)) return null;
    const prototype = Object.getPrototypeOf(input);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(input);
    if (keys.some((key) => typeof key !== "string" || !INPUT_KEYS.has(key))) return null;
    const values = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      values[key] = descriptor.value;
    }
    if (("mfaVerified" in values && typeof values.mfaVerified !== "boolean") ||
        ("humanApproval" in values && typeof values.humanApproval !== "boolean")) return null;
    return values;
  } catch {
    return null;
  }
}

export function authorizeWorkspaceAction(input = {}) {
  const values = readPolicyInput(input);
  if (!values) {
    return { allowed: false, reason: "Access policy input is malformed or contains unsupported fields." };
  }
  const { actorTenantId, resourceTenantId, role, permission } = values;
  const mfaVerified = values.mfaVerified === true;
  const humanApproval = values.humanApproval === true;
  if (typeof actorTenantId !== "string" || !actorTenantId || actorTenantId !== resourceTenantId) {
    return { allowed: false, reason: "Tenant boundary mismatch; access denied." };
  }
  if (!Object.hasOwn(ROLE_PERMISSIONS, role) || typeof permission !== "string" ||
      !ROLE_PERMISSIONS[role].has(permission)) {
    return { allowed: false, reason: "Role does not grant the requested permission." };
  }
  if (SENSITIVE.has(permission) && !mfaVerified) {
    return { allowed: false, reason: "Step-up MFA is required for this sensitive action." };
  }
  if (permission === "data.export" && !humanApproval) {
    return { allowed: false, reason: "Human approval is required before data export." };
  }
  return { allowed: true, reason: "Policy decision passed; enforce this check again on the server for every request." };
}

export const WORKSPACE_ROLES = Object.freeze(Object.keys(ROLE_PERMISSIONS));
