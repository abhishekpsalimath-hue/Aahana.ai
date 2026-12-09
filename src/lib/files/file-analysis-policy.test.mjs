import test from "node:test";
import assert from "node:assert/strict";
import {
  getDownloadedFileSizeError,
  getFileAnalysisPolicyError,
  isImageAnalysisMimeType,
  isSpreadsheetAnalysisMimeType,
  isSupportedFileAnalysisMimeType,
  MAX_ANALYZABLE_FILE_BYTES,
  MAX_ANALYZABLE_IMAGE_BYTES,
  XLSX_MIME_TYPE,
} from "./file-analysis-policy.mjs";

const supported = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  XLSX_MIME_TYPE,
  "text/plain",
  "text/markdown",
  "text/csv",
  "image/png",
  "image/jpeg",
  "image/webp",
];

test("allows only the documented PDF, Office, text and image formats", () => {
  for (const mimeType of supported) assert.equal(isSupportedFileAnalysisMimeType(mimeType), true, mimeType);
  for (const mimeType of ["application/octet-stream", "application/msword", "application/vnd.ms-excel", "image/gif", "", null, 42]) {
    assert.equal(isSupportedFileAnalysisMimeType(mimeType), false);
  }
});

test("classifies image and spreadsheet formats without accepting lookalikes", () => {
  assert.equal(isImageAnalysisMimeType("image/png"), true);
  assert.equal(isImageAnalysisMimeType("image/webp"), true);
  assert.equal(isImageAnalysisMimeType("image/gif"), false);
  assert.equal(isSpreadsheetAnalysisMimeType(XLSX_MIME_TYPE), true);
  assert.equal(isSpreadsheetAnalysisMimeType("text/csv"), false);
});

test("rejects missing, empty, invalid and oversized persisted file sizes", () => {
  for (const size_bytes of [undefined, null, 0, -1, 1.5, "12", Number.NaN, MAX_ANALYZABLE_FILE_BYTES + 1]) {
    assert.deepEqual(getFileAnalysisPolicyError({ mime_type: "text/plain", size_bytes }), {
      status: 413,
      error: "This file exceeds the analysis size limit.",
    });
  }
  assert.equal(getFileAnalysisPolicyError({ mime_type: "text/plain", size_bytes: 1 }), null);
  assert.equal(getFileAnalysisPolicyError({ mime_type: "text/plain", size_bytes: MAX_ANALYZABLE_FILE_BYTES }), null);
});

test("rejects unsupported formats before attempting document parsers", () => {
  assert.deepEqual(getFileAnalysisPolicyError({ mime_type: "application/octet-stream", size_bytes: 20 }), {
    status: 415,
    error: "Analysis currently supports PDF, DOCX, XLSX, TXT, Markdown and CSV files. Image analysis for stored files is not enabled yet.",
  });
  assert.deepEqual(getFileAnalysisPolicyError(null), {
    status: 413,
    error: "This file exceeds the analysis size limit.",
  });
});

test("applies the stricter 2 MB image-analysis limit", () => {
  assert.equal(MAX_ANALYZABLE_IMAGE_BYTES, 2 * 1024 * 1024);
  assert.equal(getFileAnalysisPolicyError({ mime_type: "image/png", size_bytes: MAX_ANALYZABLE_IMAGE_BYTES }), null);
  assert.deepEqual(getFileAnalysisPolicyError({ mime_type: "image/jpeg", size_bytes: MAX_ANALYZABLE_IMAGE_BYTES + 1 }), {
    status: 413,
    error: "Saved image analysis supports images up to 2 MB. Open the file and attach a smaller image in the chat.",
  });
});

test("rechecks the downloaded object size independently of stored metadata", () => {
  assert.equal(getDownloadedFileSizeError(1), null);
  assert.equal(getDownloadedFileSizeError(MAX_ANALYZABLE_FILE_BYTES), null);
  assert.deepEqual(getDownloadedFileSizeError(MAX_ANALYZABLE_FILE_BYTES + 1), {
    status: 413,
    error: "This file exceeds the analysis size limit.",
  });
  assert.deepEqual(getDownloadedFileSizeError(MAX_ANALYZABLE_IMAGE_BYTES + 1, "image/png"), {
    status: 413,
    error: "Saved image analysis supports images up to 2 MB. Open the file and attach a smaller image in the chat.",
  });
  assert.equal(getDownloadedFileSizeError(MAX_ANALYZABLE_IMAGE_BYTES, "image/jpeg"), null);
  for (const invalidSize of [Number.NaN, Number.POSITIVE_INFINITY, -1, 0, 1.5, "1024", null]) {
    assert.deepEqual(getDownloadedFileSizeError(invalidSize), {
      status: 413,
      error: "This file exceeds the analysis size limit.",
    });
  }
});
