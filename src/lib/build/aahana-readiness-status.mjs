import { AAHANA_WORKSTREAM_REGISTRY } from "./workstream-registry.mjs";
import { AAHANA_TASK_HANDLER_IDS } from "./task-handler-registry.mjs";

const REQUIRED_ENV = Object.freeze([
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "AAHANA_WORKER_SECRET",
  "AAHANA_WORKER_OWNER_ID",
  "AAHANA_WORKER_ID",
  "AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED",
  "AAHANA_WORKER_ENABLED",
]);

/** Owner-facing presence checks only; never returns credentials or starts work. */
export function buildAahanaReadinessStatus(env = process.env) {
  const missing = REQUIRED_ENV.filter((key) =>
    typeof env[key] !== "string" || env[key].trim().length === 0
  );
  const orchestrationEnabled = env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED === "true";
  const workerEnabled = env.AAHANA_WORKER_ENABLED === "true";
  const production = env.VERCEL_ENV === "production";
  const handlerIds = [...AAHANA_TASK_HANDLER_IDS];
  const workstreams = AAHANA_WORKSTREAM_REGISTRY.map((entry) => Object.freeze({
    id: entry.id,
    label: entry.label,
    status: entry.id === "student-mode"
      ? "protected-read-only"
      : entry.id === "autonomous-agent" && handlerIds.length
        ? "read-only-handler-registered"
        : "registered-no-execution-handler",
    registered: true,
    studentModeProtected: entry.id === "student-mode",
  }));
  workstreams.push(Object.freeze({
    id: "universe",
    label: "Universe",
    status: "experience-only-no-autonomous-handler",
    registered: false,
    studentModeProtected: false,
  }));

  const blockers = [];
  if (missing.length) blockers.push("production-configuration-incomplete");
  if (!orchestrationEnabled) blockers.push("orchestration-feature-flag-disabled");
  if (!workerEnabled) blockers.push("worker-feature-flag-disabled");
  blockers.push(
    "owner-review-ui-not-integrated",
    "scheduled-worker-trigger-not-configured",
    "workstream-execution-handlers-incomplete"
  );

  return Object.freeze({
    status: "not-ready",
    environment: production ? "production" : (env.VERCEL_ENV || "development"),
    production,
    configuration: Object.freeze({
      requiredCount: REQUIRED_ENV.length,
      presentCount: REQUIRED_ENV.length - missing.length,
      missing: Object.freeze([...missing]),
      secretsExposed: false,
    }),
    featureFlags: Object.freeze({ orchestrationEnabled, workerEnabled }),
    registeredHandlerIds: Object.freeze(handlerIds),
    workstreams: Object.freeze(workstreams),
    blockers: Object.freeze([...new Set(blockers)]),
    executionEnabled: false,
    studentModeModified: false,
  });
}
