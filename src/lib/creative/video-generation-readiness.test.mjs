import test from "node:test";
import assert from "node:assert/strict";
import { getVideoGenerationReadiness } from "./video-generation-readiness.mjs";

test("keeps paid video inference disabled unless explicitly enabled", () => {
  const status = getVideoGenerationReadiness({
    CLOUDFLARE_ACCOUNT_ID: "private-account-value",
    CLOUDFLARE_API_TOKEN: "configured",
  });
  assert.equal(status.enabled, false);
  assert.equal(status.code, "video_feature_disabled");
  assert.match(status.message, /No generation was started/);
});

test("reports provider configuration as incomplete without revealing secret values", () => {
  const status = getVideoGenerationReadiness({
    AAHANA_VIDEO_GENERATION_ENABLED: "true",
    CLOUDFLARE_ACCOUNT_ID: "private-account-value",
  });
  assert.equal(status.enabled, false);
  assert.equal(status.code, "video_provider_not_configured");
  assert.doesNotMatch(JSON.stringify(status), /private-account-value/);
});

test("enables readiness only when feature gate, implemented provider and private credentials exist", () => {
  const status = getVideoGenerationReadiness({
    AAHANA_VIDEO_GENERATION_ENABLED: "true",
    CLOUDFLARE_ACCOUNT_ID: "account",
    CLOUDFLARE_API_TOKEN: "token",
  });
  assert.equal(status.enabled, true);
  assert.equal(status.code, "video_ready");
  assert.match(status.message, /durable job persistence, and a real playable output have not been verified/);
});

test("fails closed for unknown or unimplemented configured providers", () => {
  const status = getVideoGenerationReadiness({
    AAHANA_VIDEO_GENERATION_ENABLED: "true",
    AAHANA_VIDEO_PROVIDER: "unverified-provider",
    CLOUDFLARE_ACCOUNT_ID: "account",
    CLOUDFLARE_API_TOKEN: "token",
  });
  assert.equal(status.enabled, false);
  assert.equal(status.code, "video_provider_unavailable");
  assert.match(status.message, /No generation was started/);
});

test("fails closed for malformed flag values and empty credentials", () => {
  for (const flag of [undefined, false, "TRUE", "1", " true "]) {
    assert.equal(getVideoGenerationReadiness({
      AAHANA_VIDEO_GENERATION_ENABLED: flag,
      CLOUDFLARE_ACCOUNT_ID: "account",
      CLOUDFLARE_API_TOKEN: "token",
    }).enabled, false);
  }
  assert.equal(getVideoGenerationReadiness({
    AAHANA_VIDEO_GENERATION_ENABLED: "true",
    CLOUDFLARE_ACCOUNT_ID: "",
    CLOUDFLARE_API_TOKEN: "token",
  }).enabled, false);
});

test("fails closed when the configured provider identifier is not a string", () => {
  const status = getVideoGenerationReadiness({
    AAHANA_VIDEO_GENERATION_ENABLED: "true",
    AAHANA_VIDEO_PROVIDER: { toString: () => "cloudflare-grok-imagine-video" },
    CLOUDFLARE_ACCOUNT_ID: "account",
    CLOUDFLARE_API_TOKEN: "token",
  });
  assert.equal(status.enabled, false);
  assert.equal(status.code, "video_provider_unavailable");
  assert.doesNotMatch(JSON.stringify(status), /token|account/);
});

test("reports configuration dimensions separately without exposing provider credentials", () => {
  const status = getVideoGenerationReadiness({
    AAHANA_VIDEO_GENERATION_ENABLED: "true",
    CLOUDFLARE_ACCOUNT_ID: "private-account",
    CLOUDFLARE_API_TOKEN: "private-token",
  });
  assert.equal(status.featureFlagEnabled, true);
  assert.equal(status.credentialsConfigured, true);
  assert.equal(status.providerConfigured, true);
  assert.equal(status.providerId, "cloudflare-grok-imagine-video");
  assert.equal(status.model, "xai/grok-imagine-video");
  assert.equal(status.codeReady, true);
  assert.equal(status.endpointContractReady, true);
  assert.equal(status.referenceImagePathReady, true);
  assert.equal(status.artifactDeliveryPathReady, true);
  assert.equal(status.artifactPersistenceEnabled, false);
  assert.equal(status.durableJobPersistenceVerified, false);
  assert.deepEqual(status.deliveryBlockers, ["video_job_persistence_not_verified"]);
  assert.equal(status.providerEntitlement, "not_verified");
  assert.equal(status.realOutputVerified, false);
  assert.deepEqual(status.blockers, []);
  assert.doesNotMatch(JSON.stringify(status), /private-account|private-token/);
});

test("reports all independent blockers when feature gate, provider and credentials are absent", () => {
  const status = getVideoGenerationReadiness({});
  assert.equal(status.enabled, false);
  assert.equal(status.featureFlagEnabled, false);
  assert.equal(status.credentialsConfigured, false);
  assert.equal(status.providerConfigured, true);
  assert.deepEqual(status.blockers, ["video_feature_disabled", "video_provider_not_configured"]);
});

test("reports persistence readiness separately from provider readiness", () => {
  const status = getVideoGenerationReadiness({
    AAHANA_VIDEO_GENERATION_ENABLED: "true",
    AAHANA_VIDEO_PERSISTENCE_ENABLED: "true",
    CLOUDFLARE_ACCOUNT_ID: "account",
    CLOUDFLARE_API_TOKEN: "token",
  });
  assert.equal(status.enabled, true);
  assert.equal(status.artifactPersistenceEnabled, true);
  assert.equal(status.realOutputVerified, false);
});


test("does not treat the persistence environment flag as proof of a durable job adapter", () => {
  const status = getVideoGenerationReadiness({
    AAHANA_VIDEO_GENERATION_ENABLED: "true",
    AAHANA_VIDEO_PERSISTENCE_ENABLED: "true",
    CLOUDFLARE_ACCOUNT_ID: "account",
    CLOUDFLARE_API_TOKEN: "token",
  });
  assert.equal(status.artifactPersistenceEnabled, true);
  assert.equal(status.durableJobPersistenceVerified, false);
  assert.deepEqual(status.deliveryBlockers, ["video_job_persistence_not_verified"]);
});


test("never reports end-to-end delivery readiness from configuration alone", () => {
  for (const env of [
    {},
    { AAHANA_VIDEO_GENERATION_ENABLED: "true", CLOUDFLARE_ACCOUNT_ID: "account", CLOUDFLARE_API_TOKEN: "token" },
    { AAHANA_VIDEO_GENERATION_ENABLED: "true", AAHANA_VIDEO_PERSISTENCE_ENABLED: "true", CLOUDFLARE_ACCOUNT_ID: "account", CLOUDFLARE_API_TOKEN: "token" },
  ]) {
    const status = getVideoGenerationReadiness(env);
    assert.equal(status.deliveryReady, false);
    assert.equal(status.durableJobPersistenceVerified, false);
    assert.equal(status.realOutputVerified, false);
  }
});
