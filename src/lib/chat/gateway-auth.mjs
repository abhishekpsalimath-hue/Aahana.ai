// Gateway credentials must come from trusted server runtime configuration.
// Request headers are caller-controlled and must never be treated as OIDC credentials.
export function getTrustedGatewayToken(environmentToken) {
  if (typeof environmentToken !== "string") return null;
  const token = environmentToken.trim();
  return token.length > 0 ? token : null;
}
