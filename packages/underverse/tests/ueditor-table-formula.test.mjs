import assert from "node:assert/strict";
import path from "node:path";
import test, { after } from "node:test";

import { installJSDOM } from "./helpers/setup-jsdom.mjs";
import { importTsModule } from "./helpers/import-ts-module.mjs";

const restoreDom = installJSDOM();
after(() => restoreDom());

const componentsRoot = path.resolve(import.meta.dirname, "../src/components");

test("UEditor table formula utilities parse cell addresses and ranges", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));

  assert.equal(formula.columnNameToIndex("A"), 0);
  assert.equal(formula.columnNameToIndex("Z"), 25);
  assert.equal(formula.columnNameToIndex("AA"), 26);
  assert.equal(formula.indexToColumnName(27), "AB");

  assert.deepEqual(formula.parseTableCellAddress("AA12"), {
    column: 26,
    row: 11,
    label: "AA12",
  });
  assert.deepEqual(formula.parseTableCellAddress("$AA$12"), {
    column: 26,
    row: 11,
    label: "AA12",
  });

  const range = formula.parseTableCellRange("$B$3:A$2");
  assert.ok(range);
  assert.deepEqual(formula.getTableCellRangeLabels(range), ["A2", "B2", "A3", "B3"]);
});

test("UEditor table formula utilities evaluate basic formulas", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));
  const values = new Map([
    ["A1", "10"],
    ["A2", "20"],
    ["A3", "30"],
    ["B1", 5],
    ["B2", "15"],
  ]);
  const getCellValue = (label) => values.get(label);

  assert.deepEqual(formula.evaluateBasicTableFormula("=SUM(A1:A3)", getCellValue), { value: 60, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=AVG(A1:A3)", getCellValue), { value: 20, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=(A1 + B1) * 2", getCellValue), { value: 30, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=MAX(A1:A3, B2)", getCellValue), { value: 30, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=COUNT(A1:A3)", getCellValue), { value: 3, error: null });
});

test("UEditor table formula utilities evaluate ROUND, ROUNDUP, ROUNDDOWN, and ABS", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));

  // Unit helper tests
  assert.equal(formula.roundNumber(3.14159, 2), 3.14);
  assert.equal(formula.roundNumber(3.5), 4);
  assert.equal(formula.roundNumber(-3.5), -4);
  assert.equal(formula.roundNumber(1250, -2), 1300);

  assert.equal(formula.roundUp(3.2, 0), 4);
  assert.equal(formula.roundUp(3.141, 2), 3.15);
  assert.equal(formula.roundUp(-3.2, 0), -4);

  assert.equal(formula.roundDown(3.8, 0), 3);
  assert.equal(formula.roundDown(3.149, 2), 3.14);
  assert.equal(formula.roundDown(-3.8, 0), -3);

  // Formula evaluation tests
  const values = new Map([
    ["A1", "-15.556"],
    ["A2", "3.2"],
    ["A3", ""],
    ["B1", "1250"],
  ]);
  const getCellValue = (label) => values.get(label);

  assert.deepEqual(formula.evaluateBasicTableFormula("=ROUND(3.14159, 2)", getCellValue), { value: 3.14, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=ROUND(3.5)", getCellValue), { value: 4, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=ROUND(B1, -2)", getCellValue), { value: 1300, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=ROUND(A1, 2)", getCellValue), { value: -15.56, error: null });

  assert.deepEqual(formula.evaluateBasicTableFormula("=ROUNDUP(A2, 0)", getCellValue), { value: 4, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=ROUNDUP(3.141, 2)", getCellValue), { value: 3.15, error: null });

  assert.deepEqual(formula.evaluateBasicTableFormula("=ROUNDDOWN(3.8, 0)", getCellValue), { value: 3, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=ROUNDDOWN(3.149, 2)", getCellValue), { value: 3.14, error: null });

  assert.deepEqual(formula.evaluateBasicTableFormula("=ABS(-15)", getCellValue), { value: 15, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=ABS(A1)", getCellValue), { value: 15.556, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=ABS(10 - 25)", getCellValue), { value: 15, error: null });

  // Empty cell returns empty
  assert.deepEqual(formula.evaluateBasicTableFormula("=ROUND(A3)", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=ABS(A3)", getCellValue), { value: null, error: null, empty: true });

  // Invalid formulas: ranges or wrong argument count
  assert.deepEqual(formula.evaluateBasicTableFormula("=ROUND(A1:A2)", getCellValue), { value: null, error: "invalid-formula" });
  assert.deepEqual(formula.evaluateBasicTableFormula("=ABS(A1, 2)", getCellValue), { value: null, error: "invalid-formula" });
  assert.deepEqual(formula.evaluateBasicTableFormula("=ROUND(1, 2, 3)", getCellValue), { value: null, error: "invalid-formula" });
});

test("UEditor table formula references follow structural insertions, deletions, and moves", async () => {
  const references = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-references.ts"));
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));

  assert.equal(
    references.rewriteTableFormulaReferences("=SUM(A1:B2)+C3", ({ column, row }) => (
      row >= 1 ? { column, row: row + 1 } : { column, row }
    )),
    "=SUM(A1:B3)+C4",
  );
  assert.equal(
    references.rewriteTableFormulaReferences("=A1+B2+C3", ({ column, row }) => {
      if (column === 1) return null;
      return column > 1 ? { column: column - 1, row } : { column, row };
    }),
    "=A1+#REF!+B3",
  );
  assert.equal(
    references.rewriteTableFormulaReferences("=A1+$B2+C$3+$D$4", (coordinate) => ({
      column: coordinate.columnAbsolute ? coordinate.column : coordinate.column + 1,
      row: coordinate.rowAbsolute ? coordinate.row : coordinate.row + 1,
    })),
    "=B2+$B3+D$3+$D$4",
  );
  assert.equal(
    references.rewriteTableFormulaReferences("=$A$1+A$2", ({ column, row }) => ({ column, row: row + 1 })),
    "=$A$2+A$3",
  );
  assert.deepEqual(
    formula.evaluateBasicTableFormula("=A1+#REF!", () => 1),
    { value: null, error: "invalid-reference" },
  );
});

test("UEditor table formula utilities evaluate common decimal and unary-plus syntax", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));

  assert.deepEqual(formula.evaluateBasicTableFormula("=.5 + .25", () => null), { value: 0.75, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=+1 + +.5", () => null), { value: 1.5, error: null });
});

test("UEditor table formula utilities evaluate absolute and mixed references", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));
  const values = new Map([
    ["A1", 10],
    ["B2", 20],
    ["C3", 30],
    ["D4", 40],
  ]);

  assert.deepEqual(
    formula.evaluateBasicTableFormula("=$A$1 + $B2 + C$3 + $D$4", (label) => values.get(label)),
    { value: 100, error: null },
  );
  assert.deepEqual(
    formula.getTableFormulaReferences("=SUM($A$1:$B2)+C$3+$D$4"),
    ["A1", "B1", "A2", "B2", "C3", "D4"],
  );
});

