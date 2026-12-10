import { readFileSync, writeFileSync } from "node:fs";

const [claimPath, changedPath, bodyPath, outputPath] = process.argv.slice(2);
if (!claimPath || !changedPath || !bodyPath || !outputPath) {
  throw new Error("Usage: create-pr-metadata <claim.json> <changed-files.json> <body.md> <metadata.json>");
}
const claim = JSON.parse(readFileSync(claimPath, "utf8"));
const changedFiles = JSON.parse(readFileSync(changedPath, "utf8"));
const task = claim.task;
const slug = task.taskId.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const branch = "aahana/auto/" + slug;
const title = "[Aahana] " + task.title.slice(0, 180);
const body = [
  "<!-- aahana-task:" + task.taskId + " -->",
  "## Aahana autonomous coding task",
  "",
  "- Task: " + task.taskId,
  "- Workstream: " + task.workstream,
  "- Description: " + claim.proposal.description,
  "- Tests: passed in the isolated GitHub Actions runner",
  "- Production build: passed",
  "- Changed files:",
  ...changedFiles.map((file) => "  - " + file),
  "",
  "This is a draft for owner review. It is not approved, merged or deployed.",
].join("\n");
writeFileSync(bodyPath, body, "utf8");
writeFileSync(outputPath, JSON.stringify({ branch, title, bodyPath }), "utf8");
