import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import ExcelJS from "exceljs";
import { createBoundedTextCollector } from "@/lib/files/bounded-extraction.mjs";
import { hasExpectedFileSignature } from "@/lib/files/file-signature.mjs";
import { normalizeExtractedDocumentText, normalizeSpreadsheetCellText } from "@/lib/files/document-text-normalization.mjs";
import { formatPdfPageText, joinPdfTextItems } from "@/lib/files/pdf-page-provenance.mjs";
import { formatSpreadsheetRow } from "@/lib/files/spreadsheet-row-format.mjs";
import { describeSpreadsheetCellValue } from "@/lib/files/spreadsheet-cell-value.mjs";
import { htmlToStructuredDocumentText } from "@/lib/files/docx-structured-text.mjs";
import { evaluateFileAnalysisEligibility, FILE_ANALYSIS_XLSX_TYPE, isFileAnalysisImageType } from "@/lib/files/file-analysis-policy.mjs";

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
  const metadataEligibility = evaluateFileAnalysisEligibility({
    mimeType: file.mime_type,
    sizeBytes: file.size_bytes,
  });
  if (!metadataEligibility.allowed) {
    return NextResponse.json({ error: metadataEligibility.message }, { status: metadataEligibility.status });
  }

  const { data: blob, error: downloadError } = await supabase.storage.from(file.bucket_id).download(file.object_path);
  if (downloadError || !blob) {
    console.error("Aahana file download for analysis failed:", downloadError?.message);
    return NextResponse.json({ error: "Could not read the stored file." }, { status: 500 });
  }
  const blobEligibility = evaluateFileAnalysisEligibility({ mimeType: file.mime_type, sizeBytes: blob.size });
  if (!blobEligibility.allowed) {
    return NextResponse.json({ error: blobEligibility.message }, { status: blobEligibility.status });
  }

  try {
    const buffer = Buffer.from(await blob.arrayBuffer());
    if (!hasExpectedFileSignature(buffer, file.mime_type)) {
      return NextResponse.json({ error: "The stored file content does not match its declared file type." }, { status: 415 });
    }
    if (isFileAnalysisImageType(file.mime_type)) {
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
      const output = createBoundedTextCollector(MAX_EXTRACTED_CHARACTERS);
      let pageNumber = 0;
      let pageLimitReached = false;
      await pdfParse(buffer, {
        pagerender: async (page) => {
          pageNumber += 1;
          if (pageNumber > 40) {
            pageLimitReached = true;
            return "";
          }
          const content = await page.getTextContent();
          const pageText = joinPdfTextItems(content.items);
          if (pageText && !output.append(formatPdfPageText(pageNumber, pageText))) {
            return "";
          }
          return "";
        },
      });
      extracted = output.text;
      extractionTruncated = output.truncated || pageLimitReached;
      extractionCharacterCount = output.totalCharacters;
    } else if (file.mime_type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      const parsed = await mammoth.convertToHtml({ buffer });
      extracted = htmlToStructuredDocumentText(parsed.value || "");
    } else if (file.mime_type === FILE_ANALYSIS_XLSX_TYPE) {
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
          const cells = [];
          for (let columnNumber = 1; columnNumber <= columnLimit; columnNumber++) {
            const cell = row.getCell(columnNumber);
            const value = describeSpreadsheetCellValue(cell.value, cell.text);
            cells.push({ columnNumber, value: normalizeSpreadsheetCellText(value) });
          }
          const formattedRow = formatSpreadsheetRow(rowNumber, cells);
          if (formattedRow && !output.append(formattedRow)) break;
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
