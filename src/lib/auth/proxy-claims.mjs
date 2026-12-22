/**
 * Refresh Supabase claims opportunistically in the request proxy.
 *
 * Proxy is not an authorization boundary: route handlers and data-access
 * operations must enforce authorization themselves. A transient claims
 * refresh failure must therefore not turn otherwise public page navigation
 * into a site-wide 500 response.
 */
export async function refreshProxyClaims(auth) {
  try {
    await auth.getClaims();
    return true;
  } catch {
    // Do not log provider-controlled error messages or block navigation here.
    return false;
  }
}
