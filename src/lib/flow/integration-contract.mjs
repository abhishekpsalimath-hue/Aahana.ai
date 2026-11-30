const PROVIDER_SCOPES = Object.freeze({
  email: new Set(["email.read", "email.draft", "email.send"]),
  spreadsheets: new Set(["sheets.read", "sheets.write"]),
  storage: new Set(["files.read", "files.write"]),
  webhook: new Set(["webhook.invoke"]),
});
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export function validateIntegrationGrant({ provider, tenantId, connectionId, scopes, approvedBy, secretReference } = {}) {
  if (!Object.hasOwn(PROVIDER_SCOPES, provider)) {
    return { valid: false, errors: ["Provider is not in the approved integration catalogue."] };
  }
  const errors = [];
  for (const [name, value] of [["tenant", tenantId], ["connection", connectionId], ["approver", approvedBy]]) {
    if (typeof value !== "string" || !SAFE_ID.test(value)) errors.push("A valid " + name + " identifier is required.");
  }
  if (!Array.isArray(scopes) || scopes.length === 0 || scopes.length > 8 ||
      scopes.some((scope) => typeof scope !== "string" || !PROVIDER_SCOPES[provider].has(scope)) ||
      new Set(scopes).size !== scopes.length) {
    errors.push("Requested scopes must be unique, non-empty and explicitly allowlisted for this provider.");
  }
  if (typeof secretReference !== "string" || !/^vault:[a-zA-Z0-9/_-]{1,160}$/.test(secretReference)) {
    errors.push("Credentials must be represented by a server-side vault reference, never a raw secret.");
  }
  if (errors.length) return { valid: false, errors };
  return {
    valid: true,
    connection: Object.freeze({
      provider, tenantId, connectionId, approvedBy,
      scopes: Object.freeze([...scopes]),
      secretReference,
      status: "pending-provider-consent",
      credentialsReturnedToClient: false,
    }),
  };
}

export function isIntegrationActionAllowed(connection, { tenantId, requiredScope } = {}) {
  if (!connection || connection.status !== "active") return { allowed: false, reason: "Integration is not active." };
  if (connection.tenantId !== tenantId) return { allowed: false, reason: "Cross-tenant integration access is denied." };
  if (typeof requiredScope !== "string" || !connection.scopes.includes(requiredScope)) {
    return { allowed: false, reason: "The connection does not grant the required scope." };
  }
  return { allowed: true, reason: "Scope and tenant match; provider-side authorization must still be checked." };
}

export const INTEGRATION_PROVIDERS = Object.freeze(Object.keys(PROVIDER_SCOPES));
