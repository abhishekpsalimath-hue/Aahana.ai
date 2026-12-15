import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../../app/api/shield/evidence/route.js", import.meta.url), "utf8");

test("Shield evidence reads authenticate before validating UUID and querying", () => {
  const auth = route.indexOf("await supabase.auth.getUser()");
  const guard = route.indexOf('if (!UUID.test(assessmentId || ""))');
  const query = route.indexOf('supabase.from("shield_evidence_reviews")');
  assert.ok(auth >= 0 && guard > auth && query > guard);
  assert.match(route, /A valid assessment ID is required\./);
});

test("Shield evidence writes reject malformed assessment IDs before owner lookup", () => {
  const validation = route.indexOf('!UUID.test(assessmentId || "") || typeof controlId');
  const ownerLookup = route.indexOf('supabase.from("shield_assessments")');
  assert.ok(validation >= 0 && ownerLookup > validation);
  assert.match(route, /\.eq\("user_id", user\.id\)/);
});

test("reviewer reads remain RLS-scoped instead of trusting browser-supplied owner IDs", () => {
  const getRoute = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
  assert.match(getRoute, /\.eq\("assessment_id", assessmentId\)/);
  assert.doesNotMatch(getRoute, /\.eq\("user_id",\s*(?:request|body|searchParams)/);
});

test("independently verified evidence cannot be overwritten by an owner write", () => {
  assert.match(route, /existingReview\?\.evidence_classification === "independently_verified"/);
  assert.match(route, /status: 409/);
  assert.match(route, /evidence_classification: "self_attested", verifier_id: null/);
});
