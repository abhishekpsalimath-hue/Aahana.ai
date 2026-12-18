import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);
const activeUrl = new URL("docs/AAHANA_50_ISOLATED_DAILY_ASSIGNMENTS_2026-12-10.md", root);
const reserveUrl = new URL("docs/AAHANA_NEXT_50_QUEUED_ASSIGNMENTS.md", root);
const reconciliationUrl = new URL("docs/AAHANA_500_TASK_LEDGER_RECONCILIATION_V1.md", root);

function parseLegacyRows(markdown) {
  const lines = markdown.split(/\r?\n/).filter((line) => line.startsWith("|"));
  const header = lines.find((line) => line.includes("Stable ID") && line.includes("Workstream"));
  assert.ok(header, "legacy ledger header must exist");
  const headers = header.split("|").slice(1, -1).map((cell) => cell.trim());
  const idIndex = headers.indexOf("Stable ID");
  const workstreamIndex = headers.indexOf("Workstream");
  return lines
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()))
    .filter((cells) => /^[A-Z]+-\d{2}$/.test(cells[idIndex] || ""))
    .map((cells) => ({ id: cells[idIndex], workstream: cells[workstreamIndex] }));
}

function parseCrosswalk(markdown) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.includes("| Workstream | Active candidates |"));
  assert.ok(start >= 0, "crosswalk allocation table must exist");
  const result = new Map();
  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith("|")) break;
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    if (cells.length !== 5 || !/^\d+$/.test(cells[1]) || ["Ten non-Student workstreams", "Programme total"].includes(cells[0])) continue;
    result.set(cells[0], {
      active: Number(cells[1]),
      reserve: Number(cells[2]),
      legacy: Number(cells[3]),
      newSlots: Number(cells[4].replace("*", "")),
    });
  }
  return result;
}

test("500-task reconciliation arithmetic matches the preserved 50+50 legacy ledgers", async () => {
  const [activeMarkdown, reserveMarkdown, reconciliation] = await Promise.all([
    readFile(activeUrl, "utf8"),
    readFile(reserveUrl, "utf8"),
    readFile(reconciliationUrl, "utf8"),
  ]);
  const active = parseLegacyRows(activeMarkdown);
  const reserve = parseLegacyRows(reserveMarkdown);
  assert.equal(active.length, 50);
  assert.equal(reserve.length, 50);
  const allIds = [...active, ...reserve].map((row) => row.id);
  assert.equal(new Set(allIds).size, 100, "legacy active/reserve IDs must remain unique");

  const actual = new Map();
  for (const row of active) {
    const entry = actual.get(row.workstream) || { active: 0, reserve: 0 };
    entry.active += 1;
    actual.set(row.workstream, entry);
  }
  for (const row of reserve) {
    const entry = actual.get(row.workstream) || { active: 0, reserve: 0 };
    entry.reserve += 1;
    actual.set(row.workstream, entry);
  }

  const crosswalk = parseCrosswalk(reconciliation);
  const targets = new Map([
    ["Core Assistant", 44],
    ["Files and documents", 44],
    ["Creative Intelligence", 44],
    ["Multilingual and voice", 44],
    ["Aahana self-build", 44],
    ["Assistance experience", 44],
    ["Universe", 44],
    ["Sign-in and account journeys", 44],
    ["Aahana Flow", 44],
    ["Aahana Shield", 44],
    ["Student Mode", 60],
  ]);
  assert.equal(crosswalk.size, 11);
  let legacyTotal = 0;
  let newSlotsTotal = 0;
  for (const [workstream, target] of targets) {
    const counts = actual.get(workstream) || { active: 0, reserve: 0 };
    const recorded = crosswalk.get(workstream);
    assert.ok(recorded, "missing crosswalk row for " + workstream);
    const legacy = counts.active + counts.reserve;
    const expectedNew = target - legacy;
    assert.equal(recorded.active, counts.active, workstream + " active count");
    assert.equal(recorded.reserve, counts.reserve, workstream + " reserve count");
    assert.equal(recorded.legacy, legacy, workstream + " legacy count");
    assert.equal(recorded.newSlots, expectedNew, workstream + " new-slot arithmetic");
    assert.ok(expectedNew >= 0, workstream + " exceeds its founder-approved allocation");
    legacyTotal += legacy;
    newSlotsTotal += expectedNew;
  }
  assert.equal(legacyTotal, 100);
  assert.equal(newSlotsTotal, 400);
  assert.equal(legacyTotal + newSlotsTotal, 500);
  assert.ok(reconciliation.includes("working reconciliation paper, not the canonical 500-assignment ledger"));
  assert.ok(reconciliation.includes("Historical `STUDENT-01` remains archived"));
});

test("legacy Student Mode archive is not counted as a writable assignment", async () => {
  const [activeMarkdown, reserveMarkdown] = await Promise.all([
    readFile(activeUrl, "utf8"),
    readFile(reserveUrl, "utf8"),
  ]);
  const active = parseLegacyRows(activeMarkdown);
  const reserve = parseLegacyRows(reserveMarkdown);
  assert.equal([...active, ...reserve].filter((row) => row.id === "STUDENT-01").length, 0);
  assert.ok(activeMarkdown.includes("`STUDENT-01`"));
  assert.ok(reserveMarkdown.includes("Student Mode is excluded from writable scope."));
});
