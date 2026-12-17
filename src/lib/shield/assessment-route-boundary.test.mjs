import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../../app/api/shield/evidence/route.js", import.meta.url), "utf8");

test("Shield evidence reads authenticate and validate a UUID before querying", () => {
  const auth = route.indexOf("await supabase.auth.getUser()");
  const guard = route.indexOf("if (!UUID.test(assessmentId || \"\"))");
  const query = route.indexOf('supabase.from("shield_evidence_reviews")');
  assert.ok(auth >= 0 && guard > auth && query > guard);
  assert.match(route, /Please sign in\./);
  assert.match(route, /A valid assessment ID is required\./);
});

test("Shield evidence writes accept only UUID assessment IDs before owner lookup", () => {
  assert.match(route, /!UUID\.test\(assessmentId \|\| \"\"\)/);
  const validation = route.indexOf("!UUID.test(assessmentId || \"\") || typeof controlId");
  const ownerLookup = route.indexOf('supabase.from("shield_assessments")');
  assert.ok(validation >= 0 && ownerLookup > validation);
  assert.match(route, /\.eq\("user_id", user\.id\)/);
});

test("reviewer reads remain RLS-scoped instead of trusting a browser-supplied owner ID", () => {
  const getStart = route.indexOf("export async function GET");
  const postStart = route.indexOf("export async function POST");
  const getRoute = route.slice(getStart, postStart);
  assert.match(getRoute, /\.eq\("assessment_id", assessmentId\)/);
  assert.doesNotMatch(getRoute, /\.eq\("user_id",\s*(?:request|body|searchParams)/);
  assert.match(getRoute, /explicitly authorized reviewers/);
});

test("evidence writes cannot replace independently verified records", () => {
  assert.match(route, /existingReview\?\.evidence_classification === "independently_verified"/);
  assert.match(route, /status: 409/);
  assert.match(route, /evidence_classification: "self_attested", verifier_id: null/);
});