test("UEditor table formula utilities parse formatted cell values without accepting partial numbers", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));
  const values = new Map([
    ["A1", "1,234.5"],
    ["A2", "$2,000.25"],
    ["A3", "12.5%"],
    ["A4", "12abc"],
  ]);
  const getCellValue = (label) => values.get(label);

  assert.deepEqual(formula.evaluateBasicTableFormula("=A1 + 1", getCellValue), { value: 1235.5, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A2 + 1", getCellValue), { value: 2001.25, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A3 * 2", getCellValue), { value: 0.25, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A4 + 1", getCellValue), { value: null, error: "invalid-reference" });
});

test("UEditor table formula utilities reject non-finite results", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));
  const hugeNumber = "9".repeat(400);
  const largeFiniteNumber = "1" + "0".repeat(308);

  assert.deepEqual(formula.evaluateBasicTableFormula(`=${hugeNumber}`, () => null), { value: null, error: "invalid-formula" });
  assert.deepEqual(formula.evaluateBasicTableFormula(`=${largeFiniteNumber} * 100`, () => null), {
    value: null,
    error: "invalid-formula",
  });
});

test("UEditor table formula suggestions filter spreadsheet functions", async () => {
  const suggestion = await importTsModule(path.join(componentsRoot, "UEditor/formula-suggestion.tsx"));

  assert.deepEqual(
    suggestion.buildFormulaSuggestionItems({ query: "" }).map((item) => item.name),
    ["SUM", "AVG", "MIN", "MAX", "COUNT", "ROUND", "ROUNDUP", "ROUNDDOWN", "ABS"],
  );
  assert.deepEqual(
    suggestion.buildFormulaSuggestionItems({ query: "m" }).map((item) => item.name),
    ["MIN", "MAX"],
  );
  assert.deepEqual(
    suggestion.buildFormulaSuggestionItems({ query: "co" }).map((item) => item.name),
    ["COUNT"],
  );
  assert.deepEqual(
    suggestion.buildFormulaSuggestionItems({ query: "rou" }).map((item) => item.name),
    ["ROUND", "ROUNDUP", "ROUNDDOWN"],
  );
  assert.deepEqual(
    suggestion.buildFormulaSuggestionItems({ query: "ab" }).map((item) => item.name),
    ["ABS"],
  );
  assert.deepEqual(suggestion.buildFormulaSuggestionItems({ query: "unknown" }), []);
  assert.equal(suggestion.isFormulaFunctionSuggestionQuery("SUM"), true);
  assert.equal(suggestion.isFormulaFunctionSuggestionQuery("ROUND"), true);
  assert.equal(suggestion.isFormulaFunctionSuggestionQuery("ABS"), true);
  assert.equal(suggestion.isFormulaFunctionSuggestionQuery("SUM("), false);
  assert.equal(suggestion.isFormulaFunctionSuggestionQuery("SUM(A2:A3)"), false);
  assert.deepEqual(suggestion.buildFormulaSuggestionItems({ query: "SUM(A2:A3)" }), []);
});

