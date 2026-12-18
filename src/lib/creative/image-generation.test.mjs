import test from "node:test";
import assert from "node:assert/strict";
import { isImageWithinPixelBounds, MAX_CHAT_IMAGE_EDGE, MAX_CHAT_IMAGE_PIXELS } from "./image-generation.mjs";
import { parseImageGenerationInput, parseImageEditInput, MAX_IMAGE_EDIT_BYTES, MAX_IMAGE_EDIT_PROMPT_LENGTH, getReferenceImageDimensions, isReferenceImageWithinProviderBounds, inferImageAspectRatio, getGeneratedImageFileMetadata } from "./image-generation.mjs";
import { buildImageEditPrompt, buildImageSeriesPrompt } from "./creative-director.mjs";

test("defaults to automatic masterpiece image direction without asking the user to choose settings", () => {
  const result = parseImageGenerationInput({ prompt: "A moonlit forest" });
  assert.equal(result.ok, true);
  assert.equal(result.steps, 8);
  assert.equal(result.style, "none");
  assert.equal(result.quality, "masterpiece");
  assert.equal(result.aspectRatio, "1:1");
  assert.match(result.prompt, /^A moonlit forest\n\nCreative direction:/);
  assert.match(result.prompt, /portfolio-worthy hero image/i);
  assert.match(result.prompt, /Composition fidelity is mandatory/i);
  assert.match(result.prompt, /Subject fidelity is mandatory/i);
  assert.match(result.prompt, /tactile material detail/i);
});

test("accepts explicit supported eight-step image generation with automatic creative direction", () => {
  const result = parseImageGenerationInput({ prompt: "A moonlit forest", steps: 8 });
  assert.equal(result.ok, true);
  assert.equal(result.steps, 8);
  assert.equal(result.style, "none");
  assert.equal(result.quality, "masterpiece");
  assert.match(result.prompt, /A moonlit forest/);
  assert.match(result.prompt, /portfolio-worthy hero image/);
});

test("trims prompts and rejects empty or overlong prompts", () => {
  assert.equal(parseImageGenerationInput({ prompt: "  " }).ok, false);
  assert.equal(parseImageGenerationInput({ prompt: "x".repeat(2049) }).ok, false);
  const trimmed = parseImageGenerationInput({ prompt: "  a portrait  " });
  assert.equal(trimmed.ok, true);
  assert.match(trimmed.prompt, /^a portrait\n\nCreative direction:/);
});

test("rejects compiled image prompts that exceed the provider's 2,048-character limit", () => {
  const result = parseImageGenerationInput({ prompt: "A detailed cinematic scene ".repeat(45) });
  assert.equal(result.ok, false);
  assert.match(result.error, /2,048-character limit/i);
});

test("never returns a compiled image prompt above the provider limit", () => {
  for (const prompt of ["A moonlit forest", "Lord Shiva", "A perfume bottle"]) {
    const result = parseImageGenerationInput({ prompt });
    assert.equal(result.ok, true);
    assert.ok(result.prompt.length <= 2048);
  }
});

test("rejects unsupported step values instead of forwarding them to the provider", () => {
  for (const steps of [0, 1, 5, 9, "8", null]) {
    assert.equal(parseImageGenerationInput({ prompt: "A portrait", steps }).ok, false);
  }
});

test("applies an approved visual art direction preset to the prompt", () => {
  const result = parseImageGenerationInput({ prompt: "A perfume bottle", style: "product-studio" });
  assert.equal(result.ok, true);
  assert.match(result.prompt, /premium commercial product photography/i);
  assert.equal(result.style, "product-studio");
});

test("masterpiece quality adds art direction and rejects unknown quality", () => {
  const result = parseImageGenerationInput({ prompt: "A perfume bottle", steps: 8, quality: "masterpiece" });
  assert.equal(result.ok, true);
  assert.equal(result.quality, "masterpiece");
  assert.match(result.prompt, /portfolio-worthy hero image/i);
  assert.equal(parseImageGenerationInput({ prompt: "A portrait", quality: "ultra" }).ok, false);
});

