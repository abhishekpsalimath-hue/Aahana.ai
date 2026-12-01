/**
 * Prevent authenticated, account-specific response data from being cached by
 * browsers, shared proxies or intermediary caches.
 */
export function privateNoStoreHeaders(input = {}) {
  const headers = new Headers(input);
  headers.set("Cache-Control", "private, no-store, max-age=0");
  headers.set("Pragma", "no-cache");
  return headers;
}
