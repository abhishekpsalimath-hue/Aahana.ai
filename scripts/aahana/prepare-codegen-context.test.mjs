import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";

const script = resolve("scripts/aahana/prepare-codegen-context.mjs");

test("never includes symlinked source files in the coding model context", () => {
  const root = mkdtempSync(join(tmpdir(), "aahana-codegen-context-"));
  try {
    const source = join(root, "src", "lib", "build");
    mkdirSync(source, { recursive: true });
    writeFileSync(join(root, "package.json"), JSON.stringify({ name: "synthetic" }));
    writeFileSync(join(source, "safe.mjs"), "export const safe = true;");
    const outside = join(root, "outside-secret.mjs");
    writeFileSync(outside, "const fakeSecret = 'must-not-leak';");
    symlinkSync(outside, join(source, "linked.mjs"));

    const gitInit = spawnSync("git", ["init"], { cwd: root, encoding: "utf8" });
    assert.equal(gitInit.status, 0, gitInit.stderr);
    const gitAdd = spawnSync("git", ["add", "package.json", "src/lib/build/safe.mjs", "src/lib/build/linked.mjs"], {
      cwd: root, encoding: "utf8",
    });
    assert.equal(gitAdd.status, 0, gitAdd.stderr);

    const claimPath = join(root, "claim.json");
    const outputPath = join(root, "context.json");
    writeFileSync(claimPath, JSON.stringify({
      task: {
        taskId: "daily:2026-12-10:context-symlink-test",
        workstream: "autonomous-agent",
        actionScope: "draft-change",
      },
      proposal: {
        title: "Review build worker",
        description: "Inspect safe build worker source.",
      },
    }));
    const result = spawnSync(process.execPath, [script, claimPath, outputPath], {
      cwd: root, encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    const context = readFileSync(outputPath, "utf8");
    assert.match(context, /src\/lib\/build\/safe\.mjs/);
    assert.doesNotMatch(context, /outside-secret|must-not-leak|linked\.mjs/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
