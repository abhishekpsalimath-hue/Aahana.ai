import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../../app/api/shield/evidence/route.js", import.meta.url), "utf8");

test("Shield evidence GET authenticates, validates UUID, then queries", () => {
  const getRoute = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
  const auth = getRoute.indexOf("await supabase.auth.getUser()");
  const validation = getRoute.indexOf('!UUID.test(assessmentId || "")');
  const query = getRoute.indexOf('supabase.from("shield_evidence_reviews")');
  assert.ok(auth >= 0 && validation > auth && query > validation);
  assert.match(getRoute, /A valid assessment ID is required\./);
});

test("Shield evidence POST rejects malformed assessment UUID before assessment lookup", () => {
  const postRoute = route.slice(route.indexOf("export async function POST"));
  const auth = postRoute.indexOf("await supabase.auth.getUser()");
  const validation = postRoute.indexOf('!UUID.test(assessmentId || "")');
  const lookup = postRoute.indexOf('supabase.from("shield_assessments")');
  assert.ok(auth >= 0 && validation > auth && lookup > validation);
});
