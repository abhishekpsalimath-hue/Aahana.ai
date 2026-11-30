const RULES = Object.freeze({
  suspicious_sign_in: { severity: "high", response: "Verify the sign-in, review session history and revoke sessions if confirmed unauthorized." },
  repeated_mfa_failure: { severity: "medium", response: "Check for account targeting and verify MFA delivery and recovery settings." },
  privilege_change: { severity: "high", response: "Confirm the change with an authorized administrator and review the actor's permissions." },
  unusual_data_export: { severity: "critical", response: "Preserve audit evidence, verify business purpose and follow the incident-response process." },
  token_misuse: { severity: "critical", response: "Revoke the affected credential through the provider's control plane and investigate dependent sessions." },
  public_data_exposure: { severity: "critical", response: "Restrict unintended exposure using an approved owner-led response and preserve evidence." },
  backup_failure: { severity: "high", response: "Check backup job health and perform a controlled recovery-readiness review." },
});
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export function classifySecurityEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event) ||
      (Object.getPrototypeOf(event) !== Object.prototype && Object.getPrototypeOf(event) !== null)) {
    return { accepted: false, error: "Event must be a plain structured metadata record.", event: null };
  }
  const allowedKeys = new Set(["eventId", "tenantId", "type", "occurredAt"]);
  if (Reflect.ownKeys(event).some((key) => typeof key !== "string" || !allowedKeys.has(key))) {
    return { accepted: false, error: "Event contains unsupported fields; submit metadata only.", event: null };
  }
  const type = Object.getOwnPropertyDescriptor(event, "type");
  const tenant = Object.getOwnPropertyDescriptor(event, "tenantId");
  const eventId = Object.getOwnPropertyDescriptor(event, "eventId");
  const occurredAt = Object.getOwnPropertyDescriptor(event, "occurredAt");
  if (![type, tenant, eventId, occurredAt].every((item) => item && Object.hasOwn(item, "value"))) {
    return { accepted: false, error: "Required event fields must be own data properties.", event: null };
  }
  if (typeof type.value !== "string" || !Object.hasOwn(RULES, type.value) ||
      typeof tenant.value !== "string" || !SAFE_ID.test(tenant.value) ||
      typeof eventId.value !== "string" || !SAFE_ID.test(eventId.value) ||
      typeof occurredAt.value !== "string" || !Number.isFinite(Date.parse(occurredAt.value))) {
    return { accepted: false, error: "Event type, identifiers or timestamp are invalid.", event: null };
  }
  const rule = RULES[type.value];
  return {
    accepted: true,
    event: Object.freeze({
      eventId: eventId.value, tenantId: tenant.value, type: type.value,
      occurredAt: new Date(occurredAt.value).toISOString(),
      severity: rule.severity, recommendedResponse: rule.response,
      requiresHumanReview: true, automatedRemediation: false,
    }),
  };
}

export const SHIELD_EVENT_TYPES = Object.freeze(Object.keys(RULES));
