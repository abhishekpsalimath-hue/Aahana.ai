import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const stylesheet = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

test("Universe space layer does not paint an opaque dark wash", () => {
  const spaceBackgroundRules = [
    ...stylesheet.matchAll(/(?:^|\\})\\s*\\.space-background\\s*\\{([^}]*)\\}/g),
  ];
  const backgroundDeclarations = spaceBackgroundRules.flatMap((match) => {
    const declaration = match[1].match(/(?:^|;)\\s*background\\s*:\\s*([^;]+)/);
    return declaration ? [declaration[1].trim()] : [];
  });

  assert.equal(
    backgroundDeclarations.length,
    2,
    "desktop and mobile space-background overrides must both declare their intended background",
  );
  assert.ok(
    backgroundDeclarations.every((value) => value === "transparent"),
    "desktop and mobile space-background overrides must remain transparent",
  );
  assert.doesNotMatch(
    stylesheet,
    /(?:^|\\})\\s*\\.space-background\\s*\\{[^}]*background\\s*:\\s*(?!transparent\\b)[^;]+;/,
    "the Universe layer must not reintroduce an opaque background",
  );
});
