const SIGNATURES = Object.freeze({
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  jpegStart: [0xff, 0xd8],
  jpegEnd: [0xff, 0xd9],
});

function startsWith(bytes, signature, offset = 0) {
  return signature.every((value, index) => bytes[offset + index] === value);
}

/**
 * Checks the declared image MIME against its container signature and minimum
 * structural envelope. This is not a full decoder and does not validate pixels,
 * chunk CRCs, color profiles, or image safety.
 */
export function inspectImageContainer(bytes, mimeType) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    return { valid: false, format: null, reason: "empty-or-invalid-bytes" };
  }

  if (mimeType === "image/png") {
    const hasSignature = startsWith(bytes, SIGNATURES.png);
    const hasHeader = bytes.byteLength >= 33
      && bytes[8] === 0 && bytes[9] === 0 && bytes[10] === 0 && bytes[11] === 13
      && startsWith(bytes, [0x49, 0x48, 0x44, 0x52], 12);
    const hasEnd = bytes.byteLength >= 45
      && startsWith(bytes, [0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44], bytes.byteLength - 12);
    return {
      valid: hasSignature && hasHeader && hasEnd,
      format: "png",
      reason: hasSignature && hasHeader && hasEnd ? null : "invalid-or-truncated-png-container",
    };
  }

  if (mimeType === "image/jpeg") {
    const valid = bytes.byteLength >= 4
      && startsWith(bytes, SIGNATURES.jpegStart)
      && startsWith(bytes, SIGNATURES.jpegEnd, bytes.byteLength - 2);
    return { valid, format: "jpeg", reason: valid ? null : "invalid-or-truncated-jpeg-container" };
  }

  if (mimeType === "image/webp") {
    const riffLength = bytes.byteLength >= 12
      ? (bytes[4] | (bytes[5] << 8) | (bytes[6] << 16) | (bytes[7] << 24)) >>> 0
      : -1;
    const valid = bytes.byteLength >= 12
      && startsWith(bytes, [0x52, 0x49, 0x46, 0x46])
      && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
      && riffLength === bytes.byteLength - 8;
    return { valid, format: "webp", reason: valid ? null : "invalid-or-truncated-webp-container" };
  }

  return { valid: false, format: null, reason: "unsupported-image-mime-type" };
}
