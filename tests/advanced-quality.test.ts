import test from "node:test";
import assert from "node:assert/strict";
import { months, nova } from "../lib/engine";
import { extractTable } from "../lib/tables";
import { selectTableLines, suggestTableSections } from "../lib/table-sections";
import { fromLab, optimizeProjection, projectBranch } from "../lib/projection";
import { initial } from "../lib/worlds";
import { allocate, organizationSchema } from "../lib/organization";
import { graphSensitivity } from "../lib/graph-sensitivity";

test("selecting a report table keeps original line and page references", () => {
  const raw = [
    "Annual report", "[[Page 2]]", "Month;Revenue;Expenses",
    ...months.map(m => m + ";10;20"),
    "[[Page 9]]", "Month;Expenses;Revenue",
    ...months.map(m => m + ";30;40"),
  ].join("\n");
  const sections = suggestTableSections(raw);
  assert.equal(sections.length, 2);
  const result = extractTable(selectTableLines(raw, sections[1]));
  assert.deepEqual(result.values[0], [40, 30]);
  assert.deepEqual(result.references[0].income, { line: 18, column: 3, page: 9 });
  assert.throws(() => selectTableLines(raw, { start: 0, end: 2 }));
});

test("adaptive search is deterministic, bounded and replays through the model", () => {
  const s = fromLab(nova, initial());
  const axes = [
    { field: "staff" as const, min: 0, max: 10, step: 1 },
    { field: "price" as const, min: -10, max: 10, step: 1 },
    { field: "growth" as const, min: 0, max: 3, step: 0.5 },
    { field: "margin" as const, min: 40, max: 80, step: 5 },
    { field: "supply" as const, min: 70, max: 100, step: 5 },
  ];
  const limits = { cashFloor: -1e8, revenueFloor: 0, debtCeiling: 1e8, unmetCeiling: 1e9 };
  const run = () => optimizeProjection(s, 0, 0, axes, limits, "cash", "adaptive", 512);
  const result = run();
  assert.ok(result.checked <= 512 && result.checked > 0);
  assert.ok(result.combinations > 4096);
  assert.deepEqual(result, run());
  const c = result.candidates[0];
  const fork = { ...s, branches: [...s.branches, { name: "Candidate", parent: 0, fork: 0, drivers: c.drivers }] };
  assert.equal(projectBranch(fork, 1).at(-1)?.cash, c.closing);
  assert.equal(optimizeProjection(s, 0, 0, axes, { ...limits, cashFloor: 1e8 }, "cash", "adaptive", 512).feasible, 0);
  assert.throws(() => optimizeProjection(s, 0, 0, axes, limits, "cash"));
});

test("fair share reallocates unused resources without exceeding constraints", () => {
  const o = organizationSchema.parse({
    allocation: "Fair share",
    resources: [{ id: "r", name: "Resource", capacity: 20 }],
    departments: [
      { id: "a", name: "A", share: 1, capacity: 2, fixed: 1, use: { r: 1 } },
      { id: "b", name: "B", share: 1, capacity: 20, fixed: 1, use: { r: 1 } },
      { id: "c", name: "C", share: 1, capacity: 20, fixed: 1, use: {} },
    ],
  });
  const result = allocate(o, 45, 25);
  assert.equal(result.departments[0].fulfilled, 2);
  assert.ok(result.fulfilled <= 25 + 1e-8);
  assert.ok(result.resources[0].used <= 20 + 1e-8);
  assert.ok(Math.abs(result.fulfilled - 25) < 1e-8);
});

test("graph sensitivity preserves the source and reports actual branch outcomes", () => {
  const s = fromLab(nova, initial());
  s.graph = [{ id: "n1", label: "Price", inputs: [{ source: "month", weight: 1 }],
    offset: 0, min: -50, max: 100, target: "price" }];
  const original = JSON.stringify(s);
  const result = graphSensitivity(s, 0, "n1", 0, 0.1);
  assert.deepEqual(result.cases.map(c => c.weight), [0.9, 1.1]);
  assert.equal(JSON.stringify(s), original);
  assert.throws(() => graphSensitivity(s, 0, "n1", 8, 0.1));
});
