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
  try {
    if (!event || typeof event !== "object" || Array.isArray(event)) {
      return { accepted: false, error: "Event must be a plain structured metadata record.", event: null };
    }
    const prototype = Object.getPrototypeOf(event);
    if (prototype !== Object.prototype && prototype !== null) {
      return { accepted: false, error: "Event must be a plain structured metadata record.", event: null };
    }
    const allowedKeys = new Set(["eventId", "tenantId", "type", "occurredAt"]);
    const ownKeys = Reflect.ownKeys(event);
    if (ownKeys.length !== allowedKeys.size ||
        ownKeys.some((key) => typeof key !== "string" || !allowedKeys.has(key))) {
      return { accepted: false, error: "Event contains unsupported fields; submit metadata only.", event: null };
    }
    const values = Object.create(null);
    for (const key of ownKeys) {
      const descriptor = Object.getOwnPropertyDescriptor(event, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) {
        return { accepted: false, error: "Required event fields must be own data properties.", event: null };
      }
      values[key] = descriptor.value;
    }
    if (typeof values.type !== "string" || !Object.hasOwn(RULES, values.type) ||
        typeof values.tenantId !== "string" || !SAFE_ID.test(values.tenantId) ||
        typeof values.eventId !== "string" || !SAFE_ID.test(values.eventId) ||
        typeof values.occurredAt !== "string" || !Number.isFinite(Date.parse(values.occurredAt))) {
      return { accepted: false, error: "Event type, identifiers or timestamp are invalid.", event: null };
    }
    const rule = RULES[values.type];
    return {
      accepted: true,
      event: Object.freeze({
        eventId: values.eventId, tenantId: values.tenantId, type: values.type,
        occurredAt: new Date(values.occurredAt).toISOString(),
        severity: rule.severity, recommendedResponse: rule.response,
        requiresHumanReview: true, automatedRemediation: false,
      }),
    };
  } catch {
    return { accepted: false, error: "Event metadata could not be safely inspected.", event: null };
  }
}

export const SHIELD_EVENT_TYPES = Object.freeze(Object.keys(RULES));
