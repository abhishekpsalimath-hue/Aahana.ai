import test from "node:test";
import assert from "node:assert/strict";
import { compileVideoStoryboard, VIDEO_STORYBOARD_LIMITS } from "./video-storyboard.mjs";

const storyboard = () => ({
  title: "A hero product reveal",
  visualStyle: "Premium cinematic product film, warm studio light, realistic materials",
  continuity: { subjectId: "bottle-hero", wardrobeId: "none", propIds: ["cap-01", "label-01"] },
  shots: [
    { id: "shot-01", durationSeconds: 4, scene: "Dark studio with a narrow rim light", action: "Bottle slowly emerges from shadow", camera: "Slow forward dolly, medium-wide hero framing", transition: "start" },
    { id: "shot-02", durationSeconds: 5, scene: "Same studio and lighting direction", action: "Camera reveals the bottle label and condensation", camera: "Controlled macro push-in, shallow depth of field", transition: "match-cut" },
    { id: "shot-03", durationSeconds: 3, scene: "Same studio with a clean reflective surface", action: "Bottle settles into a centered final hero pose", camera: "Slow pull-back to a symmetrical product frame", transition: "dissolve" },
  ],
});

test("compiles an ordered, timed storyboard with a global continuity lock", () => {
  const result = compileVideoStoryboard(storyboard(), "Premium water bottle commercial");
  assert.equal(result.durationSeconds, 12);
  assert.equal(result.shots.length, 3);
  assert.deepEqual(result.continuity.propIds, ["cap-01", "label-01"]);
  assert.match(result.prompt, /same subject identity \(bottle-hero\)/);
  assert.match(result.prompt, /SHOT 1 \(0–4s; 4s\)/);
  assert.match(result.prompt, /SHOT 2 \(4–9s; 5s\)/);
  assert.match(result.prompt, /Transition: match-cut/);
  assert.match(result.scope, /may not follow every shot boundary exactly/);
});

test("defaults omitted transitions to start then cuts", () => {
  const input = storyboard();
  input.shots[0].transition = undefined;
  input.shots[1].transition = undefined;
  const result = compileVideoStoryboard(input);
  assert.equal(result.shots[0].transition, "start");
  assert.equal(result.shots[1].transition, "cut");
});

test("rejects missing global continuity, invalid shot count and duration overflow", () => {
  const noLock = storyboard();
  delete noLock.continuity;
  assert.throws(() => compileVideoStoryboard(noLock), /continuity lock/);
  const oneShot = storyboard();
  oneShot.shots = oneShot.shots.slice(0, 1);
  assert.throws(() => compileVideoStoryboard(oneShot), /between 2 and 6/);
  const tooLong = storyboard();
  tooLong.shots[0].durationSeconds = 8;
  tooLong.shots[1].durationSeconds = 8;
  assert.throws(() => compileVideoStoryboard(tooLong), /15-second/);
});

test("rejects duplicate ids, malformed durations and invalid transition placement", () => {
  const duplicate = storyboard();
  duplicate.shots[1].id = duplicate.shots[0].id;
  assert.throws(() => compileVideoStoryboard(duplicate), /unique/);
  const badDuration = storyboard();
  badDuration.shots[0].durationSeconds = 0;
  assert.throws(() => compileVideoStoryboard(badDuration), /integer/);
  const badFirstTransition = storyboard();
  badFirstTransition.shots[0].transition = "cut";
  assert.throws(() => compileVideoStoryboard(badFirstTransition), /first shot/);
  const badTransition = storyboard();
  badTransition.shots[2].transition = "teleport";
  assert.throws(() => compileVideoStoryboard(badTransition), /supported transition/);
});

test("requires stable unique opaque continuity identifiers", () => {
  const badSubject = storyboard();
  badSubject.continuity.subjectId = "../secret";
  assert.throws(() => compileVideoStoryboard(badSubject), /stable opaque identifier/);
  const duplicateProps = storyboard();
  duplicateProps.continuity.propIds = ["prop-1", "prop-1"];
  assert.throws(() => compileVideoStoryboard(duplicateProps), /unique stable identifiers/);
});

