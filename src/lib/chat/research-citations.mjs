/**
 * Normalize model citation markers to the exact URLs retrieved for this request.
 * Reject the whole answer when it contains any unverified source marker or URL.
 */
export function normalizeResearchCitations(reply, allowedUrls = []) {
  if (typeof reply !== "string" || !Array.isArray(allowedUrls) || allowedUrls.length === 0) {
    return { ok: false, content: "", reason: "missing-reply-or-sources" };
  }

  const sourceByNumber = new Map(allowedUrls.map((url, index) => [String(index + 1), url]));
  let invalidMarker = false;
  let invalidLink = false;

  let content = reply.replace(
    /\[(\d{1,2})\](?!\s*\()|【(\d{1,2})】|\(source\s+(\d{1,2})\)/gi,
    (marker, squareNumber, bracketNumber, sourceNumber) => {
      const number = squareNumber || bracketNumber || sourceNumber;
      const url = sourceByNumber.get(number);
      if (!url) {
        invalidMarker = true;
        return marker;
      }
      return "[" + number + "](" + url + ")";
    },
  );

  content = content.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    (link, label, url) => {
      const index = allowedUrls.indexOf(url);
      if (index < 0) {
        invalidLink = true;
        return link;
      }
      return "[" + (index + 1) + "](" + allowedUrls[index] + ")";
    },
  );

  const unlinkedMarkers = /\[(\d{1,2})\](?!\s*\()|【(\d{1,2})】|\(source\s+(\d{1,2})\)/gi;
  if (unlinkedMarkers.test(content)) invalidMarker = true;

  // HTML hrefs must use the exact retrieved-source allowlist, including scheme validation.
  const htmlHrefs = [...content.matchAll(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)];
  for (const match of htmlHrefs) {
    const href = match[1] ?? match[2] ?? match[3];
    if (!allowedUrls.includes(href)) invalidLink = true;
  }

  // Markdown links, bare URLs and HTML href attributes are all covered.
  // Strip only sentence punctuation before exact allowlist comparison.
  const urlTokens = [...content.matchAll(/https?:\/\/[^\s<>"')\]]+/gi)];
  for (const match of urlTokens) {
    const url = match[0].replace(/[.,!?;:]+$/, "");
    if (!allowedUrls.includes(url)) invalidLink = true;
  }

  const citationMatches = [...content.matchAll(/\[(\d+)\]\(([^)\s]+)\)/g)];
  const hasVerifiedCitation = citationMatches.some((match) => allowedUrls.includes(match[2]));
  if (invalidMarker || invalidLink || !hasVerifiedCitation) {
    return {
      ok: false,
      content,
      reason: invalidLink ? "unverified-link" : invalidMarker ? "unverified-marker" : "missing-verified-citation",
    };
  }
  return { ok: true, content, reason: null };
}
