export const FAST_IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
export const ENHANCED_IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
export const ACCURACY_IMAGE_MODEL = "@cf/black-forest-labs/flux-2-dev";
// Prefer instruction fidelity and detailed rendering for new generations.
// Fast FLUX.1 Schnell remains available as an explicit opt-in model.
export const DEFAULT_IMAGE_MODEL = ACCURACY_IMAGE_MODEL;
export const MAX_IMAGE_PROVIDER_OUTPUT_BYTES = 12 * 1024 * 1024;

export function supportsImageAspectRatio(model, aspectRatio) {
  return model !== FAST_IMAGE_MODEL || aspectRatio === "1:1";
}

export function getImageOutputMimeType(model) {
  return model === ENHANCED_IMAGE_MODEL || model === ACCURACY_IMAGE_MODEL ? "image/png" : "image/jpeg";
}

function isStructurallyValidPng(bytes) {
  if (bytes.length < 57 || !bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return false;
  let offset = 8;
  let sawHeader = false;
  let sawData = false;
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const end = offset + 12 + length;
    if (end > bytes.length) return false;
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    if (!sawHeader) {
      if (type !== "IHDR" || length !== 13) return false;
      const width = bytes.readUInt32BE(offset + 8);
      const height = bytes.readUInt32BE(offset + 12);
      if (!width || !height) return false;
      sawHeader = true;
    } else if (type === "IDAT") {
      sawData = true;
    } else if (type === "IEND") {
      return length === 0 && sawData && end === bytes.length;
    }
    offset = end;
  }
  return false;
}

function isStructurallyValidJpeg(bytes) {
  if (bytes.length < 16 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) return false;
  let offset = 2;
  let sawFrame = false;
  while (offset + 4 <= bytes.length - 2) {
    if (bytes[offset] !== 0xff) { offset += 1; continue; }
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length - 2) return false;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length - 2) return false;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      if (length < 7) return false;
      const height = bytes.readUInt16BE(offset + 3);
      const width = bytes.readUInt16BE(offset + 5);
      if (!width || !height) return false;
      sawFrame = true;
    }
    offset += length;
  }
  return sawFrame;
}

function isStructurallyValidWebp(bytes) {
  if (bytes.length < 25 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") return false;
  if (bytes.readUInt32LE(4) !== bytes.length - 8) return false;
  let offset = 12;
  let sawImage = false;
  while (offset + 8 <= bytes.length) {
    const type = bytes.toString("ascii", offset, offset + 4);
    const length = bytes.readUInt32LE(offset + 4);
    const end = offset + 8 + length + (length % 2);
    if (end > bytes.length) return false;
    if (["VP8 ", "VP8L", "VP8X"].includes(type) && length >= 5) sawImage = true;
    offset = end;
  }
  return sawImage && offset === bytes.length;
}

export function detectImageMimeTypeFromBase64(value) {
  const maxEncodedLength = Math.ceil(MAX_IMAGE_PROVIDER_OUTPUT_BYTES / 3) * 4;
  if (typeof value !== "string" || value.length < 16 || value.length > maxEncodedLength) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const unpadded = value.replace(/=+$/, "");
  if (unpadded.length % 4 === 1 || (value.includes("=") && value.length % 4 !== 0)) return null;

  const bytes = Buffer.from(value, "base64");
  if (!bytes.length || bytes.length > MAX_IMAGE_PROVIDER_OUTPUT_BYTES ||
      bytes.toString("base64").replace(/=+$/, "") !== unpadded) return null;

  if (isStructurallyValidPng(bytes)) return "image/png";
  if (isStructurallyValidJpeg(bytes)) return "image/jpeg";
  if (isStructurallyValidWebp(bytes)) return "image/webp";
  return null;
}

export function resolveImageModel(value) {
  if (value === undefined || value === null || value === "") return DEFAULT_IMAGE_MODEL;
  if (value === "flux-1-schnell") return FAST_IMAGE_MODEL;
  if (value === "flux-2-klein-4b") return ENHANCED_IMAGE_MODEL;
  if (value === "flux-2-dev") return ACCURACY_IMAGE_MODEL;
  throw new Error("Unsupported Aahana image model selection. Choose flux-1-schnell, flux-2-klein-4b or flux-2-dev, or leave it unset for the accuracy-first default model.");
}

export function buildImageProviderRequest({ model, prompt, steps = 8, seed, width = 1024, height = 1024 }) {
  if (model === ENHANCED_IMAGE_MODEL || model === ACCURACY_IMAGE_MODEL) {
    const body = new FormData();
    body.set("prompt", prompt);
    body.set("width", String(width));
    body.set("height", String(height));
    if (model === ACCURACY_IMAGE_MODEL) {
      body.set("steps", "25");
      body.set("guidance", "4");
      if (Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff) body.set("seed", String(seed));
    }
    return {
      method: "POST",
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(55000),
    };
  }

  return {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt, steps }),
    cache: "no-store",
    signal: AbortSignal.timeout(55000),
  };
}
