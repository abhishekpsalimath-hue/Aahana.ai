import test from "node:test";
import assert from "node:assert/strict";
import { analyzePhishingUrl } from "./phishing-url-triage.mjs";

test("ordinary HTTPS URL is reported as no obvious indicators, never as safe", () => {
  const result = analyzePhishingUrl("https://example.com/account");
  assert.equal(result.ok, true);
  assert.equal(result.assessment, "no_obvious_indicators");
  assert.equal("safe" in result, false);
  assert.equal(result.networkActivity, false);
  assert.equal(result.pageFetched, false);
  assert.equal(result.reputationChecked, false);
  assert.equal(result.hostname, "example.com");
});

test("flags embedded credentials and IP-literal destinations", () => {
  assert.ok(analyzePhishingUrl("https://user:pass@example.com/login").signals.some((item) => item.code === "embedded-credentials"));
  assert.ok(analyzePhishingUrl("http://192.0.2.10/login").signals.some((item) => item.code === "ip-literal-host"));
  assert.ok(analyzePhishingUrl("https://[2001:db8::1]/").signals.some((item) => item.code === "ip-literal-host"));
});

test("flags unencrypted HTTP and ports that do not match the URL scheme", () => {
  assert.ok(analyzePhishingUrl("http://example.com/login").signals.some((item) => item.code === "unencrypted-http"));
  assert.ok(analyzePhishingUrl("https://example.com:80/").signals.some((item) => item.code === "non-standard-port"));
  assert.ok(analyzePhishingUrl("http://example.com:443/").signals.some((item) => item.code === "non-standard-port"));
  assert.equal(analyzePhishingUrl("https://example.com:443/").signals.some((item) => item.code === "non-standard-port"), false);
  assert.equal(analyzePhishingUrl("http://example.com:80/").signals.some((item) => item.code === "non-standard-port"), false);
});

test("flags punycode, unusual ports, deep hostnames, and encoded delimiters", () => {
  assert.ok(analyzePhishingUrl("https://xn--pple-43d.example/").signals.some((item) => item.code === "punycode-host"));
  assert.ok(analyzePhishingUrl("https://example.com:8443/").signals.some((item) => item.code === "non-standard-port"));
  assert.ok(analyzePhishingUrl("https://a.b.c.d.e.example.com/").signals.some((item) => item.code === "deep-subdomain"));
  assert.ok(analyzePhishingUrl("https://example.com/%2f%0a").signals.some((item) => item.code === "encoded-delimiter"));
});

test("rejects malformed, unsupported, ambiguous, and oversized inputs", () => {
  for (const value of [
    "",
    "javascript:alert(1)",
    "file:///etc/passwd",
    "https://example.com\\@evil.test",
    " https://example.com/",
    "https://exa mple.com/",
    "https://example.com/\u0000",
    "x".repeat(2049),
  ]) {
    assert.equal(analyzePhishingUrl(value).ok, false, String(value).slice(0, 60));
  }
});

test("does not follow or fetch destinations and returns only the hostname", () => {
  const result = analyzePhishingUrl("https://example.com/path?token=private#fragment");
  assert.equal(result.hostname, "example.com");
  assert.equal("url" in result, false);
  assert.equal(result.networkActivity, false);
  assert.equal(result.pageFetched, false);
  assert.equal(result.reputationChecked, false);
});


test("flags local-only and reserved hostnames without treating them as public destinations", () => {
  for (const host of [
    "localhost",
    "localhost.",
    "admin.localhost",
    "printer.local.",
    "printer.local",
    "vault.internal",
    "staging.test",
    "example.invalid",
  ]) {
    const result = analyzePhishingUrl(`https://${host}/`);
    assert.equal(result.ok, true);
    assert.ok(result.signals.some((item) => item.code === "non-public-hostname"), host);
    assert.equal(result.assessment, "review_required");
  }
  assert.equal(
    analyzePhishingUrl("https://example.com/").signals.some((item) => item.code === "non-public-hostname"),
    false,
  );
});


test("flags WHATWG-normalized alternate IPv4 host representations", () => {
  // The URL parser canonicalizes legacy integer, hexadecimal, octal and
  // shortened IPv4 forms before hostname inspection. Keep that normalization
  // covered so these forms cannot bypass the IP-literal warning.
  for (const host of [
    "2130706433",
    "0x7f000001",
    "0177.1",
    "127.1",
  ]) {
    const result = analyzePhishingUrl(`https://${host}/login`);
    assert.equal(result.ok, true, host);
    assert.equal(result.hostname, "127.0.0.1", host);
    assert.ok(result.signals.some((item) => item.code === "ip-literal-host"), host);
    assert.equal(result.assessment, "review_required");
  }
});