test("UEditor table formula utilities detect draft formulas while users are typing", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));

  assert.equal(formula.isDraftTableFormula("="), true);
  assert.equal(formula.isDraftTableFormula("=SUM()"), true);
  assert.equal(formula.isDraftTableFormula("=SUM("), true);
  assert.equal(formula.isDraftTableFormula("=A1+"), true);
  assert.equal(formula.isDraftTableFormula("=sum"), false);
  assert.equal(formula.isDraftTableFormula("=SUM(A1:A2)"), false);
  assert.equal(formula.isDraftTableFormula("=A1+B1"), false);
});

test("UEditor table formula utilities format computed display values", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));

  assert.equal(formula.formatTableFormulaDisplayValue("1234.5", "number"), "1,234.5");
  assert.equal(formula.formatTableFormulaDisplayValue("1234.5", "currency"), "$1,234.50");
  assert.equal(formula.formatTableFormulaDisplayValue("1234.5", "currency", { currency: "VND" }), "1.234,5 ₫");
  assert.equal(formula.formatTableFormulaDisplayValue("0.125", "percent"), "12.5%");
  assert.equal(formula.formatTableFormulaDisplayValue("45658", "date"), "2025/01/01");
  assert.equal(formula.formatTableFormulaDisplayValue("2026-09-15", "date"), "2026/09/15");
  assert.equal(formula.formatTableFormulaDisplayValue("2026-09-15", "date-slash"), "2026/09/15");
  assert.equal(formula.formatTableFormulaDisplayValue("2026-09-15", "date-hyphen"), "2026-09-15");
  assert.equal(formula.formatTableFormulaDisplayValue("2026-09-15", "date", { dateSeparator: "-" }), "2026-09-15");
  assert.equal(formula.formatTableFormulaDisplayValue("15/09/2026", "date-hyphen"), "2026-09-15");
  assert.equal(formula.formatTableFormulaDisplayValue("15-09-2026", "date-slash"), "2026/09/15");
  assert.equal(formula.formatTableFormulaDisplayValue("2026-09-15", "date-hyphen", { dateFormat: "DD-MM-YYYY" }), "15-09-2026");
  assert.equal(formula.formatTableFormulaDisplayValue("#INVALID-REFERENCE", "currency"), "#INVALID-REFERENCE");
});

test("UEditor table formula utilities parse date and numeric cell values", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));

  const d1 = formula.parseDateValue("2026-09-15");
  assert.ok(d1);
  assert.equal(d1.getUTCFullYear(), 2026);
  assert.equal(d1.getUTCMonth(), 8);
  assert.equal(d1.getUTCDate(), 15);

  const d2 = formula.parseDateValue("15/09/2026");
  assert.ok(d2);
  assert.equal(d2.getUTCDate(), 15);
  assert.equal(d2.getUTCMonth(), 8);

  const d3 = formula.parseDateValue("15-09-2026");
  assert.ok(d3);
  assert.equal(d3.getUTCDate(), 15);
  assert.equal(d3.getUTCMonth(), 8);

  assert.equal(formula.parseTableCellNumericValue("$1,234.50"), 1234.5);
  assert.equal(formula.parseTableCellNumericValue("1234.5 ₫"), 1234.5);
  assert.equal(formula.parseTableCellNumericValue("25%"), 0.25);
  assert.equal(typeof formula.parseTableCellNumericValue("2026-09-15"), "number");
});