test("bounds prompt size and returns immutable normalized metadata", () => {
  const input = storyboard();
  input.shots[0].scene = "x".repeat(181);
  assert.throws(() => compileVideoStoryboard(input), /1–180 characters/);
  const result = compileVideoStoryboard(storyboard());
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.shots));
  assert.ok(Object.isFrozen(result.continuity.propIds));
  assert.equal(VIDEO_STORYBOARD_LIMITS.maxDurationSeconds, 15);
});


test("CI-027: accepts the minimum and maximum shot counts with an exact 15-second total", () => {
  const minimum = storyboard();
  minimum.shots = minimum.shots.slice(0, 2);
  minimum.shots[0].durationSeconds = 1;
  minimum.shots[1].durationSeconds = 1;
  assert.equal(compileVideoStoryboard(minimum).durationSeconds, 2);

  const maximum = storyboard();
  maximum.shots = Array.from({ length: 6 }, (_, index) => ({
    id: `shot-${index + 1}`,
    durationSeconds: index === 0 ? 10 : 1,
    scene: `Scene ${index + 1}`,
    action: `Action ${index + 1}`,
    camera: `Camera ${index + 1}`,
    transition: index === 0 ? "start" : "cut",
  }));
  const result = compileVideoStoryboard(maximum);
  assert.equal(result.shots.length, 6);
  assert.equal(result.durationSeconds, 15);
  assert.match(result.prompt, /SHOT 6 \(14–15s; 1s\)/);
});

test("CI-027: rejects too few, too many, sparse and non-object storyboard shots", () => {
  const tooFew = storyboard();
  tooFew.shots = [tooFew.shots[0]];
  assert.throws(() => compileVideoStoryboard(tooFew), /between 2 and 6/);

  const tooMany = storyboard();
  tooMany.shots = Array.from({ length: 7 }, (_, index) => ({
    id: `shot-${index + 1}`, durationSeconds: 1, scene: "Scene", action: "Action", camera: "Camera",
    transition: index === 0 ? "start" : "cut",
  }));
  assert.throws(() => compileVideoStoryboard(tooMany), /between 2 and 6/);

  const sparse = storyboard();
  sparse.shots = new Array(2);
  sparse.shots[1] = { id: "shot-02", durationSeconds: 1, scene: "Scene", action: "Action", camera: "Camera", transition: "cut" };
  assert.throws(() => compileVideoStoryboard(sparse), /missing entries/);

  const malformed = storyboard();
  malformed.shots[0] = null;
  assert.throws(() => compileVideoStoryboard(malformed), /must be an object/);
});

test("CI-027: enforces shot text boundaries and exact cumulative timing", () => {
  const input = storyboard();
  input.shots = [
    { id: "opening", durationSeconds: 7, scene: "s".repeat(180), action: "a".repeat(180), camera: "c".repeat(180), transition: "start" },
    { id: "closing", durationSeconds: 8, scene: "Final scene", action: "Final action", camera: "Final camera", transition: "match-cut" },
  ];
  const result = compileVideoStoryboard(input);
  assert.equal(result.durationSeconds, 15);
  assert.match(result.prompt, /SHOT 1 \(0–7s; 7s\)/);
  assert.match(result.prompt, /SHOT 2 \(7–15s; 8s\)/);

  for (const field of ["scene", "action", "camera"]) {
    const invalid = storyboard();
    invalid.shots[0][field] = "x".repeat(181);
    assert.throws(() => compileVideoStoryboard(invalid), /1–180 characters/);
  }

  const invalidTitle = storyboard();
  invalidTitle.title = "x".repeat(81);
  assert.throws(() => compileVideoStoryboard(invalidTitle), /1–80 characters/);

  const invalidStyle = storyboard();
  invalidStyle.visualStyle = "x".repeat(161);
  assert.throws(() => compileVideoStoryboard(invalidStyle), /1–160 characters/);
});
