import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const stylesheet = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

test("Universe space layer does not paint an opaque dark wash", () => {
  const spaceBackgroundRules = [
    ...stylesheet.matchAll(/\.space-background\s*\{([^}]*)\}/g),
  ];
  const backgroundDeclarations = spaceBackgroundRules.flatMap((match) => {
    const declaration = match[1].match(/(?:^|;)\s*background\s*:\s*([^;]+)/);
    return declaration ? [declaration[1].trim()] : [];
  });

  assert.deepEqual(
    backgroundDeclarations,
    ["transparent", "transparent"],
    "desktop and mobile space-background overrides must both remain transparent",
  );
});
