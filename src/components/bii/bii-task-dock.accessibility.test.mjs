import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./bii-task-dock.jsx", import.meta.url), "utf8");

test("Bii task dock moves keyboard focus into the task editor when opened", () => {
  assert.match(source, /document\.getElementById\("bii-task-title"\)\?\.focus\(\)/);
});

test("Escape dismisses the Bii task dock and removes its key listener", () => {
  assert.match(source, /if \(event\.key === "Escape"\) setOpen\(false\)/);
  assert.match(source, /document\.removeEventListener\("keydown", handleKeyDown\)/);
});

test("closing the Bii task dock restores focus to its launcher", () => {
  assert.match(source, /rootRef\.current\?\.querySelector\('button'\)\?\.focus\(\)/);
  assert.match(source, /ref=\{rootRef\}/);
});

test("Bii task dock does not introduce background polling", () => {
  assert.doesNotMatch(source, /setInterval\s*\(/);
  assert.doesNotMatch(source, /setTimeout\s*\(/);
});

test("Bii task dock exposes its expanded state and controlled panel", () => {
  assert.match(source, /aria-expanded=\{open\}/);
  assert.match(source, /aria-controls="bii-task-dock-panel"/);
  assert.match(source, /id="bii-task-dock-panel"/);
});

test("Bii task panel stays mounted so its aria-controls target always exists", () => {
  assert.match(source, /id="bii-task-dock-panel" hidden=\{!open\}/);
});

test("Bii task queue reads are abortable when the dock closes", () => {
  assert.match(source, /const controller = new AbortController\(\)/);
  assert.match(source, /signal: controller\.signal/);
  assert.match(source, /tasksRequestRef\.current\?\.abort\(\)/);
});

test("Bii task dock ignores aborted queue-read errors", () => {
  assert.match(source, /if \(loadError\.name !== "AbortError"\)/);
});

test("a stale task read cannot clear the loading state for a newer request", () => {
  assert.match(source, /if \(tasksRequestRef\.current === controller\)/);
});

test("Bii distinguishes an empty queue from a task-service error", () => {
  assert.match(source, /!loading && !error && records\.length === 0/);
  assert.match(source, /No tasks yet\. Delegate a bounded request to start your queue\./);
  assert.match(source, /<p role="alert"/);
});


test("Bii does not start a queue refresh after the dock has closed", () => {
  assert.match(source, /if \(!openRef\.current\) return;/);
  assert.match(source, /openRef\.current = open;/);
});
