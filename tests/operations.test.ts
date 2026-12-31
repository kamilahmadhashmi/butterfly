import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  impact,
  project,
  frontier,
  calibrate,
} from "../lib/operations";
import { nova } from "../lib/engine";
import { initial } from "../lib/worlds";
test("paired group estimate removes a fixed group difference", () => {
  const x = nova.income,
    y = x.map((v, i) => v + 2 + (i >= 6 ? 4 : 0));
  assert.deepEqual(impact(y, x, 6), { estimate: 4, placebo: 0, pretrend: 0 });
  assert.throws(() => impact(y, x.slice(1), 6));
});
test("linear data give a perfect held-out fit", () => {
  const x = Array.from({ length: 12 }, (_, i) => 5 + i * 2);
  assert.deepEqual(calibrate(x), { next: 29, slope: 2, sigma: 0, error: 0 });
});
test("domain projections reproduce and stay ordered at extreme correlations", () => {
  for (const domain of ["Services", "Distribution", "Software"] as const)
    for (const correlation of [-1, 1]) {
      const s = { ...defaults, domain, correlation, months: 60 };
      const x = project(nova, initial(), s, 42);
      assert.deepEqual(x, project(nova, initial(), s, 42));
      assert.equal(x.bands.length, 60);
      assert.ok(
        x.bands.every(
          ([a, b, c]) => Number.isFinite(a + b + c) && a <= b && b <= c,
        ),
      );
      assert.ok(x.lost >= 0 && x.backlog >= 0);
    }
});
test("lower availability reduces service fulfillment", () => {
  const a = project(
    nova,
    initial(),
    { ...defaults, domain: "Services", supply: 0 },
    3,
  );
  const b = project(
    nova,
    initial(),
    { ...defaults, domain: "Services", supply: 100 },
    3,
  );
  assert.ok(a.fulfilled < b.fulfilled && a.lost > b.lost);
});
test("all displayed workforce choices are nondominated", () => {
  const a = frontier(nova, initial(), defaults, 33);
  assert.ok(a.length);
  for (const i of a)
    assert.ok(
      !a.some(
        (j) =>
          j.cash >= i.cash &&
          j.sales >= i.sales &&
          j.safe >= i.safe &&
          (j.cash > i.cash || j.sales > i.sales || j.safe > i.safe),
      ),
    );
});
