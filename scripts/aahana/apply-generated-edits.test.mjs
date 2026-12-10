import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";

const script = resolve("scripts/aahana/apply-generated-edits.mjs");
const taskId = "daily:2026-12-10:symlink-test";

function runWithWorkspace(setup) {
  const root = mkdtempSync(join(tmpdir(), "aahana-coding-worker-"));
  try {
    const outside = join(root, "outside");
    mkdirSync(outside);
    const claimPath = join(root, "claim.json");
    const generatedPath = join(root, "generated.json");
    const changedPath = join(root, "changed.json");
    writeFileSync(claimPath, JSON.stringify({
      task: { taskId, workstream: "autonomous-agent", actionScope: "draft-change" },
    }));
    writeFileSync(generatedPath, JSON.stringify({
      status: "generated",
      taskId,
      files: [{ path: "src/lib/build/worker.mjs", content: "export const safe = true;" }],
    }));
    setup({ root, outside });
    const result = spawnSync(process.execPath, [script, claimPath, generatedPath, changedPath], {
      cwd: root,
      encoding: "utf8",
    });
    return { result, outside, root };
  } finally {
    // The caller asserts against the result before this test helper cleans up.
  }
}

test("refuses to write generated code through a symlinked parent directory", () => {
  const root = mkdtempSync(join(tmpdir(), "aahana-coding-parent-link-"));
  try {
    const outside = join(root, "outside");
    mkdirSync(outside);
    mkdirSync(join(root, "src"));
    symlinkSync(outside, join(root, "src", "lib"), "dir");
    const claimPath = join(root, "claim.json");
    const generatedPath = join(root, "generated.json");
    writeFileSync(claimPath, JSON.stringify({
      task: { taskId, workstream: "autonomous-agent", actionScope: "draft-change" },
    }));
    writeFileSync(generatedPath, JSON.stringify({
      status: "generated", taskId,
      files: [{ path: "src/lib/build/worker.mjs", content: "export const unsafe = true;" }],
    }));
    const result = spawnSync(process.execPath, [script, claimPath, generatedPath, join(root, "changed.json")], {
      cwd: root, encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
    assert.equal(readFileSync(outside, { flag: "r" }).length >= 0, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("refuses to overwrite a symlinked generated-file target", () => {
  const root = mkdtempSync(join(tmpdir(), "aahana-coding-target-link-"));
  try {
    const outside = join(root, "outside");
    const targetDir = join(root, "src", "lib", "build");
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(outside, "do not overwrite");
    symlinkSync(outside, join(targetDir, "worker.mjs"));
    const claimPath = join(root, "claim.json");
    const generatedPath = join(root, "generated.json");
    writeFileSync(claimPath, JSON.stringify({
      task: { taskId, workstream: "autonomous-agent", actionScope: "draft-change" },
    }));
    writeFileSync(generatedPath, JSON.stringify({
      status: "generated", taskId,
      files: [{ path: "src/lib/build/worker.mjs", content: "export const unsafe = true;" }],
    }));
    const result = spawnSync(process.execPath, [script, claimPath, generatedPath, join(root, "changed.json")], {
      cwd: root, encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
    assert.equal(readFileSync(outside, "utf8"), "do not overwrite");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
