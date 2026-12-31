import test from "node:test";
import assert from "node:assert/strict";
import { extractTable } from "../lib/tables";
import { months, nova, ledgerSchema } from "../lib/engine";

test("references follow reordered columns and PDF pages", () => {
  const raw = [
    "[[Page 1]]",
    "Date;Costs;Revenue",
    ...months.slice(0, 6).map((m) => m + ";9;12"),
    "",
    "[[Page 2]]",
    ...months.slice(6).map((m) => m + ";9;12"),
  ].join("\n");
  const refs = extractTable(raw).references;
  assert.deepEqual(refs[0], {
    income: { line: 3, column: 3, page: 1 },
    cost: { line: 3, column: 2, page: 1 },
  });
  assert.equal(refs[6].income.page, 2);
  assert.equal(refs[6].income.line, 11);
  assert.ok(
    ledgerSchema.safeParse({
      ...nova,
      provenance: {
        kind: "pdf",
        name: "Example",
        months: refs,
      },
    }).success,
  );
});

test("transposed source cells retain row and column positions", () => {
  const raw = [
    "Metric," + months.join(","),
    "Revenue," + nova.income.join(","),
    "Expenses," + nova.cost.join(","),
  ].join("\n");
  const refs = extractTable(raw).references;
  assert.deepEqual(refs[11], {
    income: { line: 2, column: 13 },
    cost: { line: 3, column: 13 },
  });
});
