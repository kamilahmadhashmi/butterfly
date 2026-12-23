import { test } from "node:test";
import assert from "node:assert/strict";
import { nova, search, base } from "../lib/engine";
import {
  initial,
  run,
  assess,
  fileSchema,
  type Experiment,
} from "../lib/worlds";
import { report, verify, mergeExperiments, narrative } from "../lib/evidence";
const testCase = (): Experiment => ({
  version: 1,
  seed: 42,
  ledger: nova,
  branches: [{ parent: 0, name: "First", p: initial() }],
});
test("the ranking regression at 62 lakh never drops the highest revenue", () => {
  const result = search(3, 62, 20, 15);
  const best = result.choices.find((v) =>
    v.label.includes("Strongest revenue"),
  )!;
  assert.ok(best.end.income >= 16.1);
  assert.ok(result.choices.every((v) => v.end.income <= best.end.income));
  assert.equal(
    result.choices.find((v) => v.label.includes("Highest reserves"))?.end.cash,
    63.3,
  );
});
test("loan draw, interest, principal and receivables reconcile", () => {
  const rows = run(nova, {
    ...initial(),
    loan: 24,
    apr: 12,
    term: 4,
    at: 5,
    lag: 2,
  });
  assert.equal(rows[5].borrowed, 24);
  assert.equal(rows[5].principal, 0);
  assert.equal(rows[6].interest, 0.24);
  assert.equal(rows[9].outstanding, 0);
  assert.equal(rows[11].receivable, 44);
  let cash = 240;
  for (const r of rows) {
    cash += r.income - r.cost + r.equity + r.borrowed - r.principal;
    assert.ok(Math.abs(cash - r.cash) < 1e-7);
  }
});
test("overlapping shocks compound and deferred funding returns", () => {
  const p = initial();
  p.fund = 30;
  p.events = [
    { kind: "Demand loss", month: 5, size: 50, duration: 1 },
    { kind: "Price pressure", month: 5, size: 20, duration: 1 },
    { kind: "Funding delay", month: 5, size: 100, duration: 2 },
  ];
  const rows = run(nova, p);
  assert.equal(rows[5].income, 6);
  assert.equal(rows[6].equity, 0);
  assert.equal(rows[7].equity, 30);
});
test("legacy exports load with neutral extensions", () => {
  const v = testCase();
  const old = JSON.parse(JSON.stringify(v));
  delete old.branches[0].p.events;
  delete old.branches[0].p.loan;
  assert.deepEqual(fileSchema.parse(old), v);
});
test("fixed uncertainty and extra contractor capacity", () => {
  const p = initial({ ...base, hires: 0 });
  p.demandLaw = p.prodLaw = "Fixed";
  p.contract = 11;
  assert.equal(run(nova, p)[8].capacity, 1);
  const stats = assess(nova, p, 42);
  assert.equal(stats.high, stats.low);
});
test("audits replay and detect changed results or parameters", async () => {
  const a = await report(testCase(), 0);
  assert.equal((await verify(a)).fingerprint, a.fingerprint);
  await assert.rejects(
    verify({ ...a, results: { ...a.results, median: 123 } }),
  );
  await assert.rejects(
    verify({ ...a, experiment: { ...a.experiment, seed: 999 } }),
  );
});
test("three-way merging preserves separate changes and rejects overlap", () => {
  const root = testCase(),
    a = testCase(),
    b = testCase();
  a.branches[0].p.loan = 40;
  b.branches[0].p.lag = 2;
  const merged = mergeExperiments(root, a, b).branches[0].p;
  assert.equal(merged.loan, 40);
  assert.equal(merged.lag, 2);
  b.branches[0].p.loan = 42;
  assert.throws(() => mergeExperiments(root, a, b));
});
test("narrative evidence normalizes explicit units without fabricating monthly amounts", () => {
  const a = narrative(
    "We started January with ₹2.4 crore. We hired eleven engineers in June.",
  );
  assert.equal(a[0].value, "240 L");
  assert.equal(a[1].month, "Jun");
});