test("UEditor table formula utilities return controlled errors", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));
  const getCellValue = (label) => (label === "A1" ? 10 : null);

  assert.deepEqual(formula.evaluateBasicTableFormula("", getCellValue), { value: null, error: "empty" });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A1 / 0", getCellValue), { value: null, error: "division-by-zero" });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A2 + 1", getCellValue), { value: null, error: "invalid-reference" });
  assert.deepEqual(formula.evaluateBasicTableFormula("=UNKNOWN(A1)", getCellValue), { value: null, error: "invalid-formula" });
});

test("UEditor table formula utilities handle text references in aggregates", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));
  const values = new Map([
    ["A1", "hello"],
    ["A2", "10"],
    ["A3", ""],
  ]);
  const getCellValue = (label) => values.get(label);

  assert.deepEqual(formula.evaluateBasicTableFormula("=SUM(A1:A3)", getCellValue), { value: 10, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=SUM(A3)", getCellValue), { value: 0, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=AVG(A1:A3)", getCellValue), { value: 10, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=COUNT(A1:A3)", getCellValue), { value: 1, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=COUNT(A1)", getCellValue), { value: 0, error: null });
});

test("UEditor table formula utilities evaluate arithmetic with empty cells as empty", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));
  const values = new Map([
    ["A1", "10"],
    ["A2", ""],
    ["B1", " "],
    ["B2", 5],
  ]);
  const getCellValue = (label) => values.get(label);

  assert.deepEqual(formula.evaluateBasicTableFormula("=A1 * A2", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A2 * B2", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A2 * B1", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A1 + A2", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A2 + B1", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A1 - A2", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A2 - A1", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A2 - B1", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A2 / B2", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A1 / A2", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A1 * Z99", getCellValue), { value: null, error: "invalid-reference" });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A2", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=-A2", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=(A1 + A2) * B2", getCellValue), { value: null, error: null, empty: true });
  assert.deepEqual(formula.evaluateBasicTableFormula("=(A1 + B2) * 2", getCellValue), { value: 30, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=A1 * B2", getCellValue), { value: 50, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=SUM(A1, A2)", getCellValue), { value: 10, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=SUM(A2, B1)", getCellValue), { value: 0, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=MIN(A1, A2)", getCellValue), { value: 10, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=MIN(A2, B1)", getCellValue), { value: 0, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=MAX(A1, A2)", getCellValue), { value: 10, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=MAX(A2, B1)", getCellValue), { value: 0, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=COUNT(A1, A2)", getCellValue), { value: 1, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=COUNT(A2, B1)", getCellValue), { value: 0, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=AVG(A1, A2)", getCellValue), { value: 10, error: null });
  assert.deepEqual(formula.evaluateBasicTableFormula("=AVG(A2, B1)", getCellValue), { value: null, error: null, empty: true });
});

test("UEditor table formula utilities build dependency order and detect cycles", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));

  assert.deepEqual(formula.getTableFormulaReferences("=SUM(A1:A2) + B1"), ["A1", "A2", "B1"]);

  const graph = formula.buildTableFormulaDependencyGraph([
    { label: "B1", formula: "=A1 * 2" },
    { label: "C1", formula: "=B1 + 5" },
    { label: "D1", formula: "=Z1 + 1" },
  ]);
  assert.deepEqual(formula.getTableFormulaRecalculationOrder(graph), {
    order: ["B1", "C1", "D1"],
    circular: new Set(),
  });
  assert.deepEqual(formula.getAffectedTableFormulaLabels(graph, ["A1"]), new Set(["B1", "C1"]));
  assert.deepEqual(formula.getAffectedTableFormulaLabels(graph, ["C1"]), new Set(["C1"]));

  const sharedDependencyGraph = formula.buildTableFormulaDependencyGraph([
    { label: "A1", formula: "=B1+C1" },
    { label: "B1", formula: "=C1+1" },
    { label: "C1", formula: "=D1+1" },
  ]);
  assert.deepEqual(formula.getTableFormulaRecalculationOrder(sharedDependencyGraph), {
    order: ["C1", "B1", "A1"],
    circular: new Set(),
  });

  const circularGraph = formula.buildTableFormulaDependencyGraph([
    { label: "A1", formula: "=B1" },
    { label: "B1", formula: "=A1" },
    { label: "C1", formula: "=A1 + 1" },
  ]);
  const circularOrder = formula.getTableFormulaRecalculationOrder(circularGraph);
  assert.deepEqual(circularOrder.order, ["C1"]);
  assert.deepEqual(circularOrder.circular, new Set(["A1", "B1"]));

  const overlappingCycleGraph = formula.buildTableFormulaDependencyGraph([
    { label: "A1", formula: "=A1+E1+F1" },
    { label: "C1", formula: "=A1" },
    { label: "D1", formula: "=F1" },
    { label: "E1", formula: "=A1+C1+D1" },
    { label: "F1", formula: "=C1" },
  ]);
  assert.deepEqual(
    formula.getTableFormulaRecalculationOrder(overlappingCycleGraph).circular,
    new Set(["A1", "C1", "D1", "E1", "F1"]),
  );
});

