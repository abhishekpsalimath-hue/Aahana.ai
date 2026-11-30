import test from "node:test";
import assert from "node:assert/strict";
import {
  AAHANA_PLANS,
  AAHANA_TRIAL_DAYS,
  getAahanaCommercialBaseline,
  getAahanaPlan,
} from "./plan-catalog.mjs";

test("preserves the agreed Flow, Shield and bundle price baseline", () => {
  assert.equal(AAHANA_PLANS["flow-starter"].priceINR, 799);
  assert.equal(AAHANA_PLANS["flow-pro"].priceINR, 1299);
  assert.equal(AAHANA_PLANS["shield-starter"].priceINR, 999);
  assert.equal(AAHANA_PLANS["shield-pro"].priceINR, 1499);
  assert.equal(AAHANA_PLANS["flow-shield-bundle"].priceINR, 1999);
  assert.equal(AAHANA_TRIAL_DAYS, 3);
});

test("does not invent tier limits or enable billing", () => {
  for (const plan of Object.values(AAHANA_PLANS)) {
    assert.equal(plan.limits, null);
    assert.equal(plan.featureEntitlements, null);
  }
  const baseline = getAahanaCommercialBaseline();
  assert.equal(baseline.billingEnabled, false);
  assert.equal(baseline.subscriptionCreationEnabled, false);
  assert.equal(baseline.planLimitsConfigured, false);
});

test("returns known plans only and keeps the catalog immutable", () => {
  assert.equal(getAahanaPlan("flow-pro").priceINR, 1299);
  assert.equal(getAahanaPlan("unknown"), null);
  assert.equal(Object.isFrozen(AAHANA_PLANS), true);
});
