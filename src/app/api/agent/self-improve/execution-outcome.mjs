const VALID_PHASES = new Set(["plan", "execute"]);

export function buildSelfImproveExecutionOutcome({
  phase,
  planReady = false,
  proposalCount = 0,
  successfulToolCalls = 0,
  failedToolCalls = 0,
  finalResponse = "",
  roundsUsed = 0,
  roundLimitReached = false,
  failureDetails = [],
  executionSteps = [],
  acceptanceCheckLabels = [],
}) {
  if (!VALID_PHASES.has(phase)) throw new TypeError("Invalid self-improvement phase.");
  for (const value of [proposalCount, successfulToolCalls, failedToolCalls, roundsUsed]) {
    if (!Number.isSafeInteger(value) || value < 0) throw new TypeError("Execution counters must be non-negative safe integers.");
  }
  if (typeof finalResponse !== "string") throw new TypeError("Final response must be a string.");
  if (!Array.isArray(acceptanceCheckLabels) || acceptanceCheckLabels.length > 5 || acceptanceCheckLabels.some((label) => typeof label !== "string" || !label.trim() || label.length > 240)) throw new TypeError("Acceptance check labels are invalid.");
  const allowedTools = new Set([
    "list_approved_source_files",
    "submit_change_plan",
    "read_approved_source_file",
    "propose_source_changes",
  ]);
  if (!Array.isArray(failureDetails) || failureDetails.length > 8 ||
      failureDetails.some((failure) => !failure || typeof failure !== "object" ||
        !allowedTools.has(failure.tool) ||
        typeof failure.code !== "string" || !/^[A-Z0-9_]{1,64}$/.test(failure.code) ||
        typeof failure.retryable !== "boolean" ||
        typeof failure.recoveryAction !== "string" || !/^[A-Z0-9_]{1,64}$/.test(failure.recoveryAction) ||
        Object.keys(failure).some((key) => !["tool", "code", "retryable", "recoveryAction"].includes(key)))) {
    throw new TypeError("Failure details must contain only bounded classified recovery metadata.");
  }
  if (!Array.isArray(executionSteps) || executionSteps.length > 8 ||
      executionSteps.some((step, index) => !step || typeof step !== "object" ||
        step.step !== index + 1 || !allowedTools.has(step.tool) ||
        !["started", "succeeded", "failed"].includes(step.status) ||
        typeof step.outcomeCode !== "string" || !/^[A-Z0-9_]{1,64}$/.test(step.outcomeCode) ||
        typeof step.retryAllowed !== "boolean" ||
        Object.keys(step).some((key) => !["step", "tool", "status", "outcomeCode", "retryAllowed"].includes(key)))) {
    throw new TypeError("Execution steps must match the bounded journal contract.");
  }

  let status;
  let reasonCode;
  if (phase === "plan") {
    status = planReady ? "plan_ready" : failedToolCalls ? "blocked" : "failed";
    reasonCode = planReady ? "PLAN_RECORDED" : failedToolCalls ? "PLAN_TOOL_FAILED" : "PLAN_NOT_RECORDED";
  } else if (proposalCount > 0 && failedToolCalls > 0) {
    status = "partial";
    reasonCode = "PROPOSAL_WITH_TOOL_ERRORS";
  } else if (proposalCount > 0) {
    status = "proposal_ready";
    reasonCode = "PROPOSAL_STAGED_FOR_REVIEW";
  } else if (failedToolCalls > 0) {
    status = "blocked";
    reasonCode = "EXECUTION_TOOL_FAILED";
  } else if (roundLimitReached || !finalResponse.trim()) {
    status = "failed";
    reasonCode = roundLimitReached ? "ROUND_LIMIT_REACHED" : "NO_FINAL_RESPONSE";
  } else {
    status = "completed";
    reasonCode = "NO_SOURCE_CHANGE_PROPOSED";
  }

  return Object.freeze({
    status,
    reasonCode,
    successfulToolCalls,
    failedToolCalls,
    proposalsStaged: proposalCount,
    roundsUsed,
    acceptanceChecks: Object.freeze({
      status: acceptanceCheckLabels.length ? "review_required" : "not_run",
      passed: 0,
      total: acceptanceCheckLabels.length || null,
      checks: Object.freeze(acceptanceCheckLabels.map((label) => Object.freeze({ label, status: "not_run" }))),
    }),
    completionClaim: status === "completed" ? "agent_turn_finished_no_change_proposed" : "not_claimed",
    failures: Object.freeze(failureDetails.slice(0, 8)),
    steps: Object.freeze(executionSteps.slice(0, 8).map((step) => Object.freeze({ ...step }))),
  });
}
