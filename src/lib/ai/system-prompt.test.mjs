import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import baseline from "./__snapshots__/system-prompt-baseline.json" with { type: "json" };
import { buildAahanaSystemPrompt } from "./system-prompt.mjs";

test("the extracted assistant prompt matches all 72 pinned production golden snapshots byte-for-byte", () => {
  assert.equal(baseline.caseCount, 72);
  assert.deepEqual(baseline.modes, ["solve", "create", "write", "build", "improve", "learn"]);
  assert.equal(baseline.cases.length, 72);

  for (const snapshot of baseline.cases) {
    const actual = buildAahanaSystemPrompt(snapshot.mode, snapshot.prompt);
    assert.equal(actual, snapshot.promptText, "Prompt bytes changed for " + snapshot.id);
    assert.equal(Buffer.byteLength(actual, "utf8"), snapshot.byteLength, "Prompt byte length changed for " + snapshot.id);
    assert.equal(createHash("sha256").update(actual, "utf8").digest("hex"), snapshot.sha256, "Prompt digest changed for " + snapshot.id);
  }
});

test("the baseline covers every mode and all twelve input scenarios", () => {
  const ids = new Set(baseline.cases.map((item) => item.id));
  assert.equal(ids.size, 72);
  for (const mode of baseline.modes) {
    for (const scenario of baseline.scenarios) {
      assert.ok(ids.has(mode + "-" + scenario.id), "Missing " + mode + "-" + scenario.id);
    }
  }
});

test("Build-only instructions remain scoped to Build mode", () => {
  assert.doesNotMatch(buildAahanaSystemPrompt("solve", "hello"), /BUILD MODE:/);
  assert.match(buildAahanaSystemPrompt("build", "hello"), /BUILD MODE:/);
});