test("rejects unknown styles while retaining automatic creative direction for supported styles", () => {
  assert.equal(parseImageGenerationInput({ prompt: "A portrait", style: "unknown" }).ok, false);
  const styled = parseImageGenerationInput({ prompt: "A perfume bottle", style: "cinematic" });
  assert.equal(styled.ok, true);
  assert.match(styled.prompt, /portfolio-worthy hero image/i);
  assert.match(styled.prompt, /cinematic visual style/i);
});

test("recognizes Lord Shiva and preserves deity-specific iconography instead of generic saint imagery", () => {
  const result = parseImageGenerationInput({ prompt: "Generate a beautiful image of Lord Shiva" });
  assert.equal(result.ok, true);
  assert.match(result.prompt, /not a generic saint, monk, guru/i);
  assert.match(result.prompt, /crescent moon/i);
  assert.match(result.prompt, /trident/i);
  assert.match(result.prompt, /third eye/i);
});

test("recognizes Hanuman and explicitly preserves the vanara face", () => {
  const result = parseImageGenerationInput({ prompt: "Create an image of Hanuman" });
  assert.equal(result.ok, true);
  assert.match(result.prompt, /monkey-faced deity/i);
  assert.match(result.prompt, /vanara face/i);
  assert.match(result.prompt, /Do not replace the monkey-faced divine form/i);
});

test("recognizes Ganesha, Krishna, and Rama with their defining visual attributes", () => {
  assert.match(parseImageGenerationInput({ prompt: "Lord Ganesha" }).prompt, /elephant-headed/i);
  assert.match(parseImageGenerationInput({ prompt: "Lord Krishna" }).prompt, /peacock feather/i);
  assert.match(parseImageGenerationInput({ prompt: "Lord Rama" }).prompt, /bow/i);
});


test("validates conversational reference-image edits and bounded uploads", () => {
  assert.deepEqual(parseImageEditInput({
    prompt: "Make the background cinematic",
    imageType: "image/jpeg",
    imageSize: 120_000,
  }), { ok: true, prompt: "Make the background cinematic" });
  assert.equal(parseImageEditInput({ prompt: " ", imageType: "image/jpeg", imageSize: 20 }).ok, false);
  assert.equal(parseImageEditInput({ prompt: "Change it", imageType: "image/gif", imageSize: 20 }).ok, false);
  assert.equal(parseImageEditInput({ prompt: "Change it", imageType: "image/jpeg", imageSize: MAX_IMAGE_EDIT_BYTES + 1 }).ok, false);
  assert.equal(parseImageEditInput({ prompt: "x".repeat(MAX_IMAGE_EDIT_PROMPT_LENGTH + 1), imageType: "image/jpeg", imageSize: 20 }).ok, false);
});

test("parses PNG reference dimensions and enforces the strict 512px provider limit", () => {
  const png = new Uint8Array(33);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  png.set([0x00, 0x00, 0x00, 0x0d], 8);
  png.set([0x49, 0x48, 0x44, 0x52], 12);
  new DataView(png.buffer).setUint32(16, 511);
  new DataView(png.buffer).setUint32(20, 480);
  const dimensions = getReferenceImageDimensions(png, "image/png");
  assert.deepEqual(dimensions, { width: 511, height: 480 });
  assert.equal(isReferenceImageWithinProviderBounds(dimensions), true);
  assert.equal(isReferenceImageWithinProviderBounds({ width: 512, height: 480 }), false);
  assert.equal(isReferenceImageWithinProviderBounds(null), false);
  const malformedPng = png.slice();
  malformedPng[7] = 0x00;
  assert.equal(getReferenceImageDimensions(malformedPng, "image/png"), null);
});

