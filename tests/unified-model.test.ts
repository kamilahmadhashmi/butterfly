import test from "node:test";
import assert from "node:assert/strict";
import { nova, months, simulate, base } from "../lib/engine";
import { initial, run } from "../lib/worlds";
import { fiscalMonth, fiscalPeriods } from "../lib/calendar";
import { extractTable } from "../lib/tables";
import {
  fromLab,
  projectBranch,
  projectionSchema,
  unifiedTimeline,
  optimizeProjection,
} from "../lib/projection";
import { graphSchema, evaluateGraph } from "../lib/relationship-graph";
import { organizationSchema, allocate } from "../lib/organization";
import { selectedPages } from "../lib/document-pages";
import { interpret } from "../lib/decisions";
import { propose } from "../lib/worlds";

test("all fiscal starts rotate labels and dates without changing cash", () => {
  for (let start = 1; start <= 12; start++) {
    const l = { ...nova, year: 2025, fiscalStart: start };
    assert.equal(fiscalPeriods(l)[0], months[start - 1]);
    assert.equal(
      simulate(initial(), l)[11].month,
      fiscalMonth(2025, start, 11).label,
    );
    assert.deepEqual(
      run(l, initial()).map((r) => r.cash),
      run(nova, initial()).map((r) => r.cash),
    );
    const s = fromLab(l, initial()),
      t = unifiedTimeline(l, initial(), s, 0);
    assert.equal(s.start, fiscalMonth(2025, start, 12).iso);
    assert.equal(t.contiguous, true);
    assert.equal(t.checkpointAdjustment, 0);
    assert.equal(t.rows.length, 36);
    assert.equal(t.rows[12].opening, t.rows[11].cash);
  }
});
test("fiscal imports align cross-year dates and keep source references", () => {
  const raw = Array.from({ length: 12 }, (_, i) => {
    const d = fiscalMonth(2025, 4, i);
    return d.iso + ";" + (i + 1) + ";9";
  })
    .reverse()
    .join("\n");
  const t = extractTable(raw, 1, 4);
  assert.equal(t.year, "2025");
  assert.deepEqual(
    t.values.map((v) => v[0]),
    Array.from({ length: 12 }, (_, i) => i + 1),
  );
  assert.equal(t.references[0].income.line, 12);
  assert.throws(() => extractTable(raw.replace("2026-01", "2027-01"), 1, 4));
});
test("split OCR cells and day-first dates preserve provenance", () => {
  const raw = months
    .map(
      (m, i) =>
        "01/" + String(i + 1).padStart(2, "0") + "/2026\n" + (i + 1) + "\n9",
    )
    .join("\n");
  const t = extractTable(raw);
  assert.deepEqual(t.values[0], [1, 9]);
  assert.deepEqual(t.references[0].income, { line: 2, column: 1 });
  assert.deepEqual(t.references[0].cost, { line: 3, column: 1 });
  assert.throws(() => extractTable(raw.replace("01/02/2026", "31/02/2026")));
});
test("graph rejects cycles, duplicate outputs and missing sources", () => {
  const n = {
    id: "n1",
    label: "Cash effect",
    inputs: [{ source: "previous.cash", weight: 0.5 }],
    offset: 2,
    min: 0,
    max: 100,
    target: "capacity" as const,
  };
  assert.ok(graphSchema.safeParse([n]).success);
  assert.equal(
    graphSchema.safeParse([{ ...n, inputs: [{ source: "n1", weight: 1 }] }])
      .success,
    false,
  );
  assert.equal(graphSchema.safeParse([n, { ...n, id: "n2" }]).success, false);
  assert.equal(
    graphSchema.safeParse([
      { ...n, inputs: [{ source: "missing", weight: 1 }] },
    ]).success,
    false,
  );
  const s = fromLab(nova, initial());
  const v = evaluateGraph(
    [n],
    s.branches[0].drivers,
    { cash: 10, earned: 0, receipts: 0, debt: 0, receivable: 0 },
    0,
  );
  assert.equal(v.outputs.capacity, 7);
  const changed = projectionSchema.parse({ ...s, graph: [n] });
  assert.equal(
    projectBranch(changed, 0)[0].graphValues.n1,
    Math.max(0, Math.min(100, 2 + s.opening * 0.5)),
  );
});
test("shared resources constrain allocations and departmental costs reach cash", () => {
  const o = organizationSchema.parse({
    allocation: "Priority",
    resources: [{ id: "r", name: "Machine", capacity: 10 }],
    departments: [
      { id: "a", name: "A", share: 50, capacity: 100, fixed: 2, use: { r: 1 } },
      { id: "b", name: "B", share: 50, capacity: 100, fixed: 3, use: { r: 2 } },
    ],
  });
  const a = allocate(o, 20, 20);
  assert.deepEqual(
    a.departments.map((d) => d.fulfilled),
    [10, 0],
  );
  assert.equal(a.resources[0].used, 10);
  const b = allocate({ ...o, allocation: "Proportional" }, 20, 20);
  assert.ok(Math.abs(b.fulfilled - 20 / 3) < 1e-8);
  const s = fromLab(nova, initial()),
    plain = projectBranch(s, 0)[0];
  const row = projectBranch({ ...s, organization: o }, 0)[0];
  assert.ok(row.fulfilled <= 10);
  assert.ok(Math.abs(row.fixed - plain.fixed - 5) < 1e-8);
  assert.equal(
    organizationSchema.safeParse({ ...o, resources: [] }).success,
    false,
  );
});
test("multi-variable search evaluates the saved engine and enforces bounds", () => {
  const s = fromLab(nova, initial());
  const limits = {
    cashFloor: -1e8,
    revenueFloor: 0,
    debtCeiling: 1e8,
    unmetCeiling: 1e9,
  };
  const axes = [
    { field: "staff" as const, min: 0, max: 2, step: 1 },
    { field: "price" as const, min: 0, max: 10, step: 5 },
    { field: "supply" as const, min: 80, max: 100, step: 10 },
  ];
  const result = optimizeProjection(s, 0, 0, axes, limits, "cash");
  assert.equal(result.checked, 27);
  assert.equal(result.feasible, 27);
  const c = result.candidates[0];
  const fork = {
    ...s,
    branches: [
      ...s.branches,
      { name: "Option", parent: 0, fork: 0, drivers: c.drivers },
    ],
  };
  assert.equal(projectBranch(fork, 1).at(-1)?.cash, c.closing);
  assert.throws(() =>
    optimizeProjection(
      s,
      0,
      0,
      [{ field: "price", min: -50, max: 100, step: 0.001 }],
      limits,
      "cash",
    ),
  );
  assert.equal(
    optimizeProjection(s, 0, 0, axes, { ...limits, cashFloor: 1e8 }, "cash")
      .feasible,
    0,
  );
});
test("natural-language dates use fiscal indices", () => {
  const l = {...nova, fiscalStart:4};
  const plan = interpret("Hire 8 in September, launch in November", base, l);
  assert.equal(plan?.p.start,5);
  assert.equal(plan?.p.launch,7);
  const p = propose("hire 4 in September, raise 20", initial(), 4);
  assert.equal(p.start,5);
  assert.equal(p.at,5);
});
test("document selection retains bounded original page ranges", () => {
  assert.deepEqual(selectedPages(100,"52-54"),[52,53,54]);
  assert.deepEqual(selectedPages(3),[1,2,3]);
  for (const range of ["","0","101","1-21","54-52","1,2"])
    assert.throws(()=>selectedPages(100,range));
});
test("graph nodes can use earlier or later nodes without cycles", () => {
  const graph = graphSchema.parse([
    {id:"n1",label:"Second",inputs:[{source:"n2",weight:2}],offset:1,min:0,max:100,target:"price"},
    {id:"n2",label:"First",inputs:[{source:"month",weight:3}],offset:2,min:0,max:100},
  ]);
  const s=fromLab(nova,initial());
  const result=evaluateGraph(graph,s.branches[0].drivers,{cash:0,earned:0,receipts:0,debt:0,receivable:0},4);
  assert.equal(result.values.n2,14);
  assert.equal(result.outputs.price,29);
  assert.equal(graphSchema.safeParse([{...graph[0],inputs:[{source:"n2",weight:1}]},{...graph[1],inputs:[{source:"n1",weight:1}]}]).success,false);
});
