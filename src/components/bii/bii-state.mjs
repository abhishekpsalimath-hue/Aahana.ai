export const BII_STATES = Object.freeze([
  "idle",
  "wake",
  "listening",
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
  thinking: ["researching", "creating", "executing", "success", "recovery", "idle", "rest"],
  researching: ["thinking", "success", "recovery", "rest"],
  creating: ["thinking", "success", "recovery", "rest"],
  executing: ["success", "recovery", "rest"],
  success: ["idle", "listening", "rest"],
  recovery: ["idle", "listening", "thinking", "rest"],
  rest: ["wake", "idle"],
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

export function getBiiStateLabel(state) {
  const labels = {
    idle: "Available",
    wake: "Arriving",
    listening: "Listening",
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