test("parses JPEG and WebP reference dimensions without trusting client metadata", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x07, 0x08, 0x01, 0xe0, 0x01, 0xff]);
  assert.deepEqual(getReferenceImageDimensions(jpeg, "image/jpeg"), { width: 511, height: 480 });

  const webp = new Uint8Array(30);
  webp.set([...new TextEncoder().encode("RIFF")], 0);
  webp.set([...new TextEncoder().encode("WEBP")], 8);
  webp.set([...new TextEncoder().encode("VP8X")], 12);
  webp[24] = 0xfe;
  webp[27] = 0xdf;
  assert.deepEqual(getReferenceImageDimensions(webp, "image/webp"), { width: 255, height: 224 });
});


test("infers portrait, landscape, and widescreen framing from natural language", () => {
  assert.equal(inferImageAspectRatio("A vertical portrait of a dancer"), "3:4");
  assert.equal(inferImageAspectRatio("A landscape of the mountains"), "4:3");
  assert.equal(inferImageAspectRatio("A cinematic widescreen desert scene"), "16:9");
  assert.equal(inferImageAspectRatio("A vertical 9:16 social video cover"), "9:16");
  assert.equal(inferImageAspectRatio("A beautiful flower"), "1:1");
});

test("explicit numeric aspect ratios outrank conflicting descriptive words", () => {
  assert.equal(inferImageAspectRatio("A wide landscape composition, exact ratio 4:3"), "4:3");
  assert.equal(inferImageAspectRatio("A portrait subject in a 16:9 frame"), "16:9");
  assert.equal(inferImageAspectRatio("A wide scene, exact ratio 9:16"), "9:16");
  assert.equal(inferImageAspectRatio("A horizontal scene, exact ratio 3:4"), "3:4");
});

test("accepts explicit supported framing and rejects unsupported dimensions", () => {
  const portrait = parseImageGenerationInput({ prompt: "A dancer", aspectRatio: "3:4" });
  assert.equal(portrait.ok, true);
  assert.deepEqual([portrait.width, portrait.height], [768, 1024]);
  assert.equal(portrait.aspectRatio, "3:4");
  const wide = parseImageGenerationInput({ prompt: "A city", aspectRatio: "16:9" });
  assert.deepEqual([wide.width, wide.height], [1024, 576]);
  const fullPortrait = parseImageGenerationInput({ prompt: "A social story", aspectRatio: "9:16" });
  assert.equal(fullPortrait.ok, true);
  assert.deepEqual([fullPortrait.width, fullPortrait.height], [576, 1024]);
});


test("maps generated PNG, JPEG and WebP data URLs to matching file metadata", () => {
  assert.deepEqual(getGeneratedImageFileMetadata("data:image/png;base64,AAAA", "image/png"), { mimeType: "image/png", extension: "png" });
  assert.deepEqual(getGeneratedImageFileMetadata("data:image/jpeg;base64,AAAA", "image/jpeg"), { mimeType: "image/jpeg", extension: "jpg" });
  assert.deepEqual(getGeneratedImageFileMetadata("data:image/webp;base64,AAAA", "image/webp"), { mimeType: "image/webp", extension: "webp" });
  assert.equal(getGeneratedImageFileMetadata("data:image/webp;base64,AAAA", "image/jpeg"), null);
  assert.equal(getGeneratedImageFileMetadata("https://example.test/image.png", "image/png"), null);
});


test("infers image framing from Kannada and Hindi prompts", () => {
  assert.equal(inferImageAspectRatio("ಲಂಬ ಚಿತ್ರದಲ್ಲಿ ಒಂದು ಹೂವು"), "3:4");
  assert.equal(inferImageAspectRatio("ಅಡ್ಡ ಚಿತ್ರದಲ್ಲಿ ಪರ್ವತಗಳು"), "4:3");
  assert.equal(inferImageAspectRatio("ವೈಡ್‌ಸ್ಕ್ರೀನ್ ಸಿನೆಮಾಟಿಕ್ ದೃಶ್ಯ"), "16:9");
  assert.equal(inferImageAspectRatio("ऊर्ध्वाधर चित्र में एक फूल"), "3:4");
  assert.equal(inferImageAspectRatio("क्षैतिज दृश्य में पहाड़"), "4:3");
  assert.equal(inferImageAspectRatio("वाइडस्क्रीन सिनेमाई दृश्य"), "16:9");
});


