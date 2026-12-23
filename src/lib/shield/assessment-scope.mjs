const HOSTNAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const MAX_SCOPE_DAYS = 30;
const SCOPE_KEYS = new Set(["authorized", "authorizationNote", "assets", "expiresAt"]);

function readPlainDataRecord(value) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    const data = Object.create(null);
    for (const key of keys) {
      if (typeof key !== "string") return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) return null;
      data[key] = descriptor.value;
    }
    return data;
  } catch {
    return null;
  }
}

function readDenseStringArray(value) {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
    const keys = Reflect.ownKeys(value);
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor?.value;
    if (!Number.isSafeInteger(length) || length < 1 || length > 10 || keys.length !== length + 1) return null;

    const items = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable ||
          typeof descriptor.value !== "string") return null;
      items.push(descriptor.value);
    }
    return items;
  } catch {
    return null;
  }
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
  return value;
}

export function validateAssessmentScope(scope, now = Date.now()) {
  const errors = [];
  const data = readPlainDataRecord(scope);
  if (!data) {
    return { valid: false, errors: ["An explicit authorization scope is required."], normalized: null };
  }
  if (Object.keys(data).some((key) => !SCOPE_KEYS.has(key))) errors.push("Authorization scope contains unsupported properties.");
  if (data.authorized !== true) errors.push("Confirm that you own the asset or have written permission to assess it.");
  if (typeof data.authorizationNote !== "string" || data.authorizationNote.trim().length < 20 ||
      data.authorizationNote.length > 1000 || /[\u0000-\u001f\u007f]/.test(data.authorizationNote)) {
    errors.push("Provide an authorization note of 20–1000 characters.");
  }
  const suppliedAssets = readDenseStringArray(data.assets);
  if (!suppliedAssets || suppliedAssets.length < 1 || suppliedAssets.length > 10) {
    errors.push("List between 1 and 10 exact hostnames.");
  }
  const assets = [];
  for (const asset of suppliedAssets || []) {
    const host = asset.trim().toLowerCase();
    if (!HOSTNAME.test(host) || host.includes("*") || host.includes("/") || host.includes("@")) {
      errors.push("Only exact public DNS hostnames are accepted; wildcards, URLs, paths and IP addresses are not allowed.");
      continue;
    }
    if (!assets.includes(host)) assets.push(host);
  }
  if (suppliedAssets && assets.length !== suppliedAssets.length) {
    errors.push("Asset scope contains duplicate or invalid entries.");
  }
  const expiryText = data.expiresAt;
  const expiresAt = typeof expiryText === "string" ? Date.parse(expiryText) : NaN;
  if (!Number.isFinite(expiresAt) || new Date(expiresAt).toISOString() !== expiryText ||
      !Number.isFinite(now) || expiresAt <= now || expiresAt > now + MAX_SCOPE_DAYS * 86400000) {
    errors.push("Authorization expiry must be in the future and within 30 days.");
  }
  return {
    valid: errors.length === 0,
    errors,
    normalized: errors.length === 0 ? {
      authorized: true,
      assets,
      expiresAt: new Date(expiresAt).toISOString(),
      authorizationNote: data.authorizationNote.trim(),
      executionEnabled: false,
    } : null,
  };
}

export function createAssessmentRecord(scope, options = {}) {
  const data = readPlainDataRecord(options);
  const optionKeys = new Set(["assessmentId", "createdAt", "now"]);
  if (!data || Object.keys(data).some((key) => !optionKeys.has(key))) {
    return { ok: false, errors: ["Assessment metadata must be a plain data record."], record: null };
  }

  const now = data.now ?? Date.now();
  const validation = validateAssessmentScope(scope, now);
  if (!validation.valid) return { ok: false, errors: validation.errors, record: null };
  if (typeof data.assessmentId !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(data.assessmentId)) {
    return { ok: false, errors: ["A safe assessment identifier is required."], record: null };
  }
  const effectiveCreatedAt = data.createdAt ?? new Date(now).toISOString();
  const createdTimestamp = typeof effectiveCreatedAt === "string" ? Date.parse(effectiveCreatedAt) : NaN;
  if (!Number.isFinite(createdTimestamp) || new Date(createdTimestamp).toISOString() !== effectiveCreatedAt ||
      createdTimestamp > now || createdTimestamp < now - MAX_SCOPE_DAYS * 86400000) {
    return { ok: false, errors: ["Assessment creation time must be a canonical ISO timestamp within the last 30 days."], record: null };
  }
  const record = deepFreeze({
    assessmentId: data.assessmentId,
    createdAt: new Date(createdTimestamp).toISOString(),
    scope: validation.normalized,
    status: "scope-approved-awaiting-independent-review",
    networkActivity: false,
    findings: [],
  });
  return { ok: true, record };
}
