const HOSTNAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const MAX_SCOPE_DAYS = 30;
const SCOPE_KEYS = new Set(["authorized", "authorizationNote", "assets", "expiresAt"]);

function isPlainDataRecord(value) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return false;
    return Reflect.ownKeys(value).every((key) => {
      if (typeof key !== "string") return false;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return Boolean(descriptor && Object.hasOwn(descriptor, "value"));
    });
  } catch {
    return false;
  }
}

function readDenseStringArray(value) {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
        value.length < 1 || value.length > 10) return null;
    const keys = Reflect.ownKeys(value);
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length) return null;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value") || typeof descriptor.value !== "string") return null;
    }
    if (keys.length !== value.length + 1) return null;
    for (let index = 0; index < value.length; index += 1) {
      if (!Object.hasOwn(value, index)) return null;
    }
    return value.map((entry) => entry);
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
  if (!isPlainDataRecord(scope)) {
    return { valid: false, errors: ["An explicit authorization scope is required."], normalized: null };
  }
  if (Reflect.ownKeys(scope).some((key) => typeof key !== "string" || !SCOPE_KEYS.has(key))) errors.push("Authorization scope contains unsupported properties.");
  if (scope.authorized !== true) errors.push("Confirm that you own the asset or have written permission to assess it.");
  if (typeof scope.authorizationNote !== "string" || scope.authorizationNote.trim().length < 20 || scope.authorizationNote.length > 1000 || /[\u0000-\u001f\u007f]/.test(scope.authorizationNote)) {
    errors.push("Provide an authorization note of 20–1000 characters.");
  }
  const suppliedAssets = readDenseStringArray(scope.assets);
  if (!suppliedAssets || suppliedAssets.length < 1 || suppliedAssets.length > 10) {
    errors.push("List between 1 and 10 exact hostnames.");
  }
  const assets = [];
  for (const asset of suppliedAssets || []) {
    if (typeof asset !== "string") {
      errors.push("Every asset must be an exact hostname.");
      continue;
    }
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
  const expiryText = scope.expiresAt;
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
      authorizationNote: scope.authorizationNote.trim(),
      executionEnabled: false,
    } : null,
  };
}

export function createAssessmentRecord(scope, { assessmentId, createdAt, now = Date.now() } = {}) {
  const validation = validateAssessmentScope(scope, now);
  if (!validation.valid) return { ok: false, errors: validation.errors, record: null };
  if (typeof assessmentId !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(assessmentId)) {
    return { ok: false, errors: ["A safe assessment identifier is required."], record: null };
  }
  const effectiveCreatedAt = createdAt ?? new Date(now).toISOString();
  const createdTimestamp = typeof effectiveCreatedAt === "string" ? Date.parse(effectiveCreatedAt) : NaN;
  if (!Number.isFinite(createdTimestamp) || createdTimestamp > now || createdTimestamp < now - MAX_SCOPE_DAYS * 86400000) {
    return { ok: false, errors: ["Assessment creation time must be valid, non-future and within the last 30 days."], record: null };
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