test("UEditor table formula dependency graph handles large linear chains", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));
  const cells = Array.from({ length: 500 }, (_, index) => ({
    label: `A${index + 2}`,
    formula: index === 0 ? "=A1+1" : `=A${index + 1}+1`,
  }));
  const startedAt = performance.now();
  const graph = formula.buildTableFormulaDependencyGraph(cells);
  const order = formula.getTableFormulaRecalculationOrder(graph);
  const durationMs = performance.now() - startedAt;

  assert.equal(order.order.length, 500);
  assert.equal(order.order[0], "A2");
  assert.equal(order.order.at(-1), "A501");
  assert.equal(order.circular.size, 0);
  assert.ok(durationMs < 1000, `expected formula dependency graph to finish under 1000ms, got ${durationMs}ms`);
});

test("UEditor table formula dependency graph avoids stack overflow for reverse-ordered chains", async () => {
  const formula = await importTsModule(path.join(componentsRoot, "UEditor/table-formula.ts"));
  const cellCount = 10_000;
  const cells = Array.from({ length: cellCount }, (_, index) => {
    const row = cellCount - index + 1;
    return { label: `A${row}`, formula: `=A${row - 1}+1` };
  });

  const graph = formula.buildTableFormulaDependencyGraph(cells);
  const order = formula.getTableFormulaRecalculationOrder(graph);

  assert.equal(order.order.length, cellCount);
  assert.equal(order.order[0], "A2");
  assert.equal(order.order.at(-1), `A${cellCount + 1}`);
  assert.equal(order.circular.size, 0);
});

test("UEditor table formula shiftFormulaReferences shifts relative and preserves absolute references", async () => {
  const references = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-references.ts"));

  // Basic row shifting
  assert.equal(references.shiftFormulaReferences("=A1+B1", 0, 1), "=A2+B2");
  assert.equal(references.shiftFormulaReferences("=SUM(A1:A3)", 0, 2), "=SUM(A3:A5)");

  // Basic column shifting
  assert.equal(references.shiftFormulaReferences("=A1+B1", 1, 0), "=B1+C1");
  assert.equal(references.shiftFormulaReferences("=A1*2", 2, 0), "=C1*2");

  // Diagonal shifting (both row and column)
  assert.equal(references.shiftFormulaReferences("=A1+B2", 2, 3), "=C4+D5");

  // Absolute references preservation
  assert.equal(references.shiftFormulaReferences("=$A$1+B1", 1, 2), "=$A$1+C3");
  assert.equal(references.shiftFormulaReferences("=A$1+$B2", 1, 2), "=B$1+$B4");

  // Out of bounds shifts to negative index -> #REF!
  assert.equal(references.shiftFormulaReferences("=A1", -1, 0), "=#REF!");
  assert.equal(references.shiftFormulaReferences("=A1", 0, -1), "=#REF!");
  assert.equal(references.shiftFormulaReferences("=B2+A1", -1, -1), "=A1+#REF!");
});

test("UEditor table formula clipboard serializes and parses grid with formulas and coordinates", async () => {
  const clipboard = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-clipboard.ts"));

  const grid = {
    sourceCol: 2,
    sourceRow: 0,
    colCount: 1,
    rowCount: 2,
    cells: [
      [{ formula: "=A1+B1", numberFormat: "number", computedValue: "30", text: "30" }],
      [{ formula: "=A2+B2", numberFormat: "number", computedValue: "50", text: "50" }],
    ],
    plainText: "30\n50",
  };

  const html = clipboard.serializeTableGridToHtml(grid);
  assert.ok(html.includes('data-formula="=A1+B1"'));
  assert.ok(html.includes('data-source-col="2"'));
  assert.ok(html.includes('data-source-row="0"'));

  const parsed = clipboard.parseTableGridFromHtml(html);
  assert.ok(parsed);
  assert.equal(parsed.sourceCol, 2);
  assert.equal(parsed.sourceRow, 0);
  assert.equal(parsed.colCount, 1);
  assert.equal(parsed.rowCount, 2);
  assert.equal(parsed.cells[0][0].formula, "=A1+B1");
  assert.equal(parsed.cells[1][0].formula, "=A2+B2");
});

