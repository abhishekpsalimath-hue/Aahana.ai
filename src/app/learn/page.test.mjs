import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./page.jsx", import.meta.url), "utf8");

test("Student Mode stays request-bound and dynamically rendered", () => {
  assert.match(source, /export const dynamic = ["']force-dynamic["']/);
  assert.match(source, /export const revalidate = 0/);
  assert.ok(source.indexOf("await connection()") >= 0);
  assert.ok(source.indexOf("await connection()") < source.indexOf("await createClient()"));
});

test("Student Mode fails closed when verified claims are missing or invalid", () => {
  assert.match(source, /await supabase\.auth\.getClaims\(\)/);
  assert.match(source, /if \(error \|\| !claims\?\.sub\) redirect\(["']\/login["']\)/);
  assert.doesNotMatch(source, /supabase\.auth\.getUser\(\)/);
});

test("Student Mode passes only a string email claim to the existing learning studio", () => {
  assert.match(source, /typeof claims\.email === ["']string["'] \? claims\.email : ["']["']/);
  assert.match(source, /<LearningStudio userEmail=\{typeof claims\.email === ["']string["'] \? claims\.email : ["']["']\} \/>/);
});
