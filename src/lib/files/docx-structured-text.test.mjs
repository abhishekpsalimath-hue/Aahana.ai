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
