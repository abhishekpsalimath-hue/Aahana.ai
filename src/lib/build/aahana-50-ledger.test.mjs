import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const ledgerUrl = new URL("../../../docs/AAHANA_50_ISOLATED_DAILY_ASSIGNMENTS_2026-12-10.md", import.meta.url);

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


test("next 50 reserve assignments are distinct, fully owned and remain queued", async () => {
  const [activeMarkdown, reserveMarkdown] = await Promise.all([
    readFile(ledgerUrl, "utf8"),
    readFile(new URL("../../../docs/AAHANA_NEXT_50_QUEUED_ASSIGNMENTS.md", import.meta.url), "utf8"),
  ]);
  const activeIds = new Set(
    activeMarkdown.split(/\r?\n/)
      .filter((line) => /^\|\s*[A-Z]+-\d{2}\s*\|/.test(line))
      .map((line) => line.split("|")[1].trim()),
  );
  const lines = reserveMarkdown.split(/\r?\n/);
  const tableLines = lines.filter((line) => /^\|/.test(line));
  const header = tableLines.find((line) => line.includes("Stable ID") && line.includes("Workstream"));
  assert.ok(header, "reserve table header must exist");
  const headers = header.split("|").slice(1, -1).map((cell) => cell.trim());
  const ownerIndex = headers.indexOf("Owner");
  const workstreamIndex = headers.indexOf("Workstream");
  const statusIndex = headers.indexOf("Status");
  const rows = tableLines
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()))
    .filter((cells) => /^[A-Z]+-\d{2}$/.test(cells[0] ?? ""));
  assert.equal(headers.length, 11);
  assert.equal(rows.length, 50, "reserve queue must contain exactly 50 assignments");
  assert.ok(rows.every((cells) => cells.length === headers.length));
  assert.ok(rows.every((cells) => cells[ownerIndex] === "Aahana engineering agent"));
  assert.ok(rows.every((cells) => cells[statusIndex] === "queued"));
  const ids = rows.map((cells) => cells[0]);
  assert.equal(new Set(ids).size, 50);
  assert.ok(ids.every((id) => !activeIds.has(id)), "reserve IDs must not duplicate active IDs");
  const counts = new Map();
  for (const cells of rows) {
    counts.set(cells[workstreamIndex], (counts.get(cells[workstreamIndex]) ?? 0) + 1);
  }
  assert.equal(counts.size, 10, "reserve must cover all ten permitted workstreams");
  for (const [workstream, count] of counts) {
    assert.equal(count, 5, `${workstream} must have five reserve assignments`);
  }
  assert.ok(!reserveMarkdown.includes("| Student Mode |"));
});


test("every active and reserve assignment carries actionable acceptance, dependency, evidence and blocker fields", async () => {
  const files = [
    ["active", ledgerUrl, false],
    ["reserve", new URL("../../../docs/AAHANA_NEXT_50_QUEUED_ASSIGNMENTS.md", import.meta.url), true],
  ];
  for (const [name, url, isReserve] of files) {
    const markdown = await readFile(url, "utf8");
    const lines = markdown.split(/\r?\n/);
    const tableLines = lines.filter((line) => /^\|/.test(line));
    const header = tableLines.find((line) => line.includes("Stable ID") && line.includes("Workstream"));
    const headers = header.split("|").slice(1, -1).map((cell) => cell.trim());
    const required = [
      "Stable ID", "Workstream", "Owner", "Priority",
      "Measurable acceptance criteria", "Dependencies / conflict key",
      "Status", "Branch / PR / commit", "Exact-head test/build evidence",
      "Remaining blocker", "Next action",
    ];
    assert.deepEqual(headers, required, name + " ledger field contract");
    const rows = tableLines
      .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()))
      .filter((cells) => /^[A-Z]+-\d{2}$/.test(cells[0] ?? ""));
    assert.equal(rows.length, 50);
    for (const cells of rows) {
      assert.ok(cells[2] === "Aahana engineering agent", name + " owner missing: " + cells[0]);
      for (const index of [3, 4, 5, 6, 8, 9, 10]) {
        assert.ok(cells[index] && cells[index] !== "—", name + " actionable field missing for " + cells[0] + " column " + headers[index]);
      }
      assert.ok(["queued", "ready", "in progress", "blocked", "proposed", "verified"].includes(cells[6]));
      if (isReserve) assert.equal(cells[6], "queued");
    }
  }
});


test("reconciled ledger preserves every legacy writable ID and archives Student Mode", async () => {
  const [activeMarkdown, reserveMarkdown] = await Promise.all([
    readFile(ledgerUrl, "utf8"),
    readFile(new URL("../../../docs/AAHANA_NEXT_50_QUEUED_ASSIGNMENTS.md", import.meta.url), "utf8"),
  ]);
  const legacyWritableIds = [
    "VID-01", "VID-02", "AUTH-01", "CORE-01", "FILE-01", "FILE-02",
    "IMG-01", "VID-03", "LANG-01", "LANG-02", "BUILD-01", "MOTION-01",
    "MOTION-02", "UNIV-01", "FLOW-01", "SHIELD-01", "VOICE-01", "CORE-02",
    "IMG-02", "VID-04", "FILE-03", "AUTH-02", "AUTH-03", "REL-01",
  ];
  const activeIds = activeMarkdown.split(/\\r?\\n/)
    .filter((line) => /^\\|\\s*[A-Z]+-\\d{2}\\s*\\|/.test(line))
    .map((line) => line.split("|")[1].trim());
  const reserveIds = reserveMarkdown.split(/\\r?\\n/)
    .filter((line) => /^\\|\\s*[A-Z]+-\\d{2}\\s*\\|/.test(line))
    .map((line) => line.split("|")[1].trim());

  for (const id of legacyWritableIds) {
    assert.equal(activeIds.filter((candidate) => candidate === id).length, 1, id + " must appear exactly once in the active ledger");
  }
  assert.ok(activeMarkdown.includes("`STUDENT-01`"), "historical Student Mode record must remain archived");
  assert.ok(!activeIds.includes("STUDENT-01"), "Student Mode must never be a writable active assignment");
  assert.ok(!reserveIds.includes("STUDENT-01"), "Student Mode must never enter the reserve queue");
});
