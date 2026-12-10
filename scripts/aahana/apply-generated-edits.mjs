import { readFileSync, writeFileSync, mkdirSync, lstatSync } from "node:fs";
import { resolve, sep } from "node:path";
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
const totalBytes = files.reduce((sum, file) => sum + Buffer.byteLength(file.content, "utf8"), 0);
if (totalBytes > 2 * 1024 * 1024) throw new Error("Generated output exceeds the 2 MB limit.");
const root = resolve(process.cwd());

function safeTarget(relativePath) {
  const target = resolve(root, relativePath);
  if (!target.startsWith(root + sep)) throw new Error("Generated path escaped the repository.");
  const parts = relativePath.split("/");
  let current = root;
  for (let index = 0; index < parts.length - 1; index += 1) {
    current = resolve(current, parts[index]);
    try {
      const stat = lstatSync(current);
      if (stat.isSymbolicLink() || !stat.isDirectory()) {
        throw new Error("Generated path traverses a non-directory or symbolic link.");
      }
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
      mkdirSync(current);
    }
  }
  try {
    const stat = lstatSync(target);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      throw new Error("Generated file target is not a regular file.");
    }
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  return target;
}

for (const file of files) {
  if (!isAahanaAutonomousCodingPathAllowed(claim.task.workstream, file.path)) {
    throw new Error("Generated file is outside the task workstream allowlist: " + file.path);
  }
  const target = safeTarget(file.path);
  writeFileSync(target, file.content, { encoding: "utf8", flag: "w" });
}
writeFileSync(outputPath, JSON.stringify(files.map((file) => file.path)), "utf8");
