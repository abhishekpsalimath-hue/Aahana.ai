export const FILE_ANALYSIS_MAX_BYTES = 10 * 1024 * 1024;
export const FILE_ANALYSIS_MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const FILE_ANALYSIS_XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const TEXT_TYPES = new Set(["text/plain", "text/markdown", "text/csv"]);
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const UNSUPPORTED_MESSAGE = "Analysis currently supports PDF, DOCX, XLSX, TXT, Markdown and CSV files. Image analysis for stored files is not enabled yet.";
const TOO_LARGE_MESSAGE = "This file exceeds the analysis size limit.";
const IMAGE_TOO_LARGE_MESSAGE = "Saved image analysis supports images up to 2 MB. Open the file and attach a smaller image in the chat.";

/**
 * Validate persisted metadata and downloaded object size before parsing.
 * This policy is intentionally pure so every boundary can be regression-tested.
 */
export function evaluateFileAnalysisEligibility({ mimeType, sizeBytes } = {}) {
  if (!Number.isInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > FILE_ANALYSIS_MAX_BYTES) {
    return Object.freeze({ allowed: false, status: 413, code: "file_size_out_of_bounds", message: TOO_LARGE_MESSAGE });
  }

  if (IMAGE_TYPES.has(mimeType) && sizeBytes > FILE_ANALYSIS_MAX_IMAGE_BYTES) {
    return Object.freeze({ allowed: false, status: 413, code: "image_size_out_of_bounds", message: IMAGE_TOO_LARGE_MESSAGE });
  }

  const supported = TEXT_TYPES.has(mimeType) ||
    mimeType === "application/pdf" ||
    mimeType === DOCX_TYPE ||
    mimeType === FILE_ANALYSIS_XLSX_TYPE ||
    IMAGE_TYPES.has(mimeType);

  if (!supported) {
    return Object.freeze({ allowed: false, status: 415, code: "unsupported_file_type", message: UNSUPPORTED_MESSAGE });
  }

  const kind = IMAGE_TYPES.has(mimeType) ? "image" :
    mimeType === "application/pdf" ? "pdf" :
    mimeType === DOCX_TYPE ? "docx" :
    mimeType === FILE_ANALYSIS_XLSX_TYPE ? "xlsx" : "text";

  return Object.freeze({ allowed: true, status: 200, code: "supported", kind });
}

export function isFileAnalysisImageType(mimeType) {
  return IMAGE_TYPES.has(mimeType);
}
