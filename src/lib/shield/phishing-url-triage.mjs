const MAX_URL_LENGTH = 2048;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;
const ENCODED_DELIMITERS = /%(?:2f|5c|00|0d|0a)/i;

function isIpLiteral(hostname) {
  const host = hostname.startsWith("[") && hostname.endsWith("]")
    ? hostname.slice(1, -1)
    : hostname;
  if (host.includes(":")) return true;
  const parts = host.split(".");
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

function signal(code, label, detail) {
  return Object.freeze({ code, label, detail });
}

/**
 * Performs bounded, offline URL triage only.
 * It never opens the URL, resolves DNS, follows redirects, fetches content,
 * checks reputation feeds, or scans downloaded files.
 */
export function analyzePhishingUrl(input) {
  if (typeof input !== "string" || input.length === 0) {
    return { ok: false, error: "Enter a URL to review." };
  }
  if (input.length > MAX_URL_LENGTH) {
    return { ok: false, error: "URL is too long to review (maximum 2,048 characters)." };
  }
  if (input !== input.trim() || /\s/u.test(input) || CONTROL_CHARACTERS.test(input) || input.includes("\\")) {
    return { ok: false, error: "The URL contains whitespace, control characters, or ambiguous separators." };
  }

  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    return { ok: false, error: "Enter a complete, valid URL including its scheme." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "Only HTTP and HTTPS URLs can be reviewed." };
  }
  if (!parsed.hostname) {
    return { ok: false, error: "The URL must contain a hostname." };
  }

  const host = parsed.hostname.toLowerCase();
  const signals = [];
  if (parsed.protocol === "http:") {
    signals.push(signal("unencrypted-http", "Unencrypted HTTP connection", "The connection is not protected by HTTPS, so traffic can be observed or modified in transit."));
  }
  if (parsed.username || parsed.password) {
    signals.push(signal("embedded-credentials", "Credentials embedded in URL", "The authority section contains a username or password. This can disguise the actual destination."));
  }
  const hostnameWithoutRootDot = host.endsWith(".") ? host.slice(0, -1) : host;
  if (hostnameWithoutRootDot === "localhost" || hostnameWithoutRootDot.endsWith(".localhost") || hostnameWithoutRootDot.endsWith(".local") || hostnameWithoutRootDot.endsWith(".internal") || hostnameWithoutRootDot.endsWith(".test") || hostnameWithoutRootDot.endsWith(".invalid")) {
    signals.push(signal("non-public-hostname", "Local or reserved hostname", "This hostname uses a local-only or reserved suffix and may not identify a public website. Verify the destination through a trusted channel."));
  }
  if (isIpLiteral(host)) {
    signals.push(signal("ip-literal-host", "IP-address destination", "The URL points directly to an IP literal rather than a named domain."));
  }
  if (host.split(".").some((label) => label.startsWith("xn--"))) {
    signals.push(signal("punycode-host", "Internationalized hostname", "The hostname contains a punycode label. Check for look-alike characters before trusting it."));
  }
  const expectedPort = parsed.protocol === "https:" ? "443" : "80";
  if (parsed.port && parsed.port !== expectedPort) {
    signals.push(signal("non-standard-port", "Non-standard web port", "The URL uses a port other than the conventional port for its scheme."));
  }
  if (host.split(".").filter(Boolean).length > 4) {
    signals.push(signal("deep-subdomain", "Unusually deep hostname", "The hostname has more than four labels; inspect which domain actually controls the destination."));
  }
  if (ENCODED_DELIMITERS.test(parsed.pathname)) {
    signals.push(signal("encoded-delimiter", "Encoded path delimiter", "The path contains encoded slash, backslash, NUL, or line-break characters."));
  }
  if (input.length > 512) {
    signals.push(signal("long-url", "Unusually long URL", "Long URLs can obscure the meaningful destination or action."));
  }

  return Object.freeze({
    ok: true,
    hostname: host,
    protocol: parsed.protocol.slice(0, -1),
    assessment: signals.length ? "review_required" : "no_obvious_indicators",
    signals: Object.freeze(signals),
    networkActivity: false,
    pageFetched: false,
    reputationChecked: false,
    limitations: "Heuristic triage only. No DNS lookup, network request, redirect follow, reputation check, page inspection, or file scan was performed.",
  });
}
