export type TableCellAddress = {
  column: number;
  row: number;
  label: string;
};

export type TableCellRange = {
  from: TableCellAddress;
  to: TableCellAddress;
};

export type FormulaEvaluationResult =
  | {
      value: number;
      error: null;
      empty?: false;
    }
  | {
      value: null;
      error: null;
      empty: true;
    }
  | {
      value: null;
      error: "empty" | "invalid-reference" | "invalid-formula" | "division-by-zero" | "circular-reference";
      empty?: false;
    };

export type TableFormulaCell = {
  label: string;
  formula: string;
};

export type TableFormulaDependencyGraph = {
  dependencies: Map<string, Set<string>>;
  dependents: Map<string, Set<string>>;
  formulas: Map<string, string>;
};

export type TableDateFormatSeparator = "/" | "-";
export type TableDateFormatPattern = "YYYY/MM/DD" | "YYYY-MM-DD" | "DD/MM/YYYY" | "DD-MM-YYYY";

export type TableNumberFormat =
  | "text"
  | "number"
  | "currency"
  | "percent"
  | "date"
  | "date-slash"
  | "date-hyphen";

export type TableFormatOptions = {
  dateSeparator?: TableDateFormatSeparator;
  dateFormat?: TableDateFormatPattern;
  currency?: string;
  locale?: string;
  decimals?: number;
};

type FormulaToken =
  | { type: "number"; value: number }
  | { type: "cell"; value: string }
  | { type: "range"; value: string }
  | { type: "function"; value: string }
  | { type: "operator"; value: "+" | "-" | "*" | "/" }
  | { type: "paren"; value: "(" | ")" }
  | { type: "comma"; value: "," };

const CELL_ADDRESS_RE = /^(\$?)([A-Z]+)(\$?)([1-9]\d*)$/i;
const CELL_RANGE_RE = /^(\$?[A-Z]+\$?[1-9]\d*):(\$?[A-Z]+\$?[1-9]\d*)$/i;
const SUPPORTED_FUNCTIONS = new Set([
  "SUM",
  "AVG",
  "MIN",
  "MAX",
  "COUNT",
  "ROUND",
  "ROUNDUP",
  "ROUNDDOWN",
  "ABS",
]);

export function roundNumber(value: number, decimals = 0): number {
  if (!Number.isFinite(value)) return value;
  const d = Math.trunc(decimals);
  const sign = value < 0 ? -1 : 1;
  const absValue = Math.abs(value);
  return sign * Number(`${Math.round(Number(`${absValue}e${d}`))}e${-d}`);
}

export function roundUp(value: number, decimals = 0): number {
  if (!Number.isFinite(value)) return value;
  const d = Math.trunc(decimals);
  const sign = value < 0 ? -1 : 1;
  const absValue = Math.abs(value);
  return sign * Number(`${Math.ceil(Number(`${absValue}e${d}`))}e${-d}`);
}

export function roundDown(value: number, decimals = 0): number {
  if (!Number.isFinite(value)) return value;
  const d = Math.trunc(decimals);
  const sign = value < 0 ? -1 : 1;
  const absValue = Math.abs(value);
  return sign * Number(`${Math.floor(Number(`${absValue}e${d}`))}e${-d}`);
}

export function columnNameToIndex(columnName: string) {
  const normalized = columnName.trim().toUpperCase();
  if (!/^[A-Z]+$/.test(normalized)) {
    return -1;
  }

  let index = 0;
  for (const char of normalized) {
    index = index * 26 + char.charCodeAt(0) - 64;
  }
  return index - 1;
}

