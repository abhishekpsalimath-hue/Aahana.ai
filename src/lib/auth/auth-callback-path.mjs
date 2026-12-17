const ALLOWED_AUTH_CALLBACK_PATHS = new Set(["/", "/update-password"]);
const AUTH_CALLBACK_FAILURE_PATH = "/login?error=auth_callback";

export function resolveAuthCallbackPath(value) {
  return typeof value === "string" && ALLOWED_AUTH_CALLBACK_PATHS.has(value)
    ? value
    : "/";
}


export function resolveAuthCallbackResult({ code, exchangeError, next }) {
  if (typeof code !== "string" || !code.trim() || exchangeError) {
    return AUTH_CALLBACK_FAILURE_PATH;
  }
  return resolveAuthCallbackPath(next);
}

export { AUTH_CALLBACK_FAILURE_PATH };
