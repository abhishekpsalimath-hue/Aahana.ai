import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../app/api/images/edit/route.js", import.meta.url), "utf8");

test("image edit route verifies actual provider output dimensions before returning it", () => {
  assert.match(source, /getReferenceImageDimensions\(Buffer\.from\(imageBase64, "base64"\), imageMimeType\)/);
  assert.match(source, /isGeneratedImageFrameValid\(imageDimensions, expectedOutputFrame\)/);
  assert.match(source, /if\s*\(!response\.ok\s*\|\|\s*!imageMimeType\s*\|\|\s*!imageFrameValid\)/);
  assert.match(source, /expectedOutputFrame\s*=\s*\{\s*width:\s*1024,\s*height:\s*1024\s*\}/);
});
