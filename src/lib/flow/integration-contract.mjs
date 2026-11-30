const PROVIDER_SCOPES = Object.freeze({
  email: new Set(["email.read", "email.draft", "email.send"]),
  spreadsheets: new Set(["sheets.read", "sheets.write"]),
  storage: new Set(["files.read", "files.write"]),
  webhook: new Set(["webhook.invoke"]),
});
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const TRUSTED_CONNECTIONS = new WeakSet();

function sealConnection(fields) {
  const connection = Object.freeze({
    ...fields,
    scopes: Object.freeze([...fields.scopes]),
  });
  TRUSTED_CONNECTIONS.add(connection);
  return connection;
}

function validIsoTimestamp(value) {
  if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === new Date(value).toISOString();
}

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
    connection: sealConnection({
      provider, tenantId, connectionId, approvedBy,
      scopes,
      secretReference,
      status: "pending-provider-consent",
      credentialsReturnedToClient: false,
      providerAccountRef: null,
      consentedAt: null,
      revokedAt: null,
    }),
  };
}

/**
 * Advance a grant only after the server-side OAuth callback has validated
 * state, issuer, tenant binding, requested scopes and provider response.
 * This pure contract records that verified outcome; it does not perform OAuth.
 */
export function transitionIntegrationGrant(connection, action, evidence = {}) {
  if (!connection || typeof connection !== "object" || !TRUSTED_CONNECTIONS.has(connection)) {
    return { ok: false, connection: null, reason: "Integration grant is not a trusted contract snapshot." };
  }
  if (action === "activate") {
    if (connection.status !== "pending-provider-consent" ||
        evidence.tenantId !== connection.tenantId ||
        evidence.providerConsentVerified !== true ||
        typeof evidence.providerAccountRef !== "string" ||
        !SAFE_ID.test(evidence.providerAccountRef) ||
        !validIsoTimestamp(evidence.consentedAt)) {
      return { ok: false, connection, reason: "Verified, tenant-bound provider consent evidence is required." };
    }
    return {
      ok: true,
      connection: sealConnection({
        ...connection,
        status: "active",
        providerAccountRef: evidence.providerAccountRef,
        consentedAt: new Date(evidence.consentedAt).toISOString(),
      }),
      reason: "Grant activated from verified provider-consent evidence.",
    };
  }
  if (action === "revoke") {
    if (connection.status !== "active" ||
        evidence.tenantId !== connection.tenantId ||
        typeof evidence.revokedBy !== "string" ||
        !SAFE_ID.test(evidence.revokedBy) ||
        !validIsoTimestamp(evidence.revokedAt)) {
      return { ok: false, connection, reason: "A tenant-bound revocation actor and valid timestamp are required." };
    }
    return {
      ok: true,
      connection: sealConnection({
        ...connection,
        status: "revoked",
        revokedBy: evidence.revokedBy,
        revokedAt: new Date(evidence.revokedAt).toISOString(),
      }),
      reason: "Integration grant revoked.",
    };
  }
  return { ok: false, connection, reason: "Unsupported integration grant transition." };
}

export function isIntegrationActionAllowed(connection, { tenantId, requiredScope } = {}) {
  if (!connection || typeof connection !== "object" || !TRUSTED_CONNECTIONS.has(connection)) {
    return { allowed: false, reason: "Integration grant is not a trusted contract snapshot." };
  }
  if (connection.status !== "active") return { allowed: false, reason: "Integration is not active." };
  if (connection.tenantId !== tenantId) return { allowed: false, reason: "Cross-tenant integration access is denied." };
  if (typeof requiredScope !== "string" || !connection.scopes.includes(requiredScope)) {
    return { allowed: false, reason: "The connection does not grant the required scope." };
  }
  return { allowed: true, reason: "Contract state, tenant and scope match; provider-side authorization must still be checked." };
}

export const INTEGRATION_PROVIDERS = Object.freeze(Object.keys(PROVIDER_SCOPES));
