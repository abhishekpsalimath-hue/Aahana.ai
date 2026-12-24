export const BII_STATES = Object.freeze([
  "idle",
  "wake",
  "listening",
  "speaking",
  "thinking",
  "researching",
  "creating",
  "executing",
  "success",
  "recovery",
  "rest",
]);

const transitions = Object.freeze({
  idle: ["wake", "rest"],
  wake: ["listening", "thinking", "idle", "rest"],
  listening: ["thinking", "idle", "rest"],
  speaking: ["idle", "listening", "recovery", "rest"],
  thinking: ["researching", "creating", "executing", "speaking", "success", "recovery", "idle", "rest"],
  researching: ["thinking", "success", "recovery", "rest"],
  creating: ["thinking", "success", "recovery", "rest"],
  executing: ["success", "recovery", "rest"],
  success: ["idle", "listening", "rest"],
  recovery: ["idle", "listening", "thinking", "rest"],
  rest: ["wake", "idle"],
});

export const BII_AGENT_TASK_STATES = Object.freeze([
  "queued",
  "planning",
  "awaiting_approval",
  "executing",
  "verifying",
  "paused",
  "completed",
  "failed",
  "cancelled",
]);

const taskTransitions = Object.freeze({
  queued: ["planning", "cancelled"],
  planning: ["awaiting_approval", "executing", "paused", "failed", "cancelled"],
  awaiting_approval: ["executing", "paused", "cancelled"],
  executing: ["awaiting_approval", "verifying", "paused", "failed", "cancelled"],
  verifying: ["executing", "completed", "paused", "failed"],
  paused: ["planning", "executing", "cancelled"],
  completed: [],
  failed: ["planning", "cancelled"],
  cancelled: [],
});

export function isBiiState(value) {
  return BII_STATES.includes(value);
}

export function canTransitionBiiState(from, to) {
  return isBiiState(from) && isBiiState(to) && transitions[from].includes(to);
}

export function transitionBiiState(from, to) {
  if (!isBiiState(from)) throw new TypeError(`Unknown Bii state: ${from}`);
  if (!isBiiState(to)) throw new TypeError(`Unknown Bii state: ${to}`);
  if (!canTransitionBiiState(from, to)) {
    throw new Error(`Invalid Bii state transition: ${from} -> ${to}`);
  }
  return to;
}

export function isBiiAgentTaskState(value) {
  return BII_AGENT_TASK_STATES.includes(value);
}

export function canTransitionBiiAgentTaskState(from, to) {
  return isBiiAgentTaskState(from) && isBiiAgentTaskState(to) && taskTransitions[from].includes(to);
}

export function transitionBiiAgentTaskState(from, to) {
  if (!isBiiAgentTaskState(from)) throw new TypeError(`Unknown Bii task state: ${from}`);
  if (!isBiiAgentTaskState(to)) throw new TypeError(`Unknown Bii task state: ${to}`);
  if (!canTransitionBiiAgentTaskState(from, to)) {
    throw new Error(`Invalid Bii task transition: ${from} -> ${to}`);
  }
  return to;
}

export function isTerminalBiiAgentTaskState(state) {
  return isBiiAgentTaskState(state) && taskTransitions[state].length === 0;
}

export function getBiiStateLabel(state) {
  const labels = {
    idle: "Available",
    wake: "Arriving",
    listening: "Listening",
    speaking: "Speaking",
    thinking: "Thinking",
    researching: "Researching",
    creating: "Creating",
    executing: "Working",
    success: "Completed",
    recovery: "Needs attention",
    rest: "Resting",
  };
  return labels[state] ?? "Available";
}


/** Map genuine assistant UI lifecycle signals to Bii's visible activity. */
export function getBiiAssistantActivityState({
  listening = false,
  speaking = false,
  researching = false,
  buildBusy = false,
  creating = false,
  busy = false,
} = {}) {
  if (listening === true) return "listening";
  if (speaking === true) return "speaking";
  if (buildBusy === true) return "executing";
  if (creating === true) return "creating";
  if (researching === true) return "researching";
  if (busy === true) return "thinking";
  return "idle";
}
