const PROVIDER_SCOPES = Object.freeze({
  email: new Set(["email.read", "email.draft", "email.send"]),
  spreadsheets: new Set(["sheets.read", "sheets.write"]),
  storage: new Set(["files.read", "files.write"]),
  webhook: new Set(["webhook.invoke"]),
});
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const TRUSTED_CONNECTIONS = new WeakSet();
const GRANT_INPUT_KEYS = new Set(["provider", "tenantId", "connectionId", "scopes", "requestedBy", "secretReference"]);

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
      if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) return null;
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
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor?.value;
    if (!Number.isSafeInteger(length) || length < 1 || length > 8 || keys.length !== length + 1) return null;
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-7])$/.test(key) || Number(key) >= length) return null;
    }
    const scopes = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) return null;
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
  const { provider, tenantId, connectionId, requestedBy, secretReference } = values;
  if (typeof provider !== "string" || !Object.hasOwn(PROVIDER_SCOPES, provider)) {
    return { valid: false, errors: ["Provider is not in the approved integration catalogue."] };
  }
  const errors = [];
  for (const [name, value] of [["tenant", tenantId], ["connection", connectionId], ["requester", requestedBy]]) {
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
      provider, tenantId, connectionId, requestedBy, scopes, secretReference,
      status: "pending-provider-consent",
      credentialsReturnedToClient: false,
      providerAccountRef: null,
      consentedAt: null,
      revokedAt: null,
    }),
  };
}

/**
 * This contract deliberately cannot activate a provider grant. A boolean or
 * caller-supplied snapshot is not proof of OAuth state, issuer, tenant binding,
 * granted scopes or provider consent. Activation belongs in a future server
 * callback after those checks and durable authorization have been implemented.
 */
export function transitionIntegrationGrant(connection, action, evidence = {}) {
  if (!connection || typeof connection !== "object" || !TRUSTED_CONNECTIONS.has(connection)) {
    return { ok: false, connection: null, reason: "Integration grant is not a trusted contract snapshot." };
  }
  if (action === "activate") {
    return {
      ok: false,
      connection,
      reason: "Activation is disabled until a server-side OAuth callback verifies state, issuer, tenant, scopes and provider consent.",
    };
  }
  if (action === "cancel") {
    const values = readOwnDataRecord(evidence, new Set(["tenantId", "requestedBy", "cancelledAt"]));
    if (!values || connection.status !== "pending-provider-consent" ||
        values.tenantId !== connection.tenantId ||
        typeof values.requestedBy !== "string" || !SAFE_ID.test(values.requestedBy) ||
        values.requestedBy !== connection.requestedBy ||
        !validIsoTimestamp(values.cancelledAt)) {
      return { ok: false, connection, reason: "A same-owner, tenant-bound cancellation request and valid timestamp are required." };
    }
    return {
      ok: true,
      connection: sealConnection({
        ...connection,
        status: "cancelled",
        cancelledBy: values.requestedBy,
        cancelledAt: new Date(values.cancelledAt).toISOString(),
      }),
      reason: "Pending grant request cancelled; no provider-side action was performed.",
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