test("image edits preserve reference identity and change only the requested details", () => {
  const prompt = buildImageEditPrompt(
    "A woman with short curly hair, round glasses, a blue jacket, standing beside a red bicycle",
    "Replace only the background with a quiet Kyoto street at dawn",
  );
  assert.match(prompt, /Original image brief: A woman with short curly hair/);
  assert.match(prompt, /Requested refinement: Replace only the background/);
  assert.match(prompt, /Preserve the exact main subject, identity, face, anatomy, pose, clothing/);
  assert.match(prompt, /Make only the requested refinement/);
  assert.match(prompt, /Do not replace, reinterpret, or redesign the subject/);
});

test("image edit prompt builder rejects an empty refinement and bounds copied source brief", () => {
  assert.equal(buildImageEditPrompt("Original image", "  "), null);
  const prompt = buildImageEditPrompt("x".repeat(1400), "Change only the lighting");
  assert.ok(prompt.length < 6500);
  assert.match(prompt, /x{1200}/);
  assert.doesNotMatch(prompt, /x{1201}/);
});


test("image series compiler locks subject, wardrobe, palette and style across scenes", () => {
  const result = parseImageGenerationInput({
    prompt: "Show the character discovering an ancient observatory",
    series: {
      subject: "Mira, short silver hair, green eyes, small star-shaped scar",
      wardrobe: "Same navy flight jacket with copper fasteners",
      palette: "Midnight navy, copper, muted teal",
      style: "Painterly cinematic 3D with soft atmospheric lighting",
      scene: "Mira enters the observatory and looks toward the telescope",
      sceneNumber: 3,
    },
  });
  assert.equal(result.ok, true);
  assert.match(result.prompt, /IMAGE SERIES CONTINUITY/);
  assert.match(result.prompt, /LOCKED SUBJECT IDENTITY: Mira/);
  assert.match(result.prompt, /LOCKED WARDROBE AND DISTINCTIVE FEATURES: Same navy flight jacket/);
  assert.match(result.prompt, /SCENE NUMBER: 3 of 12/);
  assert.match(result.prompt, /Change only what the CURRENT SCENE/);
});

test("image series compiler leaves ordinary image requests unchanged", () => {
  const prompt = "A lighthouse at sunset";
  assert.equal(buildImageSeriesPrompt(prompt, undefined), prompt);
  assert.equal(buildImageSeriesPrompt(prompt, {}), prompt);
});

test("image series compiler rejects unknown fields, invalid scene numbers and oversized values", () => {
  assert.equal(buildImageSeriesPrompt("A scene", { surprise: "extra" }), null);
  assert.equal(buildImageSeriesPrompt("A scene", { sceneNumber: 0 }), null);
  assert.equal(buildImageSeriesPrompt("A scene", { sceneNumber: 13 }), null);
  assert.equal(buildImageSeriesPrompt("A scene", { subject: "x".repeat(181) }), null);
  assert.equal(parseImageGenerationInput({ prompt: "A scene", series: { sceneNumber: "3" } }).ok, false);
});

test("rejects empty, malformed, and oversized generated image payloads before saving", async () => {
  const { MAX_GENERATED_IMAGE_BYTES } = await import("./image-generation.mjs");
  assert.equal(getGeneratedImageFileMetadata("data:image/png;base64,", "image/png"), null);
  assert.equal(getGeneratedImageFileMetadata("data:image/png;base64,@@@=", "image/png"), null);
  assert.equal(getGeneratedImageFileMetadata("data:image/png;base64,AAAA=", "image/png"), null);
  const oversized = "A".repeat(Math.ceil((MAX_GENERATED_IMAGE_BYTES + 1) / 3) * 4);
  assert.equal(getGeneratedImageFileMetadata("data:image/png;base64," + oversized, "image/png"), null);
  assert.deepEqual(getGeneratedImageFileMetadata("data:image/png;base64,AAAA", "image/png"), { mimeType: "image/png", extension: "png" });
});


