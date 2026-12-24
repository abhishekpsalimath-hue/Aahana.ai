/**
 * The two Bii specialist role contracts inside Aahana's five-agent system.
 * Role definitions only: not provisioned workers or execution grants.
 * The existing three Aahana agents must be reconciled before declaring the
 * complete five-agent roster.
 */
const freeze = (value) => Object.freeze(value);
const roles = [
  {
    id: "bii-experience-specialist",
    slot: 4,
    label: "Bii Workstream Specialist",
    productIdentity: "bii",
    scope: "experience",
    responsibilities: ["bee-character-design", "three-dimensional-rendering", "interaction-states", "animation-quality", "accessibility-and-mobile-performance"],
    excludedResponsibilities: ["voice-provider-credentials", "conversation-orchestration", "tool-execution-authorization", "production-release-approval"],
    defaultActionScope: "read-only",
    requiresOwnerApprovalForWrites: true,
    autonomousExecutionEnabled: false,
  },
  {
    id: "bii-intelligence-specialist",
    slot: 5,
    label: "Bii Intelligence Specialist",
    productIdentity: "bii",
    scope: "intelligence",
    responsibilities: ["voice-and-listening-pipeline", "conversational-behaviour", "tool-and-task-coordination", "safe-action-lifecycle", "execution-observability"],
    excludedResponsibilities: ["bee-character-art-direction", "three-dimensional-rendering", "animation-quality-ownership", "production-release-approval"],
    defaultActionScope: "read-only",
    requiresOwnerApprovalForWrites: true,
    autonomousExecutionEnabled: false,
  },
];
export const BII_SPECIALIST_ROLE_CONTRACTS = freeze(roles.map((role) => freeze({
  ...role,
  responsibilities: freeze([...role.responsibilities]),
  excludedResponsibilities: freeze([...role.excludedResponsibilities]),
})));
export function getBiiSpecialistRole(roleId) {
  return BII_SPECIALIST_ROLE_CONTRACTS.find((role) => role.id === roleId) || null;
}
export function areBiiSpecialistRolesDisjoint() {
  const experience = new Set(getBiiSpecialistRole("bii-experience-specialist").responsibilities);
  return getBiiSpecialistRole("bii-intelligence-specialist").responsibilities.every((item) => !experience.has(item));
}
