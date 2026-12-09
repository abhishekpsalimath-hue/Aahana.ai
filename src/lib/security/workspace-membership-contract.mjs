const MEMBERSHIP_KEYS = new Set(["membershipId", "userId", "tenantId", "role", "status"]);
const INPUT_KEYS = new Set(["authenticatedUserId", "membership"]);
const ROLES = new Set(["owner", "admin", "operator", "analyst", "viewer"]);
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u;

function readOwnDataRecord(value, allowedKeys) {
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

/**
 * Validates a membership row obtained by a trusted server-side membership
 * resolver against the subject from the verified authentication session.
 *
 * This function does not fetch membership, establish trust in a database
 * response, or authorize an action. Callers must resolve membership on the
 * server, then enforce workspace-access-policy for every requested action.
 */
export function validateWorkspaceMembership(input = {}) {
  const values = readOwnDataRecord(input, INPUT_KEYS);
  if (!values || typeof values.authenticatedUserId !== "string" ||
      !SAFE_ID.test(values.authenticatedUserId)) {
    return { valid: false, membership: null, reason: "Verified session subject is missing or invalid." };
  }
  const membership = readOwnDataRecord(values.membership, MEMBERSHIP_KEYS);
  if (!membership ||
      ![membership.membershipId, membership.userId, membership.tenantId].every(
        (value) => typeof value === "string" && SAFE_ID.test(value)
      ) ||
      membership.userId !== values.authenticatedUserId ||
      !ROLES.has(membership.role) ||
      membership.status !== "active") {
    return { valid: false, membership: null, reason: "No active, matching workspace membership was verified." };
  }
  return {
    valid: true,
    membership: Object.freeze({
      membershipId: membership.membershipId,
      userId: membership.userId,
      tenantId: membership.tenantId,
      role: membership.role,
    }),
    reason: "Active membership shape and authenticated subject match; action authorization is still required.",
  };
}