test("UEditor formula range picker detects existing formula cell as isEditing: false", async () => {
  const { Editor } = await import("@tiptap/core");
  const { default: Document } = await import("@tiptap/extension-document");
  const { default: Paragraph } = await import("@tiptap/extension-paragraph");
  const { default: Text } = await import("@tiptap/extension-text");

  const { CustomTableCell, CustomTableHeader } = await importTsModule(path.join(componentsRoot, "UEditor/extensions.ts"));
  const { default: UEditorTable } = await importTsModule(path.join(componentsRoot, "UEditor/table-align.ts"));
  const { default: UEditorTableRow } = await importTsModule(path.join(componentsRoot, "UEditor/table-row.ts"));
  const { getFormulaEditingTableContext } = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-range-picker.ts"));

  const editor = new Editor({
    extensions: [
      Document,
      Paragraph,
      Text,
      UEditorTable,
      UEditorTableRow,
      CustomTableCell,
      CustomTableHeader,
    ],
    content: `
      <table>
        <tbody>
          <tr>
            <td>10</td>
            <td>20</td>
            <td data-formula="=A1+B1" data-computed-value="30">30</td>
          </tr>
          <tr>
            <td>30</td>
            <td>40</td>
            <td></td>
          </tr>
        </tbody>
      </table>
    `,
  });

  // Find pos inside cell C1 (which has formula)
  let formulaPos = null;
  editor.state.doc.descendants((node, pos) => {
    if (formulaPos != null) return false;
    if (node.type.name === "tableCell" && node.attrs.formula === "=A1+B1") {
      formulaPos = pos + 2; // inside paragraph
      return false;
    }
    return true;
  });

  assert.ok(formulaPos);
  editor.commands.setTextSelection(formulaPos);

  const context = getFormulaEditingTableContext(editor.view);
  assert.ok(context);
  assert.equal(context.isEditing, false);
  assert.equal(context.formula, "=A1+B1");
  assert.equal(context.column, 2);
  assert.equal(context.row, 0);

  // Now check a non-formula cell (A1)
  let normalPos = null;
  editor.state.doc.descendants((node, pos) => {
    if (normalPos != null) return false;
    if (node.type.name === "tableCell" && !node.attrs.formula) {
      normalPos = pos + 2;
      return false;
    }
    return true;
  });

  assert.ok(normalPos);
  editor.commands.setTextSelection(normalPos);

  const normalContext = getFormulaEditingTableContext(editor.view);
  assert.equal(normalContext, null);

  editor.destroy();
});

test("UEditor copyTableSelection and pasteTableSelection shifts relative formulas", async () => {
  const { Editor } = await import("@tiptap/core");
  const { default: Document } = await import("@tiptap/extension-document");
  const { default: Paragraph } = await import("@tiptap/extension-paragraph");
  const { default: Text } = await import("@tiptap/extension-text");

  const { CustomTableCell, CustomTableHeader } = await importTsModule(path.join(componentsRoot, "UEditor/extensions.ts"));
  const { default: UEditorTable } = await importTsModule(path.join(componentsRoot, "UEditor/table-align.ts"));
  const { default: UEditorTableRow } = await importTsModule(path.join(componentsRoot, "UEditor/table-row.ts"));
  const { TableFormulaRecalculation } = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-recalculation.ts"));
  const { TableFormulaClipboard, copyTableSelection, pasteTableSelection } = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-clipboard.ts"));

  const editor = new Editor({
    extensions: [
      Document,
      Paragraph,
      Text,
      UEditorTable,
      UEditorTableRow,
      CustomTableCell,
      CustomTableHeader,
      TableFormulaRecalculation,
      TableFormulaClipboard,
    ],
    content: `
      <table>
        <tbody>
          <tr>
            <td>10</td>
            <td>20</td>
            <td data-formula="=A1+B1" data-computed-value="30">30</td>
          </tr>
          <tr>
            <td>100</td>
            <td>200</td>
            <td></td>
          </tr>
        </tbody>
      </table>
    `,
  });

  const { TableMap } = await import("@tiptap/pm/tables");
  let tableNode = null;
  let tableStart = 0;
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "table") {
      tableNode = node;
      tableStart = pos + 1;
      return false;
    }
    return true;
  });

  assert.ok(tableNode);
  const map = TableMap.get(tableNode);
  const c1Pos = tableStart + map.map[0 * map.width + 2] + 2;
  const c2Pos = tableStart + map.map[1 * map.width + 2] + 2;

  // Focus C1
  editor.commands.setTextSelection(c1Pos);

  // Mock clipboard event
  const clipboardStore = new Map();
  const mockClipboardEvent = {
    clipboardData: {
      setData: (type, val) => clipboardStore.set(type, val),
      getData: (type) => clipboardStore.get(type) ?? "",
      clearData: () => clipboardStore.clear(),
    },
    preventDefault: () => {},
  };

  // Copy C1
  const copySuccess = copyTableSelection(editor.view, mockClipboardEvent, false);
  assert.equal(copySuccess, true);

  // Focus C2 (target cell)
  editor.commands.setTextSelection(c2Pos);

  // Paste into C2
  const pasteSuccess = pasteTableSelection(editor.view, mockClipboardEvent, editor);
  assert.equal(pasteSuccess, true);

  // Verify C2 has shifted formula '=A2+B2' and computedValue '300'
  let updatedC2Node = null;
  editor.state.doc.descendants((node) => {
    if (node.type.name === "tableCell" && node.attrs.formula === "=A2+B2") {
      updatedC2Node = node;
    }
  });

  assert.ok(updatedC2Node, "Expected C2 cell to have shifted formula =A2+B2");
  assert.equal(updatedC2Node.attrs.formula, "=A2+B2");
  assert.equal(updatedC2Node.attrs.computedValue, "300");

  editor.destroy();
});

