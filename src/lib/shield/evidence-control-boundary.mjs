import { SECURITY_CONTROLS } from "./security-controls.mjs";

const KNOWN_CONTROL_IDS = new Set(SECURITY_CONTROLS.map((control) => control.id));

export function isKnownSecurityControlId(value) {
  return typeof value === "string" && KNOWN_CONTROL_IDS.has(value);
}
