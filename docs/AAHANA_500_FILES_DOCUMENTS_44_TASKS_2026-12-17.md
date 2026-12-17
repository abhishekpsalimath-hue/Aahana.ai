# Files and documents — 44-task evidence-based workstream inventory

Date: 2026-12-17
Programme: Aahana 500-task successor, allocation from issue #564.
Baseline: `main` at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`.
Branch: `audit/500-task-reconciliation-20261217`.
Owner for all proposed work: Aahana engineering (individual owner assignment remains pending).

## Evidence inspected

- `src/app/api/files/route.js`: authenticated listing/upload, private bucket, allowlisted MIME types, 10 MiB limit, project filtering.
- `src/app/api/files/[id]/route.js`: owner-scoped open/delete and 60-second signed URLs.
- `src/app/api/files/[id]/analyze/route.js`: bounded extraction and PDF/DOCX/XLSX/text/image parser paths.
- `src/lib/files/bounded-extraction.mjs`, `document-text-normalization.mjs`, `docx-structured-text.mjs`, `file-signature.mjs`, `pdf-page-provenance.mjs`, `spreadsheet-cell-value.mjs`, `spreadsheet-row-format.mjs` and their unit tests.
- Existing PR #553 proposes DOCX surrogate-entity hardening; it remains draft and must be reconciled against current main before duplicate work.

## Inventory

All 44 records are **proposed**. Existing helper tests and open PRs are baseline evidence only.

| ID | Priority | Measurable acceptance criteria | Source paths | Dependencies / conflict key | Status, evidence, blocker and next action |
|---|---|---|---|---|---|
| `FD-001` | P1 | Files GET requires a signed-in user and returns only that user's metadata; cross-user rows never appear. | `api/files/route.js` | FD-002; ownership | proposed; add authenticated route tests. |
| `FD-002` | P1 | File open resolves metadata by both file ID and authenticated owner; foreign IDs return 404. | `api/files/[id]/route.js` | FD-001; owner-scoped read | proposed; add cross-user signed-URL no-call test. |
| `FD-003` | P1 | File delete is owner-scoped and cannot remove another user's metadata or storage object. | `api/files/[id]/route.js` | FD-002; owner-scoped delete | proposed; inspect complete delete path and add failure-path tests. |
| `FD-004` | P1 | Upload rejects unauthenticated requests before storage or metadata writes. | `api/files/route.js` | FD-001; upload auth | proposed; add route tests with storage call counters. |
| `FD-005` | P1 | Upload accepts only the explicit allowlist of document, code and image MIME types; unsupported types return 415/400 consistently. | `api/files/route.js; build/source-file-policy.mjs` | FD-004; MIME allowlist | proposed; add full allowlist matrix. |
| `FD-006` | P1 | Upload enforces the 10 MiB byte limit using actual file bytes, not only client-provided metadata. | `api/files/route.js` | FD-004; upload size | proposed; test exact boundary and oversize rejection. |
| `FD-007` | P1 | Stored object path is namespaced to the authenticated owner and cannot be controlled through path traversal or client-supplied IDs. | `api/files/route.js; api/files/[id]/route.js` | FD-004; storage path | proposed; add adversarial filename/path tests. |
| `FD-008` | P1 | Metadata insert failure triggers safe storage cleanup for the just-uploaded object without deleting unrelated objects. | `api/files/route.js` | FD-007; upload rollback | proposed; test storage cleanup on insert failure. |
| `FD-009` | P2 | Project filtering validates project IDs and remains owner-scoped for both filtered and unfiltered listing. | `api/files/route.js` | FD-001; project filter | proposed; add invalid/foreign project tests. |
| `FD-010` | P2 | File listing returns stable sort order and bounded result count; pagination/truncation is explicit when records exceed the limit. | `api/files/route.js` | FD-001; list contract | proposed; inspect query cap and add paging tests. |
| `FD-011` | P1 | Open links are short-lived signed URLs and never expose raw private storage object paths. | `api/files/[id]/route.js` | FD-002; signed URL | proposed; test 60-second expiry and response shape. |
| `FD-012` | P1 | Delete removes only the selected private object and metadata; partial failures are surfaced and safely recoverable. | `api/files/[id]/route.js` | FD-003; delete consistency | proposed; add storage/DB failure matrix. |
| `FD-013` | P1 | Analyze endpoint requires authentication and owner-scoped file metadata before downloading object bytes. | `api/files/[id]/analyze/route.js` | FD-002; analysis auth | proposed; add unauthenticated/foreign-file no-download tests. |
| `FD-014` | P1 | Analysis rejects files above 10 MiB and extracted content above 14,000 characters with explicit truncation metadata. | `api/files/[id]/analyze/route.js; bounded-extraction.mjs` | FD-013; extraction bounds | proposed; add exact boundary tests. |
| `FD-015` | P1 | Stored bytes must match the declared MIME signature before any PDF, DOCX, XLSX or image parser receives them. | `file-signature.mjs; file-signature.test.mjs; api/files/[id]/analyze/route.js` | FD-013; parser boundary | production-released on main `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; tests cover PDF/Office/image/text signatures and mismatches; route checks signature before parser invocation; Production deployment `dpl_9agSMQMqGdXG8xXDope4JhUABDAe` is READY. |
| `FD-016` | P1 | Malformed, truncated and mismatched file containers fail safely without returning partial content as a successful analysis. | `file-signature.mjs; api/files/[id]/analyze/route.js` | FD-015; parser error handling | proposed; expand corrupt fixture corpus. |
| `FD-017` | P2 | Bounded extraction tracks accepted length, original character count and truncation accurately across multiple appended chunks. | `bounded-extraction.mjs; bounded-extraction.test.mjs` | FD-014; extraction accounting | proposed; extend separator and multi-chunk boundaries. |
| `FD-018` | P2 | Bounded extraction never splits a UTF-16 surrogate pair at its character ceiling and remains within the configured budget. | `bounded-extraction.mjs; bounded-extraction.test.mjs` | FD-017; Unicode boundary | proposed; add emoji-at-limit matrix. |
| `FD-019` | P2 | Text normalization removes NUL bytes while preserving ordinary letters, punctuation and Unicode text. | `document-text-normalization.mjs; document-text-normalization.test.mjs` | FD-020; normalization | proposed; expand multilingual fixture coverage. |
| `FD-020` | P2 | Spreadsheet cell normalization collapses embedded tabs/newlines into one cell line without merging adjacent cells. | `document-text-normalization.mjs` | FD-019; cell normalization | proposed; add whitespace boundary tests. |
| `FD-021` | P1 | PDF extraction retains one-based page markers for every non-empty page and omits markers only for empty pages. | `pdf-page-provenance.mjs; pdf-page-provenance.test.mjs` | FD-022; page provenance | production-released on main `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; unit tests cover one-based markers and empty-page omission; production route applies the helper to each non-empty page; READY deployment `dpl_9agSMQMqGdXG8xXDope4JhUABDAe`. |
| `FD-022` | P1 | PDF text items are joined using baseline/EOL metadata so lines and reading order are preserved in extracted context. | `pdf-page-provenance.mjs; pdf-page-provenance.test.mjs` | FD-021; PDF layout | CI-tested in draft PR [#622](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/622), exact head `39b0ea45019d98d2f653982005730e0014494b16`; Actions run `50018060958` passed full tests and production build; Preview/device verification pending. |
| `FD-023` | P2 | PDF page numbers are validated as positive integers and invalid page metadata cannot create false citations. | `pdf-page-provenance.mjs` | FD-021; provenance validation | production-released on main `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; unit tests reject zero, negative, fractional, string and null page numbers; production route uses the validated helper; READY deployment `dpl_9agSMQMqGdXG8xXDope4JhUABDAe`. |
| `FD-024` | P2 | Scanned/image-only PDFs are identified as having no extractable text and the user receives a clear next step instead of a fabricated summary. | `api/files/[id]/analyze/route.js` | FD-021; OCR capability boundary | proposed; add empty extraction behaviour test; no paid OCR calls. |
| `FD-025` | P2 | PDF extraction reports whether content was truncated and which page range was actually included. | `api/files/[id]/analyze/route.js; bounded-extraction.mjs; pdf-page-provenance.mjs` | FD-014; provenance metadata | proposed; define stable response fields and tests. |
| `FD-026` | P1 | DOCX conversion preserves table row boundaries and cell separators so tabular meaning is not flattened away. | `docx-structured-text.mjs; docx-structured-text.test.mjs` | FD-027; DOCX structure | production-released on main `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; regression tests cover table row markers, cell separators, multiple paragraphs, explicit line breaks and malformed table HTML; READY deployment `dpl_9agSMQMqGdXG8xXDope4JhUABDAe`. |
| `FD-027` | P1 | DOCX named and numeric HTML entities decode safely; invalid code points and malformed surrogate entities do not corrupt output. | `docx-structured-text.mjs; docx-structured-text.test.mjs; PR #553` | FD-026; entity decoding | production-released on main `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; exact regression test covers hexadecimal and decimal UTF-16 surrogate entities; Production deployment `dpl_9agSMQMqGdXG8xXDope4JhUABDAe` is READY. Redundant stale PR #553 closed. |
| `FD-028` | P2 | DOCX headings, paragraphs, lists and tables retain readable separators without duplicate blank-line inflation. | `docx-structured-text.mjs` | FD-026; structural formatting | proposed; add representative Mammoth HTML fixtures. |
| `FD-029` | P2 | DOCX extraction preserves Unicode, punctuation and non-Latin text across paragraphs and table cells. | `docx-structured-text.mjs; document-text-normalization.mjs` | FD-026; Unicode | proposed; add Kannada/Hindi and CJK fixtures. |
| `FD-030` | P2 | DOCX parser warnings and unsupported structures are surfaced without exposing raw parser errors or claiming complete extraction. | `api/files/[id]/analyze/route.js` | FD-026; parser diagnostics | proposed; add controlled warning/error cases. |
| `FD-031` | P1 | XLSX extraction preserves worksheet names, row numbers and column coordinates in every non-empty row. | `api/files/[id]/analyze/route.js; spreadsheet-row-format.mjs` | FD-032; spreadsheet provenance | proposed; inspect route output and add workbook fixtures. |
| `FD-032` | P1 | Spreadsheet column labels are correct across A–Z, AA–AZ, BA and high column numbers; invalid indices fail. | `spreadsheet-row-format.mjs` | FD-031; coordinate format | proposed; add column boundary tests. |
| `FD-033` | P1 | Formula cells preserve formula text and cached values when available; missing cached values are explicitly labelled unavailable. | `spreadsheet-cell-value.mjs; spreadsheet-cell-value.test.mjs` | FD-034; formula provenance | proposed; existing unit tests baseline; add route fixtures. |
| `FD-034` | P1 | Shared formulas, Excel errors, rich text, dates, zero and false values remain distinguishable in extracted output. | `spreadsheet-cell-value.mjs; spreadsheet-cell-value.test.mjs` | FD-033; cell value variants | proposed; expand fixtures for formula result object types. |
| `FD-035` | P2 | Empty spreadsheet cells are omitted while meaningful zero/false values are retained and associated with their correct coordinates. | `spreadsheet-row-format.mjs; spreadsheet-cell-value.mjs` | FD-031; row formatting | proposed; add zero/false coordinate fixtures. |
| `FD-036` | P2 | Multiple worksheets are analysed in workbook order and each extracted row is labelled with its worksheet name. | `api/files/[id]/analyze/route.js` | FD-031; workbook traversal | proposed; add multi-sheet workbook integration. |
| `FD-037` | P2 | XLSX row/column and character caps are enforced without silently shifting cell coordinates after truncation. | `api/files/[id]/analyze/route.js; bounded-extraction.mjs; spreadsheet-row-format.mjs` | FD-014; spreadsheet limits | proposed; add large workbook fixtures. |
| `FD-038` | P1 | CSV/plain-text analysis preserves row boundaries, headers and quoted commas within the supported extraction budget. | `api/files/[id]/analyze/route.js; document-text-normalization.mjs` | FD-014; tabular text | proposed; inspect parser behaviour and add CSV fixtures. |
| `FD-039` | P2 | JSON and source-code files are bounded and rendered as text without executing, importing or evaluating their contents. | `api/files/[id]/analyze/route.js; build/source-file-policy.mjs` | FD-005; untrusted source content | proposed; add hostile-code fixtures. |
| `FD-040` | P1 | Assistant answers derived from files distinguish extracted evidence from inference and never invent page/cell coordinates. | `api/files/[id]/analyze/route.js; pdf-page-provenance.mjs; spreadsheet-row-format.mjs` | FD-021; citation contract | proposed; add evaluation prompts for page and cell citations. |
| `FD-041` | P2 | When an answer cites a PDF page, the page marker in the source context matches the cited one-based page. | `pdf-page-provenance.mjs; api/files/[id]/analyze/route.js` | FD-040; PDF citation verification | proposed; add source-to-answer trace fixtures. |
| `FD-042` | P2 | When an answer cites spreadsheet cells, the coordinate is present in extracted context and matches worksheet/row/column metadata. | `spreadsheet-row-format.mjs; spreadsheet-cell-value.mjs; api/files/[id]/analyze/route.js` | FD-040; spreadsheet citation verification | proposed; add cell-level trace fixtures. |
| `FD-043` | P2 | Authenticated file journeys cover upload, list, filter, open, analyse and delete, including empty states and recoverable failures. | `api/files/route.js; api/files/[id]/route.js; api/files/[id]/analyze/route.js` | FD-001..042; end-to-end file journey | proposed; browser test harness and authenticated acceptance required. |
| `FD-044` | P1 | Files release acceptance covers PDF/DOCX/XLSX/CSV/TXT/images, private ownership, size limits, extraction truncation, source citations and mobile upload/open behaviour. | `src/app/api/files/*; src/lib/files/*; assistant-workspace.jsx` | FD-001..043; release acceptance | proposed; authenticated desktop + Android evidence and independent review required. |

## Workstream accounting

- Required Files and documents allocation: 44.
- Records in this inventory: 44.
- Proposed: 40.
- Production-released: 4 (`FD-015`, `FD-021`, `FD-023`, `FD-027`).
- Assigned / implemented-only / CI-tested / preview-verified / browser/device-verified: 0.
- Creative Intelligence and the other seven remaining workstreams still require separate audits and 44 records each.
