import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, lstatSync } from "node:fs";
import { resolve } from "node:path";
import { isAahanaAutonomousCodingPathAllowed } from "../../src/lib/build/workstream-registry.mjs";
import { validateWorkspacePath } from "../../src/lib/build/sandbox-policy.mjs";

const [claimPath, outputPath] = process.argv.slice(2);
if (!claimPath || !outputPath) throw new Error("Usage: prepare-codegen-context <claim.json> <request.json>");
const claim = JSON.parse(readFileSync(claimPath, "utf8"));
const task = claim.task;
if (!task || task.actionScope !== "draft-change" || task.workstream === "student-mode") {
  throw new Error("Claimed task is outside the autonomous coding policy.");
}
const tracked = execFileSync("git", ["ls-files"], { encoding: "utf8", maxBuffer: 5 * 1024 * 1024 })
  .split("\n").map((value) => value.trim()).filter(Boolean);
const allowed = (path) => path === "package.json" || isAahanaAutonomousCodingPathAllowed(task.workstream, path);
const safe = (path) => {
  try { validateWorkspacePath(path); } catch { return false; }
  if (/(?:^|\\/)(?:\\.env|\\.npmrc|credentials?|secrets?)(?:\\.|\\/|$)/i.test(path) ||
      /\\.(?:pem|key|p12|pfx|crt|cer)$/i.test(path)) return false;
  let current = process.cwd();
  const parts = path.split("/");
  try {
    for (let index = 0; index < parts.length; index += 1) {
      current = resolve(current, parts[index]);
      const stat = lstatSync(current);
      if (stat.isSymbolicLink()) return false;
      if (index < parts.length - 1 && !stat.isDirectory()) return false;
      if (index === parts.length - 1 && !stat.isFile()) return false;
    }
    return true;
  } catch {
    return false;
  }
};
const candidates = tracked.filter((path) =>
  allowed(path) && safe(path) &&
  /\.(?:mjs|cjs|js|jsx|ts|tsx|css|md|json)$/i.test(path)
);
const keywords = (claim.proposal.title + " " + claim.proposal.description)
  .toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3);
candidates.sort((a, b) => {
  const score = (path) => keywords.reduce((sum, word) => sum + (path.toLowerCase().includes(word) ? 2 : 0), 0) +
    (/\.test\.(?:mjs|js|ts)$/i.test(path) ? 1 : 0);
  return score(b) - score(a) || a.localeCompare(b);
});
const selected = ["package.json", ...candidates].filter((path, index, all) => all.indexOf(path) === index);
const contextFiles = [];
let total = 0;
for (const path of selected) {
  if (contextFiles.length >= 12 || total >= 50_000) break;
  const content = readFileSync(path, "utf8");
  if (Buffer.byteLength(content, "utf8") > 18_000) continue;
  const bounded = content.slice(0, 50_000 - total);
  contextFiles.push({ path, content: bounded });
  total += bounded.length;
}
if (!contextFiles.some((file) => file.path === "package.json") || contextFiles.length < 2) {
  throw new Error("Insufficient safe source context for the coding model.");
}
writeFileSync(outputPath, JSON.stringify({ taskId: task.taskId, contextFiles }), "utf8");