test("UEditor autofill propagates formula across rows and recalculates all cells", async () => {
  const { Editor } = await import("@tiptap/core");
  const { default: Document } = await import("@tiptap/extension-document");
  const { default: Paragraph } = await import("@tiptap/extension-paragraph");
  const { default: Text } = await import("@tiptap/extension-text");

  const { CustomTableCell, CustomTableHeader } = await importTsModule(path.join(componentsRoot, "UEditor/extensions.ts"));
  const { default: UEditorTable } = await importTsModule(path.join(componentsRoot, "UEditor/table-align.ts"));
  const { default: UEditorTableRow } = await importTsModule(path.join(componentsRoot, "UEditor/table-row.ts"));
  const { TableFormulaRecalculation } = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-recalculation.ts"));
  const { shiftFormulaReferences } = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-references.ts"));
  const { recalculateActiveTableFormulas } = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-commands.ts"));
  const { TableMap } = await import("@tiptap/pm/tables");

  const editor = new Editor({
    extensions: [
      Document,
      Paragraph,
      Text,
      UEditorTable,
      UEditorTableRow,
      CustomTableCell,
      CustomTableHeader,
      TableFormulaRecalculation,
    ],
    content: `
      <table>
        <tbody>
          <tr>
            <td>10</td>
            <td>20</td>
            <td data-formula="=A1+B1" data-computed-value="30">30</td>
          </tr>
          <tr>
            <td>30</td>
            <td>40</td>
            <td></td>
          </tr>
          <tr>
            <td>50</td>
            <td>60</td>
            <td></td>
          </tr>
        </tbody>
      </table>
    `,
  });

  let c1Pos = 0;
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "tableCell" && node.attrs.formula === "=A1+B1") {
      c1Pos = pos + 2;
      return false;
    }
    return true;
  });
  assert.ok(c1Pos);
  editor.commands.setTextSelection(c1Pos);

  let tableNode = null;
  let tableStart = 0;
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "table") {
      tableNode = node;
      tableStart = pos + 1;
      return false;
    }
    return true;
  });

  assert.ok(tableNode);
  const map = TableMap.get(tableNode);
  const sourceCol = 2;
  const sourceRow = 0;
  const sourceFormula = "=A1+B1";

  // Simulate autofill drag down from row 0 to row 2
  let tr = editor.state.tr;
  for (let r = 1; r <= 2; r += 1) {
    const deltaRow = r - sourceRow;
    const cellPos = tableStart + map.map[r * map.width + sourceCol];
    const targetNode = tr.doc.nodeAt(cellPos);
    assert.ok(targetNode);
    const shifted = shiftFormulaReferences(sourceFormula, 0, deltaRow);
    tr = tr.setNodeMarkup(cellPos, undefined, {
      ...targetNode.attrs,
      formula: shifted,
      computedValue: null,
      numberFormat: "number",
    });
  }

  editor.view.dispatch(tr);
  recalculateActiveTableFormulas(editor);

  let updatedTableNode = null;
  editor.state.doc.descendants((node) => {
    if (node.type.name === "table") {
      updatedTableNode = node;
      return false;
    }
    return true;
  });

  assert.ok(updatedTableNode);
  const updatedMap = TableMap.get(updatedTableNode);

  // Check C2 (=A2+B2 -> 30 + 40 = 70)
  const c2Node = updatedTableNode.nodeAt(updatedMap.map[1 * updatedMap.width + 2]);
  assert.equal(c2Node?.attrs.formula, "=A2+B2");
  assert.equal(c2Node?.attrs.computedValue, "70");

  // Check C3 (=A3+B3 -> 50 + 60 = 110)
  const c3Node = updatedTableNode.nodeAt(updatedMap.map[2 * updatedMap.width + 2]);
  assert.equal(c3Node?.attrs.formula, "=A3+B3");
  assert.equal(c3Node?.attrs.computedValue, "110");

  editor.destroy();
});

