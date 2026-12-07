const ALLOWED_AUTH_CALLBACK_PATHS = new Set(["/", "/update-password"]);

export function resolveAuthCallbackPath(value) {
  return typeof value === "string" && ALLOWED_AUTH_CALLBACK_PATHS.has(value)
    ? value
    : "/";
}
