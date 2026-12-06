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

/**
 * Build a safe, owner-facing readiness report.
 * Only reports whether configuration exists; never returns secret values.
 */
export function buildAahanaReadinessStatus(env = process.env) {
  const missingConfiguration = REQUIRED_ENV.filter((key) =>
    typeof env[key] !== "string" || env[key].trim().length === 0
  );
  const orchestrationEnabled = env.AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED === "true";
  const workerEnabled = env.AAHANA_WORKER_ENABLED === "true";
  const production = env.VERCEL_ENV === "production";
  const workerConfigured = missingConfiguration.length === 0;
  const registry = AAHANA_WORKSTREAM_REGISTRY;

  const workstreams = [
    {
      id: "core-assistant",
      label: "Core",
      status: "registered-no-execution-handler",
      studentModeProtected: false,
    },
    {
      id: "flow",
      label: "Flow",
      status: "registered-no-execution-handler",
      studentModeProtected: false,
    },
    {
      id: "shield",
      label: "Shield",
      status: "registered-no-execution-handler",
      studentModeProtected: false,
    },
    {
      id: "student-mode",
      label: "Student",
      status: "protected-read-only",
      studentModeProtected: true,
    },
    {
      id: "universe",
      label: "Universe",
      status: "experience-only-no-autonomous-handler",
      studentModeProtected: false,
    },
  ].map((item) => ({
    ...item,
    registered: item.id === "universe"
      ? false
      : registry.some((entry) => entry.id === item.id),
  }));

  const blockers = [];
  if (missingConfiguration.length) blockers.push("production-configuration-incomplete");
  if (!orchestrationEnabled) blockers.push("orchestration-feature-flag-disabled");
  if (!workerEnabled) blockers.push("worker-feature-flag-disabled");
  blockers.push("owner-review-ui-not-integrated");
  blockers.push("scheduled-worker-trigger-not-configured");
  blockers.push("workstream-execution-handlers-incomplete");

  return Object.freeze({
    status: workerConfigured && orchestrationEnabled && workerEnabled && blockers.length === 0
      ? "ready"
      : "not-ready",
    environment: production ? "production" : (env.VERCEL_ENV || "development"),
    production,
    configuration: Object.freeze({
      requiredCount: REQUIRED_ENV.length,
      presentCount: REQUIRED_ENV.length - missingConfiguration.length,
      missing: Object.freeze([...missingConfiguration]),
      secretsExposed: false,
    }),
    featureFlags: Object.freeze({ orchestrationEnabled, workerEnabled }),
    registeredHandlerIds: Object.freeze([...AAHANA_TASK_HANDLER_IDS]),
    workstreams: Object.freeze(workstreams.map((item) => Object.freeze(item))),
    blockers: Object.freeze([...new Set(blockers)]),
    executionEnabled: false,
    studentModeModified: false,
  });
}
