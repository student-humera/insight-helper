import type { CsvParseResult } from '../types/programme';

const MISSING_TOKENS = new Set([
  '',
  'na',
  'n/a',
  'null',
  'none',
  '-',
  '--',
  '?',
  'tbd',
  'pending',
  'missing',
  'not recorded',
  'not assessed',
  'not available',
  'unknown',
  'blank',
]);

export function isMissingCellValue(raw: string | undefined | null): boolean {
  if (raw == null) return true;
  const cleaned = raw.trim().toLowerCase();
  return MISSING_TOKENS.has(cleaned);
}

export function parseNumericCell(raw: string | undefined | null): number | null {
  if (isMissingCellValue(raw)) return null;
  const cleaned = String(raw).trim().replace(/,/g, '').replace(/%$/, '');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/**
 * Validates file extension and basic text safety before reading/parsing CSV.
 */
export function validateUploadedFileMeta(fileName: string, fileSizeBytes: number): string | null {
  const lower = fileName.toLowerCase().trim();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.xlsm')) {
    return `"${fileName}" is an Excel spreadsheet. Excel (.xlsx/.xls) is not supported in this initial version. Please export or save your sheet as a .csv file and upload it again.`;
  }
  if (!lower.endsWith('.csv') && !lower.endsWith('.txt')) {
    return `"${fileName}" does not appear to be a CSV file. Please upload a valid .csv file.`;
  }
  if (fileSizeBytes === 0) {
    return `"${fileName}" is empty (0 bytes). Please select a CSV file containing programme records.`;
  }
  if (fileSizeBytes > 5 * 1024 * 1024) {
    return `"${fileName}" exceeds the 5 MB limit for browser-based analysis. Please upload a smaller CSV extract.`;
  }
  return null;
}

/**
 * RFC-4180 compliant CSV parser with header and row-shape validation.
 * Never invents missing cells or silently swallows corrupted input.
 */
export function parseCsvContent(rawContent: string, fileName = 'uploaded.csv'): CsvParseResult {
  const emptyResult: CsvParseResult = {
    headers: [],
    rows: [],
    rowCount: 0,
    warnings: [],
  };

  if (!rawContent || rawContent.trim().length === 0) {
    return {
      ...emptyResult,
      error: `The file "${fileName}" contains no readable data.`,
    };
  }

  // Detect binary content (e.g. an xlsx renamed to .csv or binary garbage)
  if (/[\x00-\x08\x0E-\x1F]/.test(rawContent.slice(0, 2000))) {
    return {
      ...emptyResult,
      error: `The file "${fileName}" appears to be binary or encoded in an unsupported format (such as an Excel file renamed to .csv). Please export a plain UTF-8 .csv file.`,
    };
  }

  const content = rawContent.replace(/^\uFEFF/, '');
  const matrix: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField);
      matrix.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField);
      matrix.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (inQuotes) {
    return {
      ...emptyResult,
      error: `CSV formatting error in "${fileName}": an unclosed quotation mark was found. Please check the file and re-export as standard CSV.`,
    };
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    matrix.push(currentRow);
  }

  // Filter out completely blank trailing/spacer rows
  const nonEmptyRows = matrix.filter((row) => row.some((cell) => cell.trim() !== ''));

  if (nonEmptyRows.length < 2) {
    return {
      ...emptyResult,
      error: `The CSV "${fileName}" needs at least a header row and one data row.`,
    };
  }

  const rawHeaders = nonEmptyRows[0].map((h) => h.trim());
  if (rawHeaders.length < 2) {
    return {
      ...emptyResult,
      error: `Could not detect multiple comma-separated columns in "${fileName}". Ensure the file uses commas (,) as delimiters.`,
    };
  }

  const warnings: string[] = [];
  const seenHeaders = new Map<string, number>();
  const headers = rawHeaders.map((header, idx) => {
    const base = header || `Column_${idx + 1}`;
    if (!header) {
      warnings.push(`Column ${idx + 1} has a blank header and was labelled "${base}".`);
    }
    const lower = base.toLowerCase();
    const count = (seenHeaders.get(lower) ?? 0) + 1;
    seenHeaders.set(lower, count);
    if (count > 1) {
      const uniqueName = `${base}_${count}`;
      warnings.push(`Duplicate column header "${base}" found; renamed extra column to "${uniqueName}".`);
      return uniqueName;
    }
    return base;
  });

  const dataRows = nonEmptyRows.slice(1);
  let mismatchedCount = 0;
  const rows: Record<string, string>[] = [];

  for (let r = 0; r < dataRows.length; r++) {
    const cells = dataRows[r];
    if (cells.length !== headers.length) {
      mismatchedCount++;
      warnings.push(
        `CSV Row ${r + 2} has ${cells.length} column(s) instead of the expected ${headers.length}.`
      );
    }
    const record: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      record[headers[c]] = (cells[c] ?? '').trim();
    }
    rows.push(record);
  }

  if (mismatchedCount > Math.max(2, Math.floor(dataRows.length * 0.5))) {
    return {
      ...emptyResult,
      error: `The CSV "${fileName}" appears malformed: ${mismatchedCount} of ${dataRows.length} rows do not match the header column count (${headers.length}).`,
    };
  }

  return {
    headers,
    rows,
    rowCount: rows.length,
    warnings,
  };
}
