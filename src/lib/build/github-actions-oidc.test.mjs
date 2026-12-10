import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createSign, createPublicKey } from "node:crypto";
import { verifyAahanaGitHubActionsOidcToken } from "./github-actions-oidc.mjs";

const repository = "abhishekpsalimath-hue/Aahana.ai";
const workflowFile = "aahana-autonomous-coding-worker.yml";
const expectedRef = "refs/heads/main";
const now = 1_800_000_000_000;

function signedToken(overrides = {}) {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const jwk = { ...createPublicKey(publicKey).export({ format: "jwk" }), kid: "test-kid", kty: "RSA", use: "sig", alg: "RS256" };
  const claims = {
    iss: "https://token.actions.githubusercontent.com",
    aud: "aahana-coding-worker",
    repository,
    workflow_ref: repository + "/.github/workflows/" + workflowFile + "@" + expectedRef,
    ref: expectedRef,
    event_name: "schedule",
    run_id: "123456789",
    run_attempt: "2",
    iat: Math.floor(now / 1000) - 30,
    exp: Math.floor(now / 1000) + 240,
    ...overrides,
  };
  const h = Buffer.from(JSON.stringify({ alg: "RS256", kid: "test-kid", typ: "JWT" })).toString("base64url");
  const p = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signer = createSign("RSA-SHA256");
  signer.update(h + "." + p);
  const s = signer.sign(privateKey).toString("base64url");
  return { token: h + "." + p + "." + s, jwks: { keys: [jwk] } };
}

test("verifies repository, workflow, ref, audience and derives a stable worker identity", async () => {
  const signed = signedToken();
  const result = await verifyAahanaGitHubActionsOidcToken(signed.token, {
    workflowFile, now, jwks: signed.jwks,
  });
  assert.equal(result.repository, repository);
  assert.equal(result.workerId, "gha-123456789-2");
  assert.equal(result.eventName, "schedule");
});

test("rejects a token from another workflow, branch, repository or audience", async () => {
  for (const override of [
    { repository: "someone/else" },
    { ref: "refs/heads/feature" },
    { workflow_ref: repository + "/.github/workflows/other.yml@" + expectedRef },
    { aud: "other-audience" },
  ]) {
    const signed = signedToken(override);
    await assert.rejects(() => verifyAahanaGitHubActionsOidcToken(signed.token, {
      workflowFile, now, jwks: signed.jwks,
    }), /claims do not match/);
  }
});

test("rejects expired and tampered tokens", async () => {
  const expired = signedToken({ exp: Math.floor(now / 1000) - 1 });
  await assert.rejects(() => verifyAahanaGitHubActionsOidcToken(expired.token, {
    workflowFile, now, jwks: expired.jwks,
  }), /claims do not match/);
  const valid = signedToken();
  const [header, payload, signature] = valid.token.split(".");
  const tampered = header + "." + payload + "." + (signature[0] === "A" ? "B" : "A") + signature.slice(1);
  await assert.rejects(() => verifyAahanaGitHubActionsOidcToken(tampered, {
    workflowFile, now, jwks: valid.jwks,
  }), /signature is invalid/);
});
