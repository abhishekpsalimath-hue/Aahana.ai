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

export function detectImageMimeTypeFromBase64(value) {
  const maxEncodedLength = Math.ceil(MAX_IMAGE_PROVIDER_OUTPUT_BYTES / 3) * 4;
  if (typeof value !== "string" || value.length < 16 || value.length > maxEncodedLength) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const unpadded = value.replace(/=+$/, "");
  if (unpadded.length % 4 === 1 || (value.includes("=") && value.length % 4 !== 0)) return null;

  const bytes = Buffer.from(value, "base64");
  if (!bytes.length || bytes.length > MAX_IMAGE_PROVIDER_OUTPUT_BYTES ||
      bytes.toString("base64").replace(/=+$/, "") !== unpadded) return null;

  // A magic-byte prefix is not enough: truncated provider responses can still
  // look like images. Require complete container structure before returning it.
  if (bytes.length >= 33 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    let offset = 8;
    let sawHeader = false;
    let sawEnd = false;
    while (offset + 12 <= bytes.length) {
      const length = bytes.readUInt32BE(offset);
      const chunkType = bytes.toString("ascii", offset + 4, offset + 8);
      const chunkEnd = offset + 12 + length;
      if (chunkEnd > bytes.length) return null;
      if (!sawHeader) {
        if (chunkType !== "IHDR" || length !== 13) return null;
        const width = bytes.readUInt32BE(offset + 8);
        const height = bytes.readUInt32BE(offset + 12);
        if (!width || !height) return null;
        sawHeader = true;
      }
      if (chunkType === "IEND") {
        if (length !== 0 || chunkEnd !== bytes.length) return null;
        sawEnd = true;
        break;
      }
      offset = chunkEnd;
    }
    return sawHeader && sawEnd ? "image/png" : null;
  }

  if (bytes.length >= 12 && bytes[0] === 0xff && bytes[1] === 0xd8 &&
      bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9) {
    let offset = 2;
    let sawFrame = false;
    let sawScan = false;
    while (offset + 4 <= bytes.length - 2) {
      if (bytes[offset] !== 0xff) return null;
      while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
      const marker = bytes[offset++];
      if (marker === 0xd9) break;
      if (marker === 0xda) {
        // A JPEG needs a Start Of Scan segment and actual entropy-coded data;
        // SOF + EOI alone is only a truncated frame header, not an image.
        if (!sawFrame || offset + 2 > bytes.length - 2) return null;
        const scanLength = bytes.readUInt16BE(offset);
        if (scanLength < 2 || offset + scanLength > bytes.length - 2) return null;
        offset += scanLength;
        if (offset >= bytes.length - 2) return null;
        sawScan = true;
        break;
      }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > bytes.length - 2) return null;
      const segmentLength = bytes.readUInt16BE(offset);
      if (segmentLength < 2 || offset + segmentLength > bytes.length - 2) return null;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        if (segmentLength < 7) return null;
        const height = bytes.readUInt16BE(offset + 3);
        const width = bytes.readUInt16BE(offset + 5);
        if (!width || !height) return null;
        sawFrame = true;
      }
      offset += segmentLength;
    }
    return sawFrame && sawScan ? "image/jpeg" : null;
  }

  if (bytes.length >= 20 && bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP" && bytes.readUInt32LE(4) === bytes.length - 8) {
    let offset = 12;
    let sawImageChunk = false;
    while (offset + 8 <= bytes.length) {
      const chunkType = bytes.toString("ascii", offset, offset + 4);
      const chunkLength = bytes.readUInt32LE(offset + 4);
      const chunkEnd = offset + 8 + chunkLength + (chunkLength % 2);
      if (chunkEnd > bytes.length) return null;
      if ((chunkType === "VP8 " && chunkLength >= 10) ||
          (chunkType === "VP8L" && chunkLength >= 5) ||
          (chunkType === "VP8X" && chunkLength >= 10)) sawImageChunk = true;
      offset = chunkEnd;
    }
    return sawImageChunk && offset === bytes.length ? "image/webp" : null;
  }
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
