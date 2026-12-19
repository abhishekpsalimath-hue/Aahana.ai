import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const review = JSON.parse(await readFile(new URL("../../../docs/AAHANA_500_SIGNIN_SA043_SESSION_REVOCATION_REVIEW_V1.json", import.meta.url), "utf8"));
const workspace = await readFile(new URL("../../app/assistant-workspace.jsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../../app/globals.css", import.meta.url), "utf8");
const home = await readFile(new URL("../../app/page.jsx", import.meta.url), "utf8");

test("SA-043 review is tied to the inspected mainline and canonical assignment", () => {
  assert.equal(review.task_id, "SA-043");
  assert.equal(review.workstream, "Sign-in and account journeys");
  assert.equal(review.reviewed_against_main, "89f7c4419ad531bb91e70c65b220a408fc8552d8");
  assert.equal(review.status, "partial_evidence_review");
});

test("current workspace exposes a sign-out control and records its actual behavior", () => {
  assert.match(workspace, /className="sign-out"[^>]*onClick={signOut}>Sign out/);
  assert.match(workspace, /async function signOut\(\)[\s\S]*?supabase\.auth\.signOut\(\)[\s\S]*?router\.replace\("\/login"\)/);
  assert.match(review.verified.join(" "), /no scope argument/);
  assert.match(review.verified.join(" "), /does not inspect or handle the signOut result\/error/);
});

test("sign-out control is hidden by the inspected compact layout CSS", () => {
  assert.match(styles, /\.side-label,\.side-item,\.sidebar-bottom\s*\{\s*display:none/);
  assert.match(styles, /\.shell\s*>\s*\.sidebar\s*\.sidebar-bottom\s*\{\s*display:\s*none\s*!important/);
  assert.match(review.unresolved.join(" "), /Sign out is hidden/);
});

test("protected home requires authenticated claims and sign-out routes to login", () => {
  assert.match(home, /supabase\.auth\.getClaims\(\)/);
  assert.match(home, /if \(error \|\| !claims\?\.sub\) redirect\("\/login"\)/);
  assert.ok(review.acceptance.some(item => /protected routes redirect or deny access/.test(item)));
});

test("session revocation does not claim that access JWTs instantly expire", () => {
  const evidence = review.verified.join(" ");
  assert.match(evidence, /defaults to global/);
  assert.match(evidence, /access JWTs/);
  assert.match(review.unresolved.join(" "), /unexpired access JWT/);
});

test("acceptance requires explicit scope, two sessions and stale-token negative tests", () => {
  assert.ok(review.acceptance.some(item => /scope/.test(item)));
  assert.ok(review.acceptance.some(item => /at least two sessions/.test(item)));
  assert.ok(review.acceptance.some(item => /stale refresh-token reuse/.test(item)));
  assert.equal(review.browser_device, "not_verified");
  assert.equal(review.production, "unchanged");
});
