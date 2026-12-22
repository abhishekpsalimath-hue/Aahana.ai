/**
 * Subscribe to browser network-preference changes when supported.
 * Returns an idempotent cleanup function for component teardown.
 */
export function subscribeToNetworkPreferenceChanges(connection, onChange) {
  if (!connection || typeof connection.addEventListener !== "function" || typeof onChange !== "function") {
    return () => {};
  }

  connection.addEventListener("change", onChange);
  let subscribed = true;
  return () => {
    if (!subscribed) return;
    subscribed = false;
    connection.removeEventListener?.("change", onChange);
  };
}
