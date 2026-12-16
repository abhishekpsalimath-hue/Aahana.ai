import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../../app/api/shield/evidence/route.js", import.meta.url), "utf8");
const historyRoute = await readFile(new URL("../../app/api/shield/history/route.js", import.meta.url), "utf8");
const reviewersRoute = await readFile(new URL("../../app/api/shield/reviewers/route.js", import.meta.url), "utf8");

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

test("Shield verification history authenticates and validates assessment UUID before querying", () => {
  const auth = historyRoute.indexOf("await supabase.auth.getUser()");
  const guard = historyRoute.indexOf('if (!assessmentId || !UUID.test(assessmentId))');
  const query = historyRoute.indexOf('supabase.from("shield_verification_events")');
  assert.ok(auth >= 0 && guard > auth && query > guard);
  assert.match(historyRoute, /\.eq\("assessment_id", assessmentId\)/);
});

test("reviewer assignment reads derive both permitted identities from the authenticated session", () => {
  const getRoute = reviewersRoute.slice(reviewersRoute.indexOf("export async function GET"), reviewersRoute.indexOf("export async function POST"));
  assert.match(getRoute, /\.or\(\x60owner_id\.eq\.\$\{user\.id\},reviewer_id\.eq\.\$\{user\.id\}\x60\)/);
  assert.doesNotMatch(getRoute, /request\.json|searchParams\.get\(["'](?:ownerId|reviewerId)["']\)/);
});

test("reviewer authorization mutations delegate owner checks to server-side RPCs", () => {
  const postRoute = reviewersRoute.slice(reviewersRoute.indexOf("export async function POST"), reviewersRoute.indexOf("export async function DELETE"));
  const deleteRoute = reviewersRoute.slice(reviewersRoute.indexOf("export async function DELETE"));
  assert.match(postRoute, /supabase\.rpc\("authorize_shield_reviewer"/);
  assert.match(deleteRoute, /supabase\.rpc\("revoke_shield_reviewer"/);
  assert.match(postRoute, /reviewerId === user\.id/);
  assert.match(deleteRoute, /reviewerId === user\.id/);
});

const assessmentsRoute = await readFile(new URL("../../app/api/shield/assessments/route.js", import.meta.url), "utf8");
const verifyRoute = await readFile(new URL("../../app/api/shield/verify/route.js", import.meta.url), "utf8");

test("assessment listing authenticates and scopes owner and reviewer queries to the session", () => {
  const auth = assessmentsRoute.indexOf("await supabase.auth.getUser()");
  const ownedQuery = assessmentsRoute.indexOf('supabase.from("shield_assessments")');
  const ownerFilter = assessmentsRoute.indexOf('.eq("user_id", user.id)', ownedQuery);
  const grantQuery = assessmentsRoute.indexOf('supabase.from("shield_reviewer_authorizations")');
  const reviewerFilter = assessmentsRoute.indexOf('.eq("reviewer_id", user.id)', grantQuery);
  assert.ok(auth >= 0 && ownedQuery > auth && ownerFilter > ownedQuery);
  assert.ok(grantQuery > ownerFilter && reviewerFilter > grantQuery);
  assert.doesNotMatch(assessmentsRoute, /\.eq\("(?:user_id|reviewer_id)",\s*(?:body|request|searchParams)/);
});

test("assessment creation assigns ownership from the authenticated session", () => {
  const auth = assessmentsRoute.indexOf("await supabase.auth.getUser()");
  const insert = assessmentsRoute.indexOf('supabase.from("shield_assessments").insert({');
  const ownerAssignment = assessmentsRoute.indexOf("user_id: user.id", insert);
  assert.ok(auth >= 0 && insert > auth && ownerAssignment > insert);
  assert.doesNotMatch(assessmentsRoute, /user_id:\s*body\./);
});

test("independent verification authenticates, validates evidence UUID, then calls the guarded RPC", () => {
  const auth = verifyRoute.indexOf("await supabase.auth.getUser()");
  const validation = verifyRoute.indexOf('!UUID.test(evidenceReviewId || "")');
  const rpc = verifyRoute.indexOf('supabase.rpc("record_shield_independent_verification"');
  assert.ok(auth >= 0 && validation > auth && rpc > validation);
  assert.match(verifyRoute, /status: denied \? 403 : 500/);
});
