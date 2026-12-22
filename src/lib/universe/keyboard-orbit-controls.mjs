const ORBIT_KEYS = new Map([
  ["ArrowLeft", "orbit-left"],
  ["ArrowRight", "orbit-right"],
  ["ArrowUp", "orbit-up"],
  ["ArrowDown", "orbit-down"],
  ["+", "zoom-in"],
  ["=", "zoom-in"],
  ["-", "zoom-out"],
  ["_", "zoom-out"],
  ["Home", "reset"],
]);

export function getUniverseKeyboardAction(key) {
  return ORBIT_KEYS.get(key) || null;
}