test("bounds assistant image dimensions by edge and total pixel count", () => {
  assert.equal(isImageWithinPixelBounds({ width: 12000, height: 1000 }), true);
  assert.equal(isImageWithinPixelBounds({ width: 12001, height: 1000 }), false);
  assert.equal(isImageWithinPixelBounds({ width: 8000, height: 5001 }), false);
  assert.equal(isImageWithinPixelBounds({ width: 0, height: 100 }), false);
  assert.equal(isImageWithinPixelBounds({ width: 100, height: -1 }), false);
  assert.equal(isImageWithinPixelBounds({ width: 100.5, height: 100 }), false);
  assert.equal(isImageWithinPixelBounds(null), false);
  assert.equal(MAX_CHAT_IMAGE_EDGE, 12000);
  assert.equal(MAX_CHAT_IMAGE_PIXELS, 40_000_000);
});


test("reference-image regression corpus preserves exact subject counts, spatial constraints and requested edit scope", () => {
  const corpus = [
    {
      id: "portrait-two-subjects",
      sourceBrief: "Exactly two people: a woman with short curly hair on the viewer-left and a man with round glasses on the viewer-right; both face the camera, standing shoulder-to-shoulder.",
      refinement: "Replace only the background with a quiet Kyoto street at dawn.",
      invariants: ["Exactly two people", "viewer-left", "viewer-right", "standing shoulder-to-shoulder"],
    },
    {
      id: "product-layout",
      sourceBrief: "One amber perfume bottle centered on a pale stone plinth; a single white flower sits behind it on the viewer-right; keep generous negative space above.",
      refinement: "Change only the lighting to warm late-afternoon sunlight.",
      invariants: ["One amber perfume bottle", "centered", "viewer-right", "negative space above"],
    },
    {
      id: "character-pose",
      sourceBrief: "One small astronaut mascot with a cream suit and teal visor, floating horizontally with the left arm extended and knees bent; a tiny orange satellite remains behind the character.",
      refinement: "Change only the nebula color to soft rose and lavender.",
      invariants: ["One small astronaut mascot", "floating horizontally", "left arm extended", "tiny orange satellite remains behind"],
    },
    {
      id: "apparel-identity",
      sourceBrief: "One adult dancer wearing the same emerald-green embroidered jacket, black trousers and silver ankle bells; full-body three-quarter view, right foot forward, both hands visible.",
      refinement: "Replace only the studio background with a warm sandstone courtyard.",
      invariants: ["One adult dancer", "emerald-green embroidered jacket", "right foot forward", "both hands visible"],
    },
  ];

  for (const entry of corpus) {
    const prompt = buildImageEditPrompt(entry.sourceBrief, entry.refinement);
    assert.ok(prompt, entry.id);
    assert.ok(prompt.includes(`Original image brief: ${entry.sourceBrief}`), entry.id);
    assert.ok(prompt.includes(`Requested refinement: ${entry.refinement}`), entry.id);
    assert.match(prompt, /Use the supplied reference image as the source of truth/i, entry.id);
    assert.match(prompt, /Preserve the exact main subject, identity, face, anatomy, pose, clothing/i, entry.id);
    assert.match(prompt, /Make only the requested refinement/i, entry.id);
    assert.match(prompt, /Do not replace, reinterpret, or redesign the subject/i, entry.id);
    for (const invariant of entry.invariants) assert.ok(prompt.includes(invariant), `${entry.id}: missing invariant ${invariant}`);
  }
});
