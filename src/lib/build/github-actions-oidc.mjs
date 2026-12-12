import { createPublicKey, verify as verifySignature } from "node:crypto";

const GITHUB_OIDC_ISSUER = "https://token.actions.githubusercontent.com";
const GITHUB_OIDC_JWKS = GITHUB_OIDC_ISSUER + "/.well-known/jwks";
const EXPECTED_REPOSITORY = "abhishekpsalimath-hue/Aahana.ai";
const EXPECTED_AUDIENCE = "aahana-coding-worker";
const MAX_TOKEN_AGE_SECONDS = 10 * 60;

let cachedJwks = null;
let cachedJwksAt = 0;

function decodeJsonSegment(segment) {
  try {
    return JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
  } catch {
    throw new Error("GitHub Actions identity token is malformed.");
  }
}

async function loadJwks(fetchImpl, now) {
  if (cachedJwks && now - cachedJwksAt < 60 * 60 * 1000) return cachedJwks;
  const response = await fetchImpl(GITHUB_OIDC_JWKS, { cache: "no-store" });
  if (!response.ok) throw new Error("GitHub Actions signing keys are unavailable.");
  const body = await response.json();
  if (!Array.isArray(body?.keys) || body.keys.length < 1) {
    throw new Error("GitHub Actions signing key set is invalid.");
  }
  cachedJwks = body;
  cachedJwksAt = now;
  return body;
}

export async function verifyAahanaGitHubActionsOidcToken(token, {
  workflowFile,
  expectedRef = "refs/heads/main",
  audience = EXPECTED_AUDIENCE,
  repository = EXPECTED_REPOSITORY,
  fetchImpl = fetch,
  now = Date.now(),
  jwks,
} = {}) {
  if (typeof token !== "string" || token.length < 100 || token.length > 16_384 ||
      typeof workflowFile !== "string" || !/^[a-z0-9-]+\.yml$/i.test(workflowFile) ||
      !Number.isSafeInteger(now) || now < 0) {
    throw new TypeError("A valid GitHub Actions identity token and workflow are required.");
  }
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("GitHub Actions identity token is malformed.");
  const header = decodeJsonSegment(parts[0]);
  const claims = decodeJsonSegment(parts[1]);
  if (header.alg !== "RS256" || typeof header.kid !== "string") {
    throw new Error("GitHub Actions identity token uses an unsupported signing algorithm.");
  }
  const keySet = jwks || await loadJwks(fetchImpl, now);
  const jwk = keySet.keys.find((key) => key.kid === header.kid && key.kty === "RSA" && key.use === "sig");
  if (!jwk) throw new Error("GitHub Actions signing key was not found.");
  const publicKey = createPublicKey({ key: jwk, format: "jwk" });
  const valid = verifySignature(
    "RSA-SHA256",
    Buffer.from(parts[0] + "." + parts[1]),
    publicKey,
    Buffer.from(parts[2], "base64url"),
  );
  if (!valid) throw new Error("GitHub Actions identity token signature is invalid.");

  const nowSeconds = Math.floor(now / 1000);
  const audienceMatches = Array.isArray(claims.aud)
    ? claims.aud.includes(audience)
    : claims.aud === audience;
  const expectedWorkflowRef = repository + "/.github/workflows/" + workflowFile + "@" + expectedRef;
  const issuedAt = Number(claims.iat);
  const expiresAt = Number(claims.exp);
  const notBefore = claims.nbf === undefined ? issuedAt : Number(claims.nbf);
  if (claims.iss !== GITHUB_OIDC_ISSUER || !audienceMatches ||
      claims.repository !== repository || claims.workflow_ref !== expectedWorkflowRef ||
      claims.ref !== expectedRef ||
      !["schedule", "workflow_dispatch"].includes(claims.event_name) ||
      !Number.isSafeInteger(issuedAt) || !Number.isSafeInteger(expiresAt) ||
      issuedAt > nowSeconds + 30 || issuedAt < nowSeconds - MAX_TOKEN_AGE_SECONDS ||
      expiresAt <= nowSeconds || notBefore > nowSeconds + 30 ||
      !/^\d+$/.test(String(claims.run_id)) ||
      !/^\d+$/.test(String(claims.run_attempt))) {
    throw new Error("GitHub Actions identity token claims do not match the authorized Aahana worker.");
  }
  const runId = String(claims.run_id);
  const runAttempt = String(claims.run_attempt);
  return Object.freeze({
    repository: claims.repository,
    workflowFile,
    workflowRef: claims.workflow_ref,
    ref: claims.ref,
    eventName: claims.event_name,
    runId,
    runAttempt,
    workerId: "gha-" + runId + "-" + runAttempt,
  });
}

export async function verifyAahanaGitHubActionsRequest(request, options) {
  const header = request?.headers?.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) throw new Error("GitHub Actions bearer identity is required.");
  return verifyAahanaGitHubActionsOidcToken(match[1], options);
}
