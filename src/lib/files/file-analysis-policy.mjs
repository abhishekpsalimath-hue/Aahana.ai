export const MAX_ANALYZABLE_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_ANALYZABLE_IMAGE_BYTES = 2 * 1024 * 1024;
export const XLSX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const TEXT_MIME_TYPES = new Set(["text/plain", "text/markdown", "text/csv"]);
const IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const SUPPORTED_MIME_TYPES = new Set([
  ...TEXT_MIME_TYPES,
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  XLSX_MIME_TYPE,
  ...IMAGE_MIME_TYPES,
]);

export function isSupportedFileAnalysisMimeType(mimeType) {
  return typeof mimeType === "string" && SUPPORTED_MIME_TYPES.has(mimeType);
}

export function isImageAnalysisMimeType(mimeType) {
  return typeof mimeType === "string" && IMAGE_MIME_TYPES.has(mimeType);
}

export function isSpreadsheetAnalysisMimeType(mimeType) {
  return mimeType === XLSX_MIME_TYPE;
}

/** Return the existing API rejection contract for persisted file metadata. */
export function getFileAnalysisPolicyError(file) {
  if (!Number.isInteger(file?.size_bytes) ||
      file.size_bytes < 1 ||
      file.size_bytes > MAX_ANALYZABLE_FILE_BYTES) {
    return { status: 413, error: "This file exceeds the analysis size limit." };
  }

  if (!isSupportedFileAnalysisMimeType(file.mime_type)) {
    return {
      status: 415,
      error: "Analysis currently supports PDF, DOCX, XLSX, TXT, Markdown and CSV files. Image analysis for stored files is not enabled yet.",
    };
  }

  if (isImageAnalysisMimeType(file.mime_type) &&
      file.size_bytes > MAX_ANALYZABLE_IMAGE_BYTES) {
    return {
      status: 413,
      error: "Saved image analysis supports images up to 2 MB. Open the file and attach a smaller image in the chat.",
    };
  }

  return null;
}

/** Recheck the downloaded object independently of the database metadata. */
export function getDownloadedFileSizeError(sizeBytes, mimeType) {
  return !Number.isInteger(sizeBytes) ||
    sizeBytes < 1 ||
    sizeBytes > MAX_ANALYZABLE_FILE_BYTES
    ? { status: 413, error: "This file exceeds the analysis size limit." }
    : isImageAnalysisMimeType(mimeType) && sizeBytes > MAX_ANALYZABLE_IMAGE_BYTES
      ? { status: 413, error: "Saved image analysis supports images up to 2 MB. Open the file and attach a smaller image in the chat." }
      : null;
}
