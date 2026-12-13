import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import ExcelJS from "exceljs";
import { createBoundedTextCollector } from "@/lib/files/bounded-extraction.mjs";
import { extractBoundedPdfText } from "@/lib/files/pdf-extraction.mjs";
import { hasExpectedFileSignature } from "@/lib/files/file-signature.mjs";
import { normalizeExtractedDocumentText, normalizeSpreadsheetCellText } from "@/lib/files/document-text-normalization.mjs";
import { getDownloadedFileSizeError, getFileAnalysisPolicyError, isImageAnalysisMimeType, isSpreadsheetAnalysisMimeType } from "@/lib/files/file-analysis-policy.mjs";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_EXTRACTED_CHARACTERS = 14000;

export async function POST(_request, { params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const { data: file, error } = await supabase.from("user_files")
    .select("id, bucket_id, object_path, original_filename, mime_type, size_bytes")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error || !file) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const policyError = getFileAnalysisPolicyError(file);
  if (policyError) {
    return NextResponse.json({ error: policyError.error }, { status: policyError.status });
  }

  const { data: blob, error: downloadError } = await supabase.storage.from(file.bucket_id).download(file.object_path);
  if (downloadError || !blob) {
    console.error("Aahana file download for analysis failed:", downloadError?.message);
    return NextResponse.json({ error: "Could not read the stored file." }, { status: 500 });
  }
  const downloadedSizeError = getDownloadedFileSizeError(blob.size, file.mime_type);
  if (downloadedSizeError) {
    return NextResponse.json({ error: downloadedSizeError.error }, { status: downloadedSizeError.status });
  }

  try {
    const buffer = Buffer.from(await blob.arrayBuffer());
    if (!hasExpectedFileSignature(buffer, file.mime_type)) {
      return NextResponse.json({ error: "The stored file content does not match its declared file type." }, { status: 415 });
    }
    if (isImageAnalysisMimeType(file.mime_type)) {
      return NextResponse.json({
        filename: file.original_filename,
        mimeType: file.mime_type,
        imageDataUrl: "data:" + file.mime_type + ";base64," + buffer.toString("base64"),
      });
    }
    let extracted = "";
    let extractionTruncated = false;
    let extractionCharacterCount;
    if (file.mime_type === "application/pdf") {
      const parsed = await extractBoundedPdfText(buffer, { parsePdf: pdfParse });
      extracted = parsed.text;
      extractionTruncated = parsed.truncated;
      extractionCharacterCount = parsed.extractedCharacters;
    } else if (file.mime_type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      const parsed = await mammoth.extractRawText({ buffer });
      extracted = parsed.value || "";
    } else if (isSpreadsheetAnalysisMimeType(file.mime_type)) {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      const output = createBoundedTextCollector(MAX_EXTRACTED_CHARACTERS);
      const sheets = workbook.worksheets.slice(0, 8);
      for (const sheet of sheets) {
        if (!output.append(`SHEET: ${sheet.name}`)) break;
        const rowLimit = Math.min(sheet.rowCount || 0, 200);
        const columnLimit = Math.min(sheet.columnCount || 0, 30);
        for (let rowNumber = 1; rowNumber <= rowLimit; rowNumber++) {
          const row = sheet.getRow(rowNumber);
          const values = [];
          for (let columnNumber = 1; columnNumber <= columnLimit; columnNumber++) {
            const cell = row.getCell(columnNumber);
            const value = cell.text || (cell.value == null ? "" : String(cell.value));
            values.push(normalizeSpreadsheetCellText(value));
          }
          if (values.some(Boolean) && !output.append(values.join(" | "))) break;
        }
        if (output.truncated) break;
      }
      if (workbook.worksheets.length > 8 && !output.truncated) {
        output.append("[Only the first 8 worksheets were included.]");
      }
      extracted = output.text;
      extractionTruncated = output.truncated || workbook.worksheets.length > 8;
      extractionCharacterCount = output.totalCharacters;
    } else {
      extracted = buffer.toString("utf8");
    }

    extracted = normalizeExtractedDocumentText(extracted);
    if (!extracted) {
      return NextResponse.json({ error: "No readable text was found. This may be a scanned PDF; OCR is not enabled for stored documents yet." }, { status: 422 });
    }

    const truncated = extractionTruncated || extracted.length > MAX_EXTRACTED_CHARACTERS;
    return NextResponse.json({
      filename: file.original_filename,
      mimeType: file.mime_type,
      text: extracted.slice(0, MAX_EXTRACTED_CHARACTERS),
      truncated,
      extractedCharacters: extractionCharacterCount ?? extracted.length,
    });
  } catch (parseError) {
    console.error("Aahana document extraction failed:", parseError?.message || "unknown error");
    return NextResponse.json({ error: "This document could not be read. Please check that it is not damaged or password-protected." }, { status: 422 });
  }
}
