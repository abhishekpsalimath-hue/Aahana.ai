const HOSTNAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,63}$/i;
const MAX_SCOPE_DAYS = 30;
const SCOPE_KEYS = new Set(["authorized", "authorizationNote", "assets", "expiresAt"]);
const ASSESSMENT_RECORD_KEYS = new Set(["assessmentId", "createdAt", "now"]);
const RFC3339_TIMESTAMP = /^(\\d{4})-(\\d{2})-(\\d{2})T(\\d{2}):(\\d{2}):(\\d{2})(?:\\.\\d+)?(Z|([+-])(\\d{2}):(\\d{2}))$/;

function parseStrictTimestamp(value) {
  if (typeof value !== "string") return NaN;
  const match = RFC3339_TIMESTAMP.exec(value);
  if (!match) return NaN;
  const [, year, month, day, hour, minute, second, zone, , offsetHour, offsetMinute] = match;
  if (Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) return NaN;
  if (offsetHour !== undefined && (Number(offsetHour) > 23 || Number(offsetMinute) > 59)) return NaN;
  const datePart = `${year}-${month}-${day}`;
  const midnight = new Date(`${datePart}T00:00:00.000Z`);
  if (!Number.isFinite(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== datePart) return NaN;
  return Date.parse(value);
}

function invalid(errors) {
  return { valid: false, errors, normalized: null };
}

function readPlainDataRecord(value, allowedKeys) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => typeof key !== "string" || !allowedKeys.has(key))) return null;
  const result = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") || descriptor.get || descriptor.set || !descriptor.enumerable) return null;
    result[key] = descriptor.value;
  }
  return result;
}

function readDenseStringArray(value, maxLength) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
  const keys = Reflect.ownKeys(value);
  const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
  if (!lengthDescriptor || !Object.prototype.hasOwnProperty.call(lengthDescriptor, "value") || lengthDescriptor.enumerable || !Number.isSafeInteger(lengthDescriptor.value)) return null;
  const length = lengthDescriptor.value;
  if (keys.length !== length + 1 || !keys.includes("length")) return null;
  if (length < 1 || length > maxLength) return null;
  const result = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") || descriptor.get || descriptor.set || !descriptor.enumerable || typeof descriptor.value !== "string") return null;
    result.push(descriptor.value);
  }
  return result;
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
  return value;
}

export function validateAssessmentScope(scope, now = Date.now()) {
  try {
    const data = readPlainDataRecord(scope, SCOPE_KEYS);
    if (!data) return invalid(["Authorization scope must be a plain object containing only supported own data properties."]);
    const errors = [];
    if (data.authorized !== true) errors.push("Confirm that you own the asset or have written permission to assess it.");
    if (typeof data.authorizationNote !== "string" || data.authorizationNote.trim().length < 20 || data.authorizationNote.length > 1000 || /[\\u0000-\\u001f\\u007f]/.test(data.authorizationNote)) {
      errors.push("Provide an authorization note of 20–1000 characters.");
    }
    const rawAssets = readDenseStringArray(data.assets, 10);
    if (!rawAssets) errors.push("List between 1 and 10 exact hostnames using a standard dense array.");
    const assets = [];
    for (const asset of rawAssets ?? []) {
      const host = asset.trim().toLowerCase();
      if (!HOSTNAME.test(host) || host.includes("*") || host.includes("/") || host.includes("@")) {
        errors.push("Only exact public DNS hostnames are accepted; wildcards, URLs, paths and IP addresses are not allowed.");
        continue;
      }
      if (assets.includes(host)) errors.push("Asset scope contains duplicate entries.");
      else assets.push(host);
    }
    const expiresAt = parseStrictTimestamp(data.expiresAt);
    if (!Number.isFinite(expiresAt) || !Number.isFinite(now) || expiresAt <= now || expiresAt > now + MAX_SCOPE_DAYS * 86400000) {
      errors.push("Authorization expiry must be a valid ISO timestamp in the future and within 30 days.");
    }
    if (errors.length) return invalid(errors);
    const normalized = deepFreeze({
      authorized: true,
      assets,
      expiresAt: new Date(expiresAt).toISOString(),
      authorizationNote: data.authorizationNote.trim(),
      executionEnabled: false,
    });
    return { valid: true, errors: [], normalized };
  } catch {
    return invalid(["Authorization scope could not be safely inspected."]);
  }
}

export function createAssessmentRecord(scope, options = {}) {
  let config;
  try {
    config = readPlainDataRecord(options, ASSESSMENT_RECORD_KEYS);
  } catch {
    config = null;
  }
  if (!config) return { ok: false, errors: ["Assessment options must be a plain object containing only supported own data properties."], record: null };

  const assessmentId = config.assessmentId;
  const createdAt = config.createdAt;
  const now = config.now === undefined ? Date.now() : config.now;
  const validation = validateAssessmentScope(scope, now);
  if (!validation.valid) return { ok: false, errors: validation.errors, record: null };
  if (typeof assessmentId !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(assessmentId)) {
    return { ok: false, errors: ["A safe assessment identifier is required."], record: null };
  }
  const effectiveCreatedAt = createdAt ?? new Date(now).toISOString();
  const createdTimestamp = parseStrictTimestamp(effectiveCreatedAt);
  if (!Number.isFinite(createdTimestamp) || createdTimestamp > now || createdTimestamp < now - MAX_SCOPE_DAYS * 86400000) {
    return { ok: false, errors: ["Assessment creation time must be a valid ISO timestamp, non-future and within the last 30 days."], record: null };
  }
  const record = deepFreeze({
    assessmentId,
    createdAt: new Date(createdTimestamp).toISOString(),
    scope: validation.normalized,
    status: "scope-approved-awaiting-independent-review",
    networkActivity: false,
    findings: [],
  });
  return { ok: true, record };
}
