import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const styles = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

const coarsePointerMobileBlock = styles.match(
  /@media\s*\(min-width:\s*1025px\)\s*and\s*\(max-width:\s*1280px\)\s*and\s*\(pointer:\s*coarse\)\s*and\s*\(hover:\s*none\)\s*\{([\s\S]*?)\n\}/,
)?.[1];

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
});
