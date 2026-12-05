/**
 * Founder-approved commercial baseline for Aahana Flow and Shield.
 *
 * Prices are catalog metadata only. This module does not create subscriptions,
 * collect payment, start trials, or decide product entitlements. Usage limits
 * and tier-specific feature gates remain unset until their exact values are
 * confirmed and implemented.
 */

export const AAHANA_TRIAL_DAYS = 3;

export const AAHANA_PLANS = Object.freeze({
  "flow-starter": Object.freeze({
    id: "flow-starter",
    product: "flow",
    name: "Flow Starter",
    priceINR: 799,
    billingInterval: "month",
    tax: "GST additional",
    limits: null,
    featureEntitlements: null,
  }),
  "flow-pro": Object.freeze({
    id: "flow-pro",
    product: "flow",
    name: "Flow Pro",
    priceINR: 1299,
    billingInterval: "month",
    tax: "GST additional",
    limits: null,
    featureEntitlements: null,
  }),
  "shield-starter": Object.freeze({
    id: "shield-starter",
    product: "shield",
    name: "Shield Starter",
    priceINR: 999,
    billingInterval: "month",
    tax: "GST additional",
    limits: null,
    featureEntitlements: null,
  }),
  "shield-pro": Object.freeze({
    id: "shield-pro",
    product: "shield",
    name: "Shield Pro",
    priceINR: 1499,
    billingInterval: "month",
    tax: "GST additional",
    limits: null,
    featureEntitlements: null,
  }),
  "flow-shield-bundle": Object.freeze({
    id: "flow-shield-bundle",
    product: "bundle",
    name: "Flow + Shield",
    priceINR: 1999,
    billingInterval: "month",
    tax: "GST additional",
    includes: Object.freeze(["flow", "shield"]),
    limits: null,
    featureEntitlements: null,
  }),
});

export function getAahanaPlan(planId) {
  if (typeof planId !== "string" || !Object.hasOwn(AAHANA_PLANS, planId)) return null;
  return AAHANA_PLANS[planId];
}

export function getAahanaCommercialBaseline() {
  return Object.freeze({
    trialDays: AAHANA_TRIAL_DAYS,
    currency: "INR",
    billingInterval: "month",
    pricesAreTaxExclusive: true,
    billingEnabled: false,
    subscriptionCreationEnabled: false,
    planLimitsConfigured: false,
  });
}
