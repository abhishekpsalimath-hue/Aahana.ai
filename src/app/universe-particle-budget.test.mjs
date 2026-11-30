import test from "node:test";
import assert from "node:assert/strict";
import { getUniverseParticleBudget } from "../components/universe-particle-budget.mjs";

test("desktop receives more than twenty thousand visible star particles", () => {
  const budget = getUniverseParticleBudget();
  assert.equal(budget.starCount + budget.nearStarCount, 22400);
  assert.ok(budget.nearStarCount > 10000);
});

test("compact devices retain the existing bounded mobile particle budget", () => {
  assert.deepEqual(getUniverseParticleBudget({ compact: true }), { starCount: 1500, nearStarCount: 2200 });
});

test("low-power devices retain the lowest particle budget", () => {
  assert.deepEqual(getUniverseParticleBudget({ lowPower: true, compact: true }), { starCount: 1100, nearStarCount: 1200 });
});
