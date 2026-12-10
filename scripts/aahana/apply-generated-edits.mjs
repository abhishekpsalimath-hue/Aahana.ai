import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { validateWorkspaceFiles } from "../../src/lib/build/sandbox-policy.mjs";
import { isAahanaAutonomousCodingPathAllowed } from "../../src/lib/build/workstream-registry.mjs";

const [claimPath, generatedPath, outputPath] = process.argv.slice(2);
if (!claimPath || !generatedPath || !outputPath) {
  throw new Error("Usage: apply-generated-edits <claim.json> <generated.json> <changed-files.json>");
}
const claim = JSON.parse(readFileSync(claimPath, "utf8"));
const generated = JSON.parse(readFileSync(generatedPath, "utf8"));
if (generated.status !== "generated" || generated.taskId !== claim.task.taskId) {
  throw new Error("The generated response does not match the claimed task.");
}
const files = validateWorkspaceFiles(generated.files);
if (files.length < 1 || files.length > 20) throw new Error("Generated file count is outside the safe limit.");
let totalBytes = 0;
const root = resolve(process.cwd());
for (const file of files) {
  if (!isAahanaAutonomousCodingPathAllowed(claim.task.workstream, file.path)) {
    throw new Error("Generated file is outside the task workstream allowlist: " + file.path);
  }
  totalBytes += Buffer.byteLength(file.content, "utf8");
  const target = resolve(root, file.path);
  if (!target.startsWith(root + sep)) throw new Error("Generated path escaped the repository.");
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, file.content, "utf8");
}
if (totalBytes > 2 * 1024 * 1024) throw new Error("Generated output exceeds the 2 MB limit.");
writeFileSync(outputPath, JSON.stringify(files.map((file) => file.path)), "utf8");
