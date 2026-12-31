import test from "node:test";
import assert from "node:assert/strict";
import { filterWorkflowTemplates } from "./workflow-template-search.mjs";

const templates = [
  { id: "enquiries", name: "New enquiry follow-up", category: "Sales", detail: "Prepare a response to a new enquiry." },
  { id: "invoice", name: "Invoice review", category: "Finance ops", detail: "Validate invoice fields and exceptions." },
  { id: "inventory", name: "Inventory count", category: "Warehouse", detail: "Review stock variances." },
];

test("searches starter names case-insensitively and trims the query", () => {
  assert.deepEqual(filterWorkflowTemplates(templates, "  INVOICE "), [templates[1]]);
});

test("searches category and descriptive task text", () => {
  assert.deepEqual(filterWorkflowTemplates(templates, "warehouse"), [templates[2]]);
  assert.deepEqual(filterWorkflowTemplates(templates, "stock variances"), [templates[2]]);
});

test("blank or non-string queries return every starter in original order", () => {
  assert.deepEqual(filterWorkflowTemplates(templates, "  "), templates);
  assert.deepEqual(filterWorkflowTemplates(templates, null), templates);
});

test("search does not mutate the source catalogue", () => {
  const original = templates.slice();
  filterWorkflowTemplates(templates, "sales");
  assert.deepEqual(templates, original);
  assert.notEqual(filterWorkflowTemplates(templates, ""), templates);
});

test("malformed catalogue values fail closed", () => {
  assert.deepEqual(filterWorkflowTemplates(null, "sales"), []);
  assert.deepEqual(filterWorkflowTemplates([null, "sales", { name: "Sales" }], "sales"), [{ name: "Sales" }]);
});
