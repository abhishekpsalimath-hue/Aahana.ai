import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("company workforce page requires an authenticated owner session", async () => {
  const page = await readFile(new URL("./page.jsx", import.meta.url), "utf8");
  assert.match(page, /createClient/);
  assert.match(page, /auth\.getClaims\(\)/);
  assert.match(page, /redirect\("\/login"\)/);
});

test("workforce UI renders the separate registry and clearly reports inactive workers", async () => {
  const source = await readFile(new URL("./workforce-workspace.jsx", import.meta.url), "utf8");
  assert.match(source, /COMPANY_WORKFORCE_ROLE_TEMPLATES/);
  assert.match(source, /COMPANY_WORKFORCE_DEPARTMENTS/);
  assert.match(source, /getCompanyWorkforceRegistrySummary/);
  assert.match(source, /Workers provisioned/);
  assert.match(source, /Autonomous execution is disabled/);
  assert.match(source, /Aahana agents and Bii's two specialist seats/);
  assert.match(source, /departmentFilter/);
});

test("Agent workspace links to the separate company workforce dashboard", async () => {
  const source = await readFile(new URL("../agent/agent-workspace.jsx", import.meta.url), "utf8");
  assert.match(source, /href="\/workforce"/);
});