test("UEditor autofill propagates formula horizontally across columns and recalculates all cells", async () => {
  const { Editor } = await import("@tiptap/core");
  const { default: Document } = await import("@tiptap/extension-document");
  const { default: Paragraph } = await import("@tiptap/extension-paragraph");
  const { default: Text } = await import("@tiptap/extension-text");
  const { CustomTableCell, CustomTableHeader } = await importTsModule(path.join(componentsRoot, "UEditor/extensions.ts"));
  const { default: UEditorTable } = await importTsModule(path.join(componentsRoot, "UEditor/table-align.ts"));
  const { default: UEditorTableRow } = await importTsModule(path.join(componentsRoot, "UEditor/table-row.ts"));
  const { TableFormulaRecalculation } = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-recalculation.ts"));
  const { shiftFormulaReferences } = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-references.ts"));
  const { recalculateActiveTableFormulas } = await importTsModule(path.join(componentsRoot, "UEditor/table-formula-commands.ts"));
  const { TableMap } = await import("@tiptap/pm/tables");

  const editor = new Editor({
    extensions: [
      Document,
      Paragraph,
      Text,
      UEditorTable,
      UEditorTableRow,
      CustomTableCell,
      CustomTableHeader,
      TableFormulaRecalculation,
    ],
    content: `
      <table>
        <tbody>
          <tr>
            <td>10</td>
            <td>20</td>
            <td>30</td>
          </tr>
          <tr>
            <td>40</td>
            <td>50</td>
            <td>60</td>
          </tr>
          <tr>
            <td data-formula="=SUM(A1:A2)" data-computed-value="50">50</td>
            <td></td>
            <td></td>
          </tr>
        </tbody>
      </table>
    `,
  });

  let a3Pos = 0;
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "tableCell" && node.attrs.formula === "=SUM(A1:A2)") {
      a3Pos = pos + 2;
      return false;
    }
    return true;
  });
  assert.ok(a3Pos);
  editor.commands.setTextSelection(a3Pos);

  let tableNode = null;
  let tableStart = 0;
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "table") {
      tableNode = node;
      tableStart = pos + 1;
      return false;
    }
    return true;
  });

  assert.ok(tableNode);
  const map = TableMap.get(tableNode);
  const sourceCol = 0;
  const sourceRow = 2;
  const sourceFormula = "=SUM(A1:A2)";

  // Simulate autofill drag right from col 0 to col 2 on row 2
  let tr = editor.state.tr;
  for (let c = 1; c <= 2; c += 1) {
    const deltaCol = c - sourceCol;
    const cellPos = tableStart + map.map[sourceRow * map.width + c];
    const targetNode = tr.doc.nodeAt(cellPos);
    assert.ok(targetNode);
    const shifted = shiftFormulaReferences(sourceFormula, deltaCol, 0);
    tr = tr.setNodeMarkup(cellPos, undefined, {
      ...targetNode.attrs,
      formula: shifted,
      computedValue: null,
      numberFormat: "number",
    });
  }

  editor.view.dispatch(tr);
  recalculateActiveTableFormulas(editor);

  let updatedTableNode = null;
  editor.state.doc.descendants((node) => {
    if (node.type.name === "table") {
      updatedTableNode = node;
      return false;
    }
    return true;
  });

  assert.ok(updatedTableNode);
  const updatedMap = TableMap.get(updatedTableNode);

  // Check B3 (=SUM(B1:B2) -> 20 + 50 = 70)
  const b3Node = updatedTableNode.nodeAt(updatedMap.map[2 * updatedMap.width + 1]);
  assert.equal(b3Node?.attrs.formula, "=SUM(B1:B2)");
  assert.equal(b3Node?.attrs.computedValue, "70");

  // Check C3 (=SUM(C1:C2) -> 30 + 60 = 90)
  const c3Node = updatedTableNode.nodeAt(updatedMap.map[2 * updatedMap.width + 2]);
  assert.equal(c3Node?.attrs.formula, "=SUM(C1:C2)");
  assert.equal(c3Node?.attrs.computedValue, "90");

  editor.destroy();
});
