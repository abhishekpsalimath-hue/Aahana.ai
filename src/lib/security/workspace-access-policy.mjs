const ROLE_PERMISSIONS = Object.freeze({
  owner: new Set(["workspace.read", "members.manage", "integrations.manage", "workflows.manage", "security.read", "security.manage", "data.export"]),
  admin: new Set(["workspace.read", "members.manage", "integrations.manage", "workflows.manage", "security.read", "security.manage"]),
  operator: new Set(["workspace.read", "workflows.manage", "security.read"]),
  analyst: new Set(["workspace.read", "workflows.read", "security.read"]),
  viewer: new Set(["workspace.read", "workflows.read"]),
});
const SENSITIVE = new Set(["members.manage", "integrations.manage", "security.manage", "data.export"]);

export function authorizeWorkspaceAction({ actorTenantId, resourceTenantId, role, permission, mfaVerified = false, humanApproval = false } = {}) {
  if (typeof actorTenantId !== "string" || !actorTenantId || actorTenantId !== resourceTenantId) {
    return { allowed: false, reason: "Tenant boundary mismatch; access denied." };
  }
  if (!Object.hasOwn(ROLE_PERMISSIONS, role) || typeof permission !== "string" ||
      !ROLE_PERMISSIONS[role].has(permission)) {
    return { allowed: false, reason: "Role does not grant the requested permission." };
  }
  if (SENSITIVE.has(permission) && mfaVerified !== true) {
    return { allowed: false, reason: "Step-up MFA is required for this sensitive action." };
  }
  if (permission === "data.export" && humanApproval !== true) {
    return { allowed: false, reason: "Human approval is required before data export." };
  }
  return { allowed: true, reason: "Policy decision passed; enforce this check again on the server for every request." };
}

export const WORKSPACE_ROLES = Object.freeze(Object.keys(ROLE_PERMISSIONS));
