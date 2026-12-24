import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateFileAnalysisEligibility,
  FILE_ANALYSIS_MAX_BYTES,
  FILE_ANALYSIS_MAX_IMAGE_BYTES,
  FILE_ANALYSIS_XLSX_TYPE,
  isFileAnalysisImageType,
} from "./file-analysis-policy.mjs";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

test("accepts every supported document and image type with an explicit extraction kind", () => {
  const supported = [
    ["text/plain", "text"],
    ["text/markdown", "text"],
    ["text/csv", "text"],
    ["application/pdf", "pdf"],
    [DOCX, "docx"],
    [FILE_ANALYSIS_XLSX_TYPE, "xlsx"],
    ["image/png", "image"],
    ["image/jpeg", "image"],
    ["image/webp", "image"],
  ];
  for (const [mimeType, kind] of supported) {
    assert.deepEqual(evaluateFileAnalysisEligibility({ mimeType, sizeBytes: 1024 }), {
      allowed: true, status: 200, code: "supported", kind,
    }, mimeType);
  }
});

test("accepts exact file and image size boundaries", () => {
  assert.equal(evaluateFileAnalysisEligibility({
    mimeType: "application/pdf", sizeBytes: FILE_ANALYSIS_MAX_BYTES,
  }).allowed, true);
  assert.equal(evaluateFileAnalysisEligibility({
    mimeType: "image/png", sizeBytes: FILE_ANALYSIS_MAX_IMAGE_BYTES,
  }).allowed, true);
});

test("rejects empty, malformed, oversized and non-integer byte counts", () => {
  for (const sizeBytes of [undefined, null, 0, -1, 1.5, NaN, Infinity, FILE_ANALYSIS_MAX_BYTES + 1]) {
    const result = evaluateFileAnalysisEligibility({ mimeType: "application/pdf", sizeBytes });
    assert.equal(result.allowed, false, String(sizeBytes));
    assert.equal(result.status, 413);
    assert.equal(result.code, "file_size_out_of_bounds");
  }
});

test("rejects images above the stricter image analysis boundary", () => {
  for (const mimeType of ["image/png", "image/jpeg", "image/webp"]) {
    const result = evaluateFileAnalysisEligibility({
      mimeType, sizeBytes: FILE_ANALYSIS_MAX_IMAGE_BYTES + 1,
    });
    assert.equal(result.allowed, false, mimeType);
    assert.equal(result.status, 413);
    assert.equal(result.code, "image_size_out_of_bounds");
    assert.match(result.message, /up to 2 MB/);
  }
});

test("rejects unsupported types without conflating them with malformed sizes", () => {
  const result = evaluateFileAnalysisEligibility({ mimeType: "application/zip", sizeBytes: 1024 });
  assert.equal(result.allowed, false);
  assert.equal(result.status, 415);
  assert.equal(result.code, "unsupported_file_type");
  assert.match(result.message, /PDF, DOCX, XLSX/);
});

test("image type guard recognises only the supported stored image formats", () => {
  assert.equal(isFileAnalysisImageType("image/png"), true);
  assert.equal(isFileAnalysisImageType("image/jpeg"), true);
  assert.equal(isFileAnalysisImageType("image/webp"), true);
  assert.equal(isFileAnalysisImageType("image/svg+xml"), false);
  assert.equal(isFileAnalysisImageType("application/pdf"), false);
});