export function indexToColumnName(index: number) {
  if (!Number.isInteger(index) || index < 0) {
    return "";
  }

  let value = index + 1;
  let name = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

export function parseTableCellAddress(input: string): TableCellAddress | null {
  const match = input.trim().match(CELL_ADDRESS_RE);
  if (!match) {
    return null;
  }

  const column = columnNameToIndex(match[2] ?? "");
  const row = Number.parseInt(match[4] ?? "", 10) - 1;
  if (column < 0 || row < 0) {
    return null;
  }

  return {
    column,
    row,
    label: `${indexToColumnName(column)}${row + 1}`,
  };
}

export function parseTableCellRange(input: string): TableCellRange | null {
  const match = input.trim().match(CELL_RANGE_RE);
  if (!match) {
    return null;
  }

  const from = parseTableCellAddress(match[1] ?? "");
  const to = parseTableCellAddress(match[2] ?? "");
  if (!from || !to) {
    return null;
  }

  return { from, to };
}

export function getTableCellRangeLabels(range: TableCellRange) {
  const startColumn = Math.min(range.from.column, range.to.column);
  const endColumn = Math.max(range.from.column, range.to.column);
  const startRow = Math.min(range.from.row, range.to.row);
  const endRow = Math.max(range.from.row, range.to.row);
  const labels: string[] = [];

  for (let row = startRow; row <= endRow; row += 1) {
    for (let column = startColumn; column <= endColumn; column += 1) {
      labels.push(`${indexToColumnName(column)}${row + 1}`);
    }
  }

  return labels;
}

export function normalizeTableFormula(formula: string) {
  return formula.trim().replace(/^=/, "").trim();
}

export function isDraftTableFormula(formula: string) {
  const normalized = normalizeTableFormula(formula);
  if (!normalized) return true;

  let depth = 0;
  for (const char of normalized) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (depth < 0) return false;
  }

  if (depth > 0) return true;
  if (/^[A-Z]+\(\s*\)$/i.test(normalized)) return true;
  if (/[+\-*/,(]\s*$/.test(normalized)) return true;

  return false;
}

export function formatFormulaError(error: NonNullable<FormulaEvaluationResult["error"]>) {
  return `#${error.toUpperCase()}`;
}

export function normalizeTableNumberFormat(format: unknown): TableNumberFormat {
  return format === "text" ||
    format === "number" ||
    format === "currency" ||
    format === "percent" ||
    format === "date" ||
    format === "date-slash" ||
    format === "date-hyphen"
    ? format
    : "text";
}

export function parseDateValue(value: string | number | null | undefined): Date | null {
  if (value == null || value === "") return null;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    if (value > 10000000000) {
      const d = new Date(value);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (value > 1000000000) {
      const d = new Date(value * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    // Excel epoch: days since 1899-12-30
    const excelEpochMs = Date.UTC(1899, 11, 30);
    const d = new Date(excelEpochMs + Math.round(value * 24 * 60 * 60 * 1000));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const str = String(value).trim();
  if (!str) return null;

  // Check numeric string representing Excel serial days or epoch timestamp
  if (/^\d{4,13}$/.test(str)) {
    const num = Number(str);
    if (Number.isFinite(num)) {
      return parseDateValue(num);
    }
  }

  // Check ISO / YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/.exec(str);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    const d = new Date(Date.UTC(year, month, day));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Check DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(str);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    const year = parseInt(dmyMatch[3], 10);
    const d = new Date(Date.UTC(year, month, day));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatTableDateValue(
  date: Date,
  options?: {
    separator?: TableDateFormatSeparator;
    pattern?: TableDateFormatPattern;
  },
): string {
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const year = String(date.getUTCFullYear());

  const sep = options?.separator ?? "/";
  const pattern = options?.pattern;

  if (pattern === "YYYY/MM/DD") {
    return `${year}/${month}/${day}`;
  }
  if (pattern === "YYYY-MM-DD") {
    return `${year}-${month}-${day}`;
  }
  if (pattern === "DD/MM/YYYY") {
    return `${day}/${month}/${year}`;
  }
  if (pattern === "DD-MM-YYYY") {
    return `${day}-${month}-${year}`;
  }

  // Year-month-day (năm-tháng-ngày) default as requested
  if (sep === "-") {
    return `${year}-${month}-${day}`;
  }
  return `${year}/${month}/${day}`;
}

export function formatTableFormulaDisplayValue(
  value: string | number,
  numberFormat: unknown,
  options?: TableFormatOptions,
) {
  const stringValue = String(value);
  if (stringValue.startsWith("#")) {
    return stringValue;
  }

  const normalizedFormat = normalizeTableNumberFormat(numberFormat);
  if (normalizedFormat === "text") {
    return stringValue;
  }

  if (
    normalizedFormat === "date" ||
    normalizedFormat === "date-slash" ||
    normalizedFormat === "date-hyphen"
  ) {
    const date = parseDateValue(value);
    if (!date) return stringValue;

    const separator: TableDateFormatSeparator =
      normalizedFormat === "date-slash"
        ? "/"
        : normalizedFormat === "date-hyphen"
        ? "-"
        : options?.dateSeparator ?? "/";

    const pattern: TableDateFormatPattern | undefined =
      normalizedFormat === "date-slash"
        ? (options?.dateFormat ?? (separator === "/" ? "YYYY/MM/DD" : "YYYY-MM-DD"))
        : normalizedFormat === "date-hyphen"
        ? (options?.dateFormat ?? "YYYY-MM-DD")
        : options?.dateFormat ?? (separator === "-" ? "YYYY-MM-DD" : "YYYY/MM/DD");

    return formatTableDateValue(date, { separator, pattern });
  }

  const numericValue = typeof value === "number" ? value : parseTableCellNumericValue(stringValue);
  if (numericValue == null || !Number.isFinite(numericValue)) {
    return stringValue;
  }

  if (normalizedFormat === "number") {
    const decimals = options?.decimals ?? 6;
    return new Intl.NumberFormat(options?.locale || "en-US", { maximumFractionDigits: decimals }).format(numericValue);
  }

  if (normalizedFormat === "currency") {
    const currency = options?.currency || "USD";
    const decimals = options?.decimals ?? 2;
    if (currency === "VND" || currency === "₫") {
      return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: decimals }).format(numericValue)} ₫`;
    }
    return new Intl.NumberFormat(options?.locale || "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: decimals,
    }).format(numericValue);
  }

  if (normalizedFormat === "percent") {
    const decimals = options?.decimals ?? 2;
    return new Intl.NumberFormat(options?.locale || "en-US", {
      style: "percent",
      maximumFractionDigits: decimals,
    }).format(numericValue);
  }

  return stringValue;
}

export function getTableFormulaReferences(formula: string) {
  const normalized = normalizeTableFormula(formula);
  if (!normalized) return [];

  const tokens = tokenizeFormula(normalized);
  if (!tokens) return [];

  const references = new Set<string>();
  for (const token of tokens) {
    if (token.type === "cell") {
      const address = parseTableCellAddress(token.value);
      if (address) references.add(address.label);
    } else if (token.type === "range") {
      const range = parseTableCellRange(token.value);
      if (!range) continue;
      for (const label of getTableCellRangeLabels(range)) {
        references.add(label);
      }
    }
  }

  return Array.from(references);
}

export function buildTableFormulaDependencyGraph(cells: TableFormulaCell[]): TableFormulaDependencyGraph {
  const dependencies = new Map<string, Set<string>>();
  const dependents = new Map<string, Set<string>>();
  const formulas = new Map<string, string>();

  for (const cell of cells) {
    const label = cell.label.toUpperCase();
    formulas.set(label, cell.formula);
    dependencies.set(label, new Set(getTableFormulaReferences(cell.formula)));
    if (!dependents.has(label)) {
      dependents.set(label, new Set());
    }
  }

  for (const [label, refs] of dependencies) {
    for (const ref of refs) {
      if (!dependents.has(ref)) {
        dependents.set(ref, new Set());
      }
      dependents.get(ref)?.add(label);
    }
  }

  return { dependencies, dependents, formulas };
}

export function getTableFormulaCircularReferences(graph: TableFormulaDependencyGraph) {
  const circular = new Set<string>();
  const visited = new Set<string>();
  const finishOrder: string[] = [];

  for (const startLabel of graph.formulas.keys()) {
    if (visited.has(startLabel)) continue;

    visited.add(startLabel);
    const stack: Array<{ label: string; references: string[]; nextIndex: number }> = [
      {
        label: startLabel,
        references: Array.from(graph.dependencies.get(startLabel) ?? []).filter((ref) => graph.formulas.has(ref)),
        nextIndex: 0,
      },
    ];
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      if (!frame) break;

      const reference = frame.references[frame.nextIndex];
      if (reference) {
        frame.nextIndex += 1;
        if (!visited.has(reference)) {
          visited.add(reference);
          stack.push({
            label: reference,
            references: Array.from(graph.dependencies.get(reference) ?? []).filter((ref) => graph.formulas.has(ref)),
            nextIndex: 0,
          });
        }
        continue;
      }

      stack.pop();
      finishOrder.push(frame.label);
    }
  }

  const assigned = new Set<string>();
  for (let index = finishOrder.length - 1; index >= 0; index -= 1) {
    const startLabel = finishOrder[index];
    if (!startLabel || assigned.has(startLabel)) continue;

    const component: string[] = [];
    const stack = [startLabel];
    assigned.add(startLabel);
    while (stack.length > 0) {
      const label = stack.pop();
      if (!label) continue;
      component.push(label);

      for (const dependent of graph.dependents.get(label) ?? []) {
        if (!graph.formulas.has(dependent) || assigned.has(dependent)) continue;
        assigned.add(dependent);
        stack.push(dependent);
      }
    }

    if (component.length > 1) {
      for (const label of component) circular.add(label);
    } else {
      const label = component[0];
      if (label && graph.dependencies.get(label)?.has(label)) circular.add(label);
    }
  }

  return circular;
}

export function getTableFormulaRecalculationOrder(graph: TableFormulaDependencyGraph) {
  const circular = getTableFormulaCircularReferences(graph);
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const order: string[] = [];

  for (const startLabel of graph.formulas.keys()) {
    if (visited.has(startLabel) || circular.has(startLabel)) continue;

    const stack: Array<{ label: string; references: string[]; nextIndex: number }> = [];
    const push = (label: string) => {
      visiting.add(label);
      stack.push({
        label,
        references: Array.from(graph.dependencies.get(label) ?? []).filter((ref) => graph.formulas.has(ref) && !circular.has(ref)),
        nextIndex: 0,
      });
    };

    push(startLabel);
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      if (!frame) break;

      const reference = frame.references[frame.nextIndex];
      if (reference) {
        frame.nextIndex += 1;
        if (!visited.has(reference) && !visiting.has(reference)) {
          push(reference);
        }
        continue;
      }

      stack.pop();
      visiting.delete(frame.label);
      visited.add(frame.label);
      order.push(frame.label);
    }
  }

  return { order, circular };
}

export function getAffectedTableFormulaLabels(graph: TableFormulaDependencyGraph, changedLabels: Iterable<string>) {
  const affected = new Set<string>();
  const queue = Array.from(changedLabels, (label) => label.toUpperCase());

  for (const label of queue) {
    if (graph.formulas.has(label)) {
      affected.add(label);
    }
  }

  for (let index = 0; index < queue.length; index += 1) {
    const label = queue[index];
    if (!label) continue;

    for (const dependent of graph.dependents.get(label) ?? []) {
      if (affected.has(dependent)) continue;
      affected.add(dependent);
      queue.push(dependent);
    }
  }

  return affected;
}

export function evaluateBasicTableFormula(
  formula: string,
  getCellValue: (label: string) => string | number | null | undefined,
): FormulaEvaluationResult {
  const normalized = normalizeTableFormula(formula);
  if (!normalized) {
    return { value: null, error: "empty" };
  }
  if (normalized.includes("#REF!")) {
    return { value: null, error: "invalid-reference" };
  }

  const tokens = tokenizeFormula(normalized);
  if (!tokens) {
    return { value: null, error: "invalid-formula" };
  }

  const parser = new FormulaParser(tokens, getCellValue);
  const result = parser.parseExpression();
  if (result.error) {
    return result;
  }
  if (!parser.isComplete()) {
    return { value: null, error: "invalid-formula" };
  }
  return result;
}

function tokenizeFormula(formula: string): FormulaToken[] | null {
  const tokens: FormulaToken[] = [];
  let index = 0;

  while (index < formula.length) {
    const char = formula[index];
    if (!char) break;

    if (/\s/.test(char)) {
      index += 1;
      continue;
    }

    if (char === "," || char === "+" || char === "-" || char === "*" || char === "/" || char === "(" || char === ")") {
      if (char === ",") tokens.push({ type: "comma", value: char });
      else if (char === "(" || char === ")") tokens.push({ type: "paren", value: char });
      else tokens.push({ type: "operator", value: char });
      index += 1;
      continue;
    }

    const numberMatch = formula.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
    if (numberMatch?.[0]) {
      const value = Number.parseFloat(numberMatch[0]);
      if (!Number.isFinite(value)) return null;
      tokens.push({ type: "number", value });
      index += numberMatch[0].length;
      continue;
    }

    const identifierMatch = formula.slice(index).match(/^\$?[A-Z]+\$?[1-9]\d*(?::\$?[A-Z]+\$?[1-9]\d*)?|^[A-Z]+/i);
    if (identifierMatch?.[0]) {
      const value = identifierMatch[0].toUpperCase();
      if (CELL_RANGE_RE.test(value)) tokens.push({ type: "range", value });
      else if (parseTableCellAddress(value)) tokens.push({ type: "cell", value });
      else if (SUPPORTED_FUNCTIONS.has(value)) tokens.push({ type: "function", value });
      else return null;
      index += identifierMatch[0].length;
      continue;
    }

    return null;
  }

  return tokens;
}

function toFiniteFormulaResult(value: number): FormulaEvaluationResult {
  const normalizedValue = value === 0 ? 0 : value;
  return Number.isFinite(normalizedValue) ? { value: normalizedValue, error: null } : { value: null, error: "invalid-formula" };
}

export function parseTableCellNumericValue(value: string | number | null | undefined): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  let normalized = String(value ?? "").trim();
  if (!normalized || normalized.startsWith("#")) return null;

  const isPercent = normalized.endsWith("%");
  if (isPercent) normalized = normalized.slice(0, -1).trim();

  // Strip common currency symbols ($ ₫ € ¥ £ VND USD) and whitespace from start or end
  normalized = normalized
    .replace(/^[+-]?\s*[\$₫€¥£]|[\$₫€¥£]\s*$/g, "")
    .replace(/^(VND|USD|EUR|GBP)\s*|\s*(VND|USD|EUR|GBP)$/gi, "")
    .trim();

  const groupedNumber = /^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d*)?(?:[eE][+-]?\d+)?$/;
  const plainNumber = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  if (groupedNumber.test(normalized) || plainNumber.test(normalized)) {
    const parsed = Number(normalized.replace(/,/g, ""));
    if (Number.isFinite(parsed)) return isPercent ? parsed / 100 : parsed;
  }

  // Check if it's a date string, convert to Excel serial number (days since 1899-12-30)
  const date = parseDateValue(normalized);
  if (date) {
    const excelEpochMs = Date.UTC(1899, 11, 30);
    const diffDays = (date.getTime() - excelEpochMs) / (24 * 60 * 60 * 1000);
    if (Number.isFinite(diffDays)) return diffDays;
  }

  return null;
}

class FormulaParser {
  private index = 0;

  constructor(
    private tokens: FormulaToken[],
    private getCellValue: (label: string) => string | number | null | undefined,
  ) {}

  isComplete() {
    return this.index >= this.tokens.length;
  }

  parseExpression(): FormulaEvaluationResult {
    let left = this.parseTerm();

    while (!left.error) {
      const operator = this.peekOperator(["+", "-"]);
      if (!operator) break;
      this.index += 1;

      const right = this.parseTerm();
      if (right.error) return right;
      if (left.empty || right.empty) {
        left = { value: null, error: null, empty: true };
        continue;
      }
      left = toFiniteFormulaResult(operator.value === "+" ? left.value + right.value : left.value - right.value);
    }

    return left;
  }

  private parseTerm(): FormulaEvaluationResult {
    let left = this.parseFactor();

    while (!left.error) {
      const operator = this.peekOperator(["*", "/"]);
      if (!operator) break;
      this.index += 1;

      const right = this.parseFactor();
      if (right.error) return right;
      if (left.empty || right.empty) {
        left = { value: null, error: null, empty: true };
        continue;
      }
      if (operator.value === "/" && right.value === 0) {
        return { value: null, error: "division-by-zero" };
      }
      left = toFiniteFormulaResult(operator.value === "*" ? left.value * right.value : left.value / right.value);
    }

    return left;
  }

  private parseFactor(): FormulaEvaluationResult {
    const token = this.tokens[this.index];
    if (!token) {
      return { value: null, error: "invalid-formula" };
    }

    if (token.type === "operator" && (token.value === "-" || token.value === "+")) {
      this.index += 1;
      const value = this.parseFactor();
      if (value.error) return value;
      if (value.empty) return value;
      return toFiniteFormulaResult(token.value === "-" ? -value.value : value.value);
    }

    if (token.type === "number") {
      this.index += 1;
      return { value: token.value, error: null };
    }

    if (token.type === "cell") {
      this.index += 1;
      return this.readCellNumber(token.value);
    }

    if (token.type === "function") {
      return this.parseFunction(token.value);
    }

    if (token.type === "paren" && token.value === "(") {
      this.index += 1;
      const value = this.parseExpression();
      if (value.error) return value;
      if (!this.consumeParen(")")) {
        return { value: null, error: "invalid-formula" };
      }
      return value;
    }

    return { value: null, error: "invalid-formula" };
  }

  private parseFunction(name: string): FormulaEvaluationResult {
    this.index += 1;
    if (!this.consumeParen("(")) {
      return { value: null, error: "invalid-formula" };
    }

    const isAdvancedMath = name === "ROUND" || name === "ROUNDUP" || name === "ROUNDDOWN" || name === "ABS";
    const values: number[] = [];
    let hasEmptyArg = false;
    let argCount = 0;

    while (true) {
      const token = this.tokens[this.index];
      if (!token) {
        return { value: null, error: "invalid-formula" };
      }

      argCount += 1;

      if (token.type === "range") {
        if (isAdvancedMath) {
          return { value: null, error: "invalid-formula" };
        }
        this.index += 1;
        const range = parseTableCellRange(token.value);
        if (!range) return { value: null, error: "invalid-reference" };
        for (const label of getTableCellRangeLabels(range)) {
          const cellValue = this.readOptionalCellNumber(label);
          if (cellValue != null) values.push(cellValue);
        }
      } else if (token.type === "cell" && this.tokens[this.index + 1]?.type !== "operator") {
        this.index += 1;
        if (isAdvancedMath) {
          const cellResult = this.readCellNumber(token.value);
          if (cellResult.error) return cellResult;
          if (cellResult.empty) {
            hasEmptyArg = true;
          } else if (cellResult.value != null) {
            values.push(cellResult.value);
          }
        } else {
          const cellValue = this.readOptionalCellNumber(token.value);
          if (cellValue != null) values.push(cellValue);
        }
      } else {
        const value = this.parseExpression();
        if (value.error) return value;
        if (value.empty) {
          if (isAdvancedMath) {
            hasEmptyArg = true;
          }
        } else if (value.value != null) {
          values.push(value.value);
        }
      }

      if (this.consumeComma()) {
        continue;
      }
      if (this.consumeParen(")")) {
        break;
      }
      return { value: null, error: "invalid-formula" };
    }

    if (name === "SUM") return toFiniteFormulaResult(values.reduce((sum, value) => sum + value, 0));
    if (name === "AVG") {
      return values.length > 0
        ? toFiniteFormulaResult(values.reduce((sum, value) => sum + value, 0) / values.length)
        : { value: null, error: null, empty: true };
    }
    if (name === "MIN") return toFiniteFormulaResult(values.length > 0 ? Math.min(...values) : 0);
    if (name === "MAX") return toFiniteFormulaResult(values.length > 0 ? Math.max(...values) : 0);
    if (name === "COUNT") return { value: values.length, error: null };

    if (name === "ABS") {
      if (argCount !== 1) return { value: null, error: "invalid-formula" };
      if (hasEmptyArg) return { value: null, error: null, empty: true };
      return toFiniteFormulaResult(Math.abs(values[0]));
    }
    if (name === "ROUND") {
      if (argCount !== 1 && argCount !== 2) return { value: null, error: "invalid-formula" };
      if (hasEmptyArg) return { value: null, error: null, empty: true };
      return toFiniteFormulaResult(roundNumber(values[0], values[1] != null ? Math.trunc(values[1]) : 0));
    }
    if (name === "ROUNDUP") {
      if (argCount !== 1 && argCount !== 2) return { value: null, error: "invalid-formula" };
      if (hasEmptyArg) return { value: null, error: null, empty: true };
      return toFiniteFormulaResult(roundUp(values[0], values[1] != null ? Math.trunc(values[1]) : 0));
    }
    if (name === "ROUNDDOWN") {
      if (argCount !== 1 && argCount !== 2) return { value: null, error: "invalid-formula" };
      if (hasEmptyArg) return { value: null, error: null, empty: true };
      return toFiniteFormulaResult(roundDown(values[0], values[1] != null ? Math.trunc(values[1]) : 0));
    }

    return { value: null, error: "invalid-formula" };
  }

  private readCellNumber(label: string): FormulaEvaluationResult {
    const address = parseTableCellAddress(label);
    if (!address) {
      return { value: null, error: "invalid-reference" };
    }
    const raw = this.getCellValue(address.label);
    if (raw === undefined || raw === null) {
      return { value: null, error: "invalid-reference" };
    }
    if (typeof raw === "string" && !raw.trim()) {
      return { value: null, error: null, empty: true };
    }
    const parsed = parseTableCellNumericValue(raw);
    if (parsed == null) {
      return { value: null, error: "invalid-reference" };
    }
    return { value: parsed, error: null };
  }

  private readOptionalCellNumber(label: string) {
    const address = parseTableCellAddress(label);
    return address ? parseTableCellNumericValue(this.getCellValue(address.label)) : null;
  }

  private peekOperator(operators: Array<"+" | "-" | "*" | "/">) {
    const token = this.tokens[this.index];
    return token?.type === "operator" && operators.includes(token.value) ? token : null;
  }

  private consumeComma() {
    if (this.tokens[this.index]?.type !== "comma") {
      return false;
    }
    this.index += 1;
    return true;
  }

  private consumeParen(value: "(" | ")") {
    const token = this.tokens[this.index];
    if (token?.type !== "paren" || token.value !== value) {
      return false;
    }
    this.index += 1;
    return true;
  }
}
