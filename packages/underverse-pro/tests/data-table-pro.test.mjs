import assert from "node:assert/strict";
import test from "node:test";

import { createDataTableCsv, groupDataTableRows } from "../dist/data-table.js";

const rows = [
  { id: 1, region: "North", team: "A", name: "Alpha" },
  { id: 2, region: "North", team: "B", name: "=IMPORTXML()" },
  { id: 3, region: "South", team: "A", name: 'Comma, "Quote"' },
];

test("groups DataTable rows across nested descriptors", () => {
  const groups = groupDataTableRows(rows, [
    { key: "region", getValue: (row) => row.region },
    { key: "team", getValue: (row) => row.team },
  ]);

  assert.equal(groups.length, 2);
  assert.equal(groups[0].label, "North");
  assert.equal(groups[0].rows.length, 2);
  assert.deepEqual(
    groups[0].children.map((group) => group.label),
    ["A", "B"],
  );
});

test("exports CSV safely with escaped values and spreadsheet formula protection", () => {
  const csv = createDataTableCsv(
    rows,
    [
      { key: "id", header: "ID", getValue: (row) => row.id },
      { key: "name", header: "Name", getValue: (row) => row.name },
    ],
    { includeBom: false },
  );

  assert.match(csv, /2,'=IMPORTXML\(\)/);
  assert.match(csv, /3,"Comma, ""Quote"""/);
});
