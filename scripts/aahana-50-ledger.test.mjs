import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const ledgerUrl = new URL("../docs/AAHANA_50_ISOLATED_DAILY_ASSIGNMENTS_2026-12-10.md", import.meta.url);

test("canonical Aahana assignment ledger contains 50 owned, unique and balanced assignments", async () => {
  const markdown = await readFile(ledgerUrl, "utf8");
  const lines = markdown.split(/\r?\n/);
  const tableLines = lines.filter((line) => /^\|/.test(line));
  const header = tableLines.find((line) => line.includes("Stable ID") && line.includes("Workstream"));
  assert.ok(header, "ledger table header must exist");

  const headers = header.split("|").slice(1, -1).map((cell) => cell.trim());
  assert.equal(headers.length, 11, "header must define all 11 documented fields");
  const ownerIndex = headers.indexOf("Owner");
  const workstreamIndex = headers.indexOf("Workstream");
  const statusIndex = headers.indexOf("Status");
  assert.ok(ownerIndex >= 0 && workstreamIndex >= 0 && statusIndex >= 0);

  const rows = tableLines
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()))
    .filter((cells) => /^[A-Z]+-\d{2}$/.test(cells[0] ?? ""));

  assert.equal(rows.length, 50, "exactly 50 stable assignments must be present");
  assert.ok(rows.every((cells) => cells.length === headers.length), "every assignment must match the header width");
  assert.ok(rows.every((cells) => cells[ownerIndex] === "Aahana engineering agent"), "every assignment must have an explicit owner");

  const ids = rows.map((cells) => cells[0]);
  assert.equal(new Set(ids).size, 50, "assignment IDs must be unique");

  const expectedWorkstreams = [
    "Core Assistant",
    "Creative Intelligence",
    "Aahana self-build",
    "Aahana Flow",
    "Aahana Shield",
    "Files and documents",
    "Multilingual and voice",
    "Assistance experience",
    "Universe",
    "Sign-in and account journeys",
  ];
  const counts = new Map(expectedWorkstreams.map((name) => [name, 0]));
  for (const cells of rows) {
    const workstream = cells[workstreamIndex];
    assert.ok(counts.has(workstream), `unexpected or protected workstream: ${workstream}`);
    counts.set(workstream, counts.get(workstream) + 1);
    assert.ok(["queued", "ready", "in progress", "blocked", "proposed", "verified"].includes(cells[statusIndex]), `invalid status for ${cells[0]}`);
  }
  for (const [workstream, count] of counts) {
    assert.ok(count > 0, `${workstream} must have at least one assignment`);
  }
  assert.ok(!markdown.includes("| Student Mode |"), "Student Mode must remain outside the writable assignment ledger");
});
