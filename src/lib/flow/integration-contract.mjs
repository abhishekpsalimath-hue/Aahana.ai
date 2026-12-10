const PROVIDER_SCOPES = Object.freeze({
  email: new Set(["email.read", "email.draft", "email.send"]),
  spreadsheets: new Set(["sheets.read", "sheets.write"]),
  storage: new Set(["files.read", "files.write"]),
  webhook: new Set(["webhook.invoke"]),
});
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const TRUSTED_CONNECTIONS = new WeakSet();
const GRANT_INPUT_KEYS = new Set(["provider", "tenantId", "connectionId", "scopes", "approvedBy", "secretReference"]);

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

function readSafeScopes(value, provider) {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => key !== "length" && (!/^(0|[1-7])$/.test(key) || Number(key) >= value.length))) return null;
    if (value.length < 1 || value.length > 8 || keys.length !== value.length + 1) return null;
    const scopes = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      const scope = descriptor.value;
      if (typeof scope !== "string" || !PROVIDER_SCOPES[provider]?.has(scope) || scopes.includes(scope)) return null;
      scopes.push(scope);
    }
    return scopes;
  } catch {
    return null;
  }
}

function sealConnection(fields) {
  const connection = Object.freeze({ ...fields, scopes: Object.freeze([...fields.scopes]) });
  TRUSTED_CONNECTIONS.add(connection);
  return connection;
}

function validIsoTimestamp(value) {
  const match = typeof value === "string"
    ? /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?Z$/.exec(value)
    : null;
  if (!match) return false;
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return false;
  const normalizedInput = match[1] + "." + (match[2] ?? "").padEnd(3, "0") + "Z";
  return new Date(parsed).toISOString() === normalizedInput;
}

export function validateIntegrationGrant(input = {}) {
  const values = readOwnDataRecord(input, GRANT_INPUT_KEYS);
  if (!values) return { valid: false, errors: ["Integration grant input is malformed or contains unsupported properties."] };
  const { provider, tenantId, connectionId, approvedBy, secretReference } = values;
  if (typeof provider !== "string" || !Object.hasOwn(PROVIDER_SCOPES, provider)) {
    return { valid: false, errors: ["Provider is not in the approved integration catalogue."] };
  }
  const errors = [];
  for (const [name, value] of [["tenant", tenantId], ["connection", connectionId], ["approver", approvedBy]]) {
    if (typeof value !== "string" || !SAFE_ID.test(value)) errors.push("A valid " + name + " identifier is required.");
  }
  const scopes = readSafeScopes(values.scopes, provider);
  if (!scopes) errors.push("Requested scopes must be a dense, plain array of unique allowlisted provider scopes.");
  if (typeof secretReference !== "string" || !/^vault:[a-zA-Z0-9/_-]{1,160}$/.test(secretReference)) {
    errors.push("Credentials must be represented by a server-side vault reference, never a raw secret.");
  }
  if (errors.length) return { valid: false, errors };
  return {
    valid: true,
    connection: sealConnection({
      provider, tenantId, connectionId, approvedBy, scopes, secretReference,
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
    const values = readOwnDataRecord(evidence, new Set(["tenantId", "providerConsentVerified", "providerAccountRef", "consentedAt"]));
    if (!values || connection.status !== "pending-provider-consent" ||
        values.tenantId !== connection.tenantId || values.providerConsentVerified !== true ||
        typeof values.providerAccountRef !== "string" || !SAFE_ID.test(values.providerAccountRef) ||
        !validIsoTimestamp(values.consentedAt)) {
      return { ok: false, connection, reason: "Verified, tenant-bound provider consent evidence is required." };
    }
    return {
      ok: true,
      connection: sealConnection({
        ...connection,
        status: "active",
        providerAccountRef: values.providerAccountRef,
        consentedAt: new Date(values.consentedAt).toISOString(),
      }),
      reason: "Grant activated from verified provider-consent evidence.",
    };
  }
  if (action === "revoke") {
    const values = readOwnDataRecord(evidence, new Set(["tenantId", "revokedBy", "revokedAt"]));
    if (!values || connection.status !== "active" || values.tenantId !== connection.tenantId ||
        typeof values.revokedBy !== "string" || !SAFE_ID.test(values.revokedBy) ||
        !validIsoTimestamp(values.revokedAt)) {
      return { ok: false, connection, reason: "A tenant-bound revocation actor and valid timestamp are required." };
    }
    return {
      ok: true,
      connection: sealConnection({
        ...connection,
        status: "revoked",
        revokedBy: values.revokedBy,
        revokedAt: new Date(values.revokedAt).toISOString(),
      }),
      reason: "Integration grant revoked.",
    };
  }
  return { ok: false, connection, reason: "Unsupported integration grant transition." };
}

export function isIntegrationActionAllowed(connection, input = {}) {
  if (!connection || typeof connection !== "object" || !TRUSTED_CONNECTIONS.has(connection)) {
    return { allowed: false, reason: "Integration grant is not a trusted contract snapshot." };
  }
  const values = readOwnDataRecord(input, new Set(["tenantId", "requiredScope"]));
  if (!values || connection.status !== "active") {
    return { allowed: false, reason: "Integration is inactive or access input is malformed." };
  }
  if (connection.tenantId !== values.tenantId) return { allowed: false, reason: "Cross-tenant integration access is denied." };
  if (typeof values.requiredScope !== "string" || !connection.scopes.includes(values.requiredScope)) {
    return { allowed: false, reason: "The connection does not grant the required scope." };
  }
  return { allowed: true, reason: "Contract state, tenant and scope match; provider-side authorization must still be checked." };
}

export const INTEGRATION_PROVIDERS = Object.freeze(Object.keys(PROVIDER_SCOPES));
