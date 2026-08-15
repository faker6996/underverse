import type {
  ProDataTableCsvOptions,
  ProDataTableExportColumn,
} from "./types";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function serializeValue<T>(value: unknown, row: T, column: ProDataTableExportColumn<T>): string {
  if (column.serialize) return column.serialize(value, row);
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    try {
      return JSON.stringify(value) ?? String(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function escapeCsvCell(value: string, delimiter: string, preventFormulaInjection: boolean): string {
  const safeValue = preventFormulaInjection && FORMULA_PREFIX.test(value) ? `'${value}` : value;
  if (
    safeValue.includes(delimiter) ||
    safeValue.includes('"') ||
    safeValue.includes("\n") ||
    safeValue.includes("\r")
  ) {
    return `"${safeValue.split('"').join('""')}"`;
  }
  return safeValue;
}

export function createDataTableCsv<T>(
  rows: readonly T[],
  columns: readonly ProDataTableExportColumn<T>[],
  options: ProDataTableCsvOptions = {},
): string {
  const delimiter = options.delimiter ?? ",";
  const includeBom = options.includeBom ?? true;
  const preventFormulaInjection = options.preventFormulaInjection ?? true;
  const lines = [
    columns.map((column) => escapeCsvCell(column.header, delimiter, preventFormulaInjection)).join(delimiter),
  ];

  for (const row of rows) {
    lines.push(
      columns
        .map((column) =>
          escapeCsvCell(
            serializeValue(column.getValue(row), row, column),
            delimiter,
            preventFormulaInjection,
          ),
        )
        .join(delimiter),
    );
  }

  return `${includeBom ? "\uFEFF" : ""}${lines.join("\r\n")}`;
}

export function downloadDataTableCsv<T>(
  filename: string,
  rows: readonly T[],
  columns: readonly ProDataTableExportColumn<T>[],
  options?: ProDataTableCsvOptions,
): void {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    throw new Error("downloadDataTableCsv is available only in a browser environment.");
  }

  const safeFilename = filename.trim().replace(/[\\/:*?"<>|]+/g, "-") || "export.csv";
  const csv = createDataTableCsv(rows, columns, options);
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = safeFilename.endsWith(".csv") ? safeFilename : `${safeFilename}.csv`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
