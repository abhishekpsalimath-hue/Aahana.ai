export const MAX_REFERENCE_IMAGE_BYTES = 2 * 1024 * 1024;
export const SUPPORTED_REFERENCE_IMAGE_TYPES = Object.freeze([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export function readFileAsDataUrl(file, { FileReaderCtor = globalThis.FileReader } = {}) {
  if (!file || typeof file.arrayBuffer !== "function" || typeof FileReaderCtor !== "function") {
    return Promise.reject(new TypeError("A supported browser file is required."));
  }
  if (!SUPPORTED_REFERENCE_IMAGE_TYPES.includes(file.type) ||
      !Number.isInteger(file.size) || file.size < 1 || file.size > MAX_REFERENCE_IMAGE_BYTES) {
    return Promise.reject(new TypeError("Choose a PNG, JPEG or WebP reference image up to 2 MB."));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReaderCtor();
    reader.onload = () => {
      const expectedPrefix = `data:${file.type};base64,`;
      if (typeof reader.result === "string" && reader.result.startsWith(expectedPrefix) &&
          /^[A-Za-z0-9+/]+={0,2}$/.test(reader.result.slice(expectedPrefix.length))) {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read the selected reference image."));
      }
    };
    reader.onerror = () => reject(new Error("Could not read the selected reference image."));
    try {
      reader.readAsDataURL(file);
    } catch {
      reject(new Error("Could not read the selected reference image."));
    }
  });
}
