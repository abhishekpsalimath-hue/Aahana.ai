import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../../app/globals.css", import.meta.url), "utf8");

test("assistant composer reserves a real three-line textarea on desktop and mobile", () => {
  const desktopRules = [...css.matchAll(/(?:^|\n)\.composer textarea\s*\{([^}]+)\}/g)];
  const desktop = desktopRules.find((rule) =>
    /height:\s*84px/.test(rule[1]) && /line-height:\s*1\.55/.test(rule[1])
  );
  assert.ok(desktop, "desktop three-line composer override exists");
  assert.match(desktop[1], /height:\s*84px/);
  assert.match(desktop[1], /min-height:\s*84px/);
  assert.match(desktop[1], /max-height:\s*84px/);
  assert.match(desktop[1], /padding:\s*4px 2px 8px/);

  const mobileStart = css.lastIndexOf("@media(max-width:640px)");
  assert.notEqual(mobileStart, -1, "mobile media query exists");
  const mobileCss = css.slice(mobileStart);
  const mobile = mobileCss.match(/\\.composer textarea\\s*\\{([^}]+)\\}/);
  assert.ok(mobile, "mobile composer textarea rule exists");
  assert.match(mobile[1], /height:\\s*84px/);
  assert.match(mobile[1], /min-height:\\s*84px/);
  assert.match(mobile[1], /max-height:\\s*84px/);
});
