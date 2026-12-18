import test from "node:test";
import assert from "node:assert/strict";
import { normalizeResearchCitations } from "./research-citations.mjs";

const sources = ["https://example.com/one", "https://example.org/two"];

test("converts supported numbered citation markers to exact retrieved URLs", () => {
  const result = normalizeResearchCitations("Evidence [1] and 【2】 support this.", sources);
  assert.equal(result.ok, true);
  assert.equal(result.content, "Evidence [1](https://example.com/one) and [2](https://example.org/two) support this.");
});

test("canonicalizes a model link that exactly matches a retrieved URL", () => {
  const result = normalizeResearchCitations("See [the source](https://example.org/two).", sources);
  assert.equal(result.ok, true);
  assert.equal(result.content, "See [2](https://example.org/two).");
});

test("rejects an unverified link even when another citation is valid", () => {
  const result = normalizeResearchCitations("Verified [1], but also [unsupported](https://attacker.example/fake).", sources);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "unverified-link");
});

test("rejects unknown numbered markers instead of leaving them in the answer", () => {
  const result = normalizeResearchCitations("Supported [1], unsupported [9].", sources);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "unverified-marker");
});

test("rejects answers without a verifiable citation", () => {
  assert.equal(normalizeResearchCitations("No sources cited.", sources).reason, "missing-verified-citation");
  assert.equal(normalizeResearchCitations("Claim [1].", []).reason, "missing-reply-or-sources");
});

test("accepts source-N parenthetical citation format", () => {
  const result = normalizeResearchCitations("The report confirms this (source 1).", sources);
  assert.equal(result.ok, true);
  assert.equal(result.content, "The report confirms this [1](https://example.com/one).");
});


test("rejects an unverified bare URL even when a valid citation is present", () => {
  const result = normalizeResearchCitations(
    "Verified [1], but see https://attacker.example/unsupported for more.",
    sources,
  );
  assert.equal(result.ok, false);
  assert.equal(result.reason, "unverified-link");
});

test("accepts a bare URL only when it exactly matches a retrieved source", () => {
  const result = normalizeResearchCitations(
    "Verified [1], with source https://example.org/two.",
    sources,
  );
  assert.equal(result.ok, true);
});

test("rejects an unverified HTML href URL", () => {
  const result = normalizeResearchCitations(
    'Verified [1], but <a href="https://attacker.example/unsupported">another source</a>.',
    sources,
  );
  assert.equal(result.ok, false);
  assert.equal(result.reason, "unverified-link");
});


test("rejects non-HTTP and script-scheme HTML href values", () => {
  const result = normalizeResearchCitations(
    'Verified [1], but <a href="javascript:alert(1)">unsafe</a>.',
    sources,
  );
  assert.equal(result.ok, false);
  assert.equal(result.reason, "unverified-link");
});

test("rejects relative HTML hrefs that are not retrieved sources", () => {
  const result = normalizeResearchCitations(
    'Verified [1], but <a href="/internal/source">another source</a>.',
    sources,
  );
  assert.equal(result.ok, false);
  assert.equal(result.reason, "unverified-link");
});


test("rejects an unquoted unsafe HTML href", () => {
  const result = normalizeResearchCitations(
    "Verified [1], but <a href=javascript:alert(1)>unsafe</a>.",
    sources,
  );
  assert.equal(result.ok, false);
  assert.equal(result.reason, "unverified-link");
});
