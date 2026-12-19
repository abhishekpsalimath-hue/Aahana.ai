import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const styles = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const mediaQuery = "@media (min-width: 1025px) and (max-width: 1280px) and (pointer: coarse) and (hover: none)";
const mediaStart = styles.indexOf(mediaQuery);
const openBrace = mediaStart < 0 ? -1 : styles.indexOf("{", mediaStart);

function readBalancedBlock(source, start) {
  if (start < 0) return "";
  let depth = 0;
  for (let index = start; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start + 1, index);
    }
  }
  return "";
}

const coarsePointerMobileBlock = readBalancedBlock(styles, openBrace);

test("coarse-pointer Android/tablet viewport receives the compact workspace layout", () => {
  assert.ok(coarsePointerMobileBlock, "keep a dedicated fallback for touch-only 1025–1280px layout viewports");
  assert.match(coarsePointerMobileBlock, /\.shell\s*\{[\s\S]*?flex-direction:\s*column/);
  assert.match(coarsePointerMobileBlock, /\.shell\s*>\s*\.sidebar\s*\{[\s\S]*?flex-direction:\s*row/);
  assert.match(coarsePointerMobileBlock, /\.shell\s*>\s*\.sidebar\s*\{[\s\S]*?background:\s*transparent/);
});

test("coarse-pointer workspace layers stay transparent so the Universe remains visible", () => {
  assert.ok(coarsePointerMobileBlock);
  assert.match(coarsePointerMobileBlock, /\.shell\s*>\s*\.main-panel\s*\{[\s\S]*?background:\s*transparent/);
  assert.match(coarsePointerMobileBlock, /\.shell\s*>\s*\.main-panel\s*>\s*\.topbar,[\s\S]*?background:\s*transparent/);
  assert.match(coarsePointerMobileBlock, /\.shell\s*>\s*\.space-background\s*\{[\s\S]*?mask-image:\s*none/);
  assert.doesNotMatch(coarsePointerMobileBlock, /\.space-background\s*\{[^}]*background:\s*transparent/);
});

test("compact sidebar preserves Assistant and Student Mode entry points", () => {
  assert.ok(coarsePointerMobileBlock);
  assert.match(coarsePointerMobileBlock, /\.assistant-nav/);
  assert.match(coarsePointerMobileBlock, /a\.side-item\[href="\/learn"\]/);
  assert.match(coarsePointerMobileBlock, /\.side-item\[href="\/flow"\]/);
  assert.match(coarsePointerMobileBlock, /\.side-item\[href="\/shield"\]/);
  assert.match(coarsePointerMobileBlock, /\.side-item\[href="\/agent"\]/);
  assert.match(coarsePointerMobileBlock, /a\.side-item\[href="\/flow"\][\s\S]*?display:\s*inline-flex/);
  assert.match(coarsePointerMobileBlock, /a\.side-item\[href="\/shield"\][\s\S]*?display:\s*inline-flex/);
  assert.match(coarsePointerMobileBlock, /a\.side-item\[href="\/agent"\][\s\S]*?display:\s*inline-flex/);
});

const workspace = readFileSync(new URL("../../app/assistant-workspace.jsx", import.meta.url), "utf8");

test("tablet-visible workspace destinations exist in the actual navigation JSX", () => {
  for (const route of ["learn", "flow", "shield", "agent"]) {
    assert.match(
      workspace,
      new RegExp(String.raw`<a className="side-item muted" href="/${route}">`),
      `the sidebar renders the ${route} destination`
    );
  }
});

test("compact tablet navigation remains reachable when its links exceed the viewport width", () => {
  assert.ok(coarsePointerMobileBlock);
  assert.match(coarsePointerMobileBlock, /justify-content:\\s*flex-start/);
  assert.match(coarsePointerMobileBlock, /overflow-x:\\s*auto/);
  assert.match(coarsePointerMobileBlock, /overscroll-behavior-x:\\s*contain/);
  assert.match(coarsePointerMobileBlock, /-webkit-overflow-scrolling:\\s*touch/);
});
