export const UTF8_BOM = '\uFEFF';

export type CsvCellValue = string | number | boolean | null | undefined;

const FORMULA_INJECTION_PREFIX_RE = /^[=+\-@\t\r]/;
const NEEDS_QUOTING_RE = /[,"\r\n]/;

/**
 * Neutralizes spreadsheet formula injection (CSV/DDE injection) by prefixing a
 * leading single quote (`'`) whenever the raw value OR its leading-space-trimmed
 * form starts with `=`, `+`, `-`, `@`, `\t`, or `\r`.
 * Empty strings remain empty.
 */
export function sanitizeCsvFormulaCell(value: string): string {
  if (value === '') return '';
  if (
    FORMULA_INJECTION_PREFIX_RE.test(value) ||
    FORMULA_INJECTION_PREFIX_RE.test(value.trimStart())
  ) {
    return `'${value}`;
  }
  return value;
}

/**
 * Escapes a single CSV cell value according to RFC 4180 while preventing
 * spreadsheet formula injection.
 */
export function escapeCsvCell(raw: CsvCellValue): string {
  if (raw === null || raw === undefined) return '';
  const asString = String(raw);
  if (asString === '') return '';

  const safeValue = sanitizeCsvFormulaCell(asString);
  const needsQuotes = NEEDS_QUOTING_RE.test(safeValue) || safeValue.startsWith("'");
  if (!needsQuotes) return safeValue;

  return `"${safeValue.replace(/"/g, '""')}"`;
}

/**
 * Builds an Excel-compatible UTF-8 CSV string with UTF-8 BOM (`\uFEFF`) and
 * CRLF (`\r\n`) line endings so Vietnamese diacritics open accurately in Excel.
 */
export function buildCsvContent(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<CsvCellValue>>,
): string {
  const headerLine = headers.map((header) => escapeCsvCell(header)).join(',');
  const rowLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(','));
  return `${UTF8_BOM}${[headerLine, ...rowLines].join('\r\n')}\r\n`;
}

/**
 * Sanitizes a download filename and guarantees an honest `.csv` extension.
 */
export function sanitizeCsvFilename(filename: string): string {
  const cleaned = filename
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/\s+/g, '-')
    .replace(/\.xlsx?$/i, '')
    .replace(/\.csv$/i, '');

  const baseName = cleaned.length > 0 ? cleaned : 'bao-cao-lop-hoc';
  return `${baseName}.csv`;
}

/**
 * Triggers a client-side UTF-8 CSV download (`text/csv;charset=utf-8;`) and
 * revokes the temporary object URL after the click is dispatched.
 */
export function downloadCsvFile(filename: string, csvContent: string): void {
  const safeFilename = sanitizeCsvFilename(filename);
  const contentWithBom = csvContent.startsWith(UTF8_BOM)
    ? csvContent
    : `${UTF8_BOM}${csvContent}`;
  const blob = new Blob([contentWithBom], { type: 'text/csv;charset=utf-8;' });
  const objectUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = safeFilename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    document.body.removeChild(link);
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1000);
  }
}
