import test from "node:test";
import assert from "node:assert/strict";
import { htmlToStructuredDocumentText } from "./docx-structured-text.mjs";

test("preserves DOCX table rows and separates cell values", () => {
  const html = "<p>Inventory report</p><table><tr><td><p>SKU</p></td><td><p>Qty</p></td></tr><tr><td><p>ABC-1</p></td><td><p>12</p></td></tr></table>";
  assert.equal(
    htmlToStructuredDocumentText(html),
    "Inventory report\n[TABLE ROW] SKU | Qty\n[TABLE ROW] ABC-1 | 12",
  );
});

test("preserves separate paragraphs within one table cell", () => {
  const html = "<table><tr><td><p>First paragraph</p><p>Second paragraph</p></td><td><p>Next cell</p></td></tr></table>";
  assert.equal(
    htmlToStructuredDocumentText(html),
    "[TABLE ROW] First paragraph\nSecond paragraph | Next cell",
  );
});

test("preserves explicit line breaks within a table cell", () => {
  const html = "<table><tr><td>Line one<br/>Line two</td><td>Other cell</td></tr></table>";
  assert.equal(
    htmlToStructuredDocumentText(html),
    "[TABLE ROW] Line one\nLine two | Other cell",
  );
});

test("decodes named and numeric entities without losing ordinary text", () => {
  assert.equal(
    htmlToStructuredDocumentText("<p>R&amp;D &lt;draft&gt; &#49; &#x32;</p>"),
    "R&D <draft> 1 2",
  );
});

test("handles empty and non-string inputs", () => {
  assert.equal(htmlToStructuredDocumentText(""), "");
  assert.equal(htmlToStructuredDocumentText(null), "");
  assert.equal(htmlToStructuredDocumentText("<table></table>"), "");
});

test("retains readable text from partially malformed DOCX table HTML", () => {
  const html = "<table><tr><td><p>Alpha <strong>bold</td><td>Beta</tr>";
  assert.equal(
    htmlToStructuredDocumentText(html),
    "[TABLE ROW] Alpha bold | Beta",
  );
});

test("leaves unknown and invalid numeric entities intact", () => {
  assert.equal(
    htmlToStructuredDocumentText("<p>A &unknown; B &#xZZ; C &#1114112;</p>"),
    "A &unknown; B &#xZZ; C &#1114112;",
  );
});


test("preserves invalid numeric entities that point to UTF-16 surrogate code points", () => {
  assert.equal(
    htmlToStructuredDocumentText("<p>Before &#xD800; middle &#55296; after</p>"),
    "Before &#xD800; middle &#55296; after",
  );
});


test("keeps headings, paragraphs and list items separated without blank-line inflation", () => {
  const html = "<h1>Quarterly report</h1><p>Summary paragraph</p><ul><li>First item</li><li>Second item</li></ul><p>Closing note</p>";
  assert.equal(
    htmlToStructuredDocumentText(html),
    "Quarterly report\nSummary paragraph\nFirst item\nSecond item\nClosing note",
  );
});

test("preserves multilingual Unicode and punctuation across paragraphs and table cells", () => {
  const html = "<p>ಕನ್ನಡ — हिंदी, 中文; café 😀</p><table><tr><td><p>ವಸ್ತು</p></td><td><p>₹ 1,200</p></td></tr></table>";
  const text = htmlToStructuredDocumentText(html);
  assert.ok(text.includes("ಕನ್ನಡ — हिंदी, 中文; café 😀"));
  assert.ok(text.includes("[TABLE ROW] ವಸ್ತು | ₹ 1,200"));
});
