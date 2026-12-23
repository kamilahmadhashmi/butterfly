import { test } from "node:test";
import assert from "node:assert/strict";
import { nova, months, simulate, base } from "../lib/engine";
import { compare } from "../lib/worlds";
test("regret compares identical conditions and nonnegative losses", () => {
  const rows = compare(nova, initial(), [
    { name: "Same", parent: 0, p: { ...initial(), fund: 50, at: 1 } },
    { name: "Cancel", parent: 0, p: { ...initial(), hires: 0 } },
  ]);
  const find = (i: number) => rows.find((r) => r.index === i)!;
  assert.equal(find(-1).avg, find(0).avg);
  assert.ok(
    rows.every((r) => r.mean >= 0 && r.max >= r.mean - 1e-8 && r.safe <= 6),
  );
  assert.ok(rows[0].max <= rows[1].max);
});
import {
  initial,
  run,
  assess,
  propose,
  backtest,
  reconstruct,
  shocks,
  fileSchema,
} from "../lib/worlds";
test("Lab preserves the original ledger", () => {
  const history = simulate(base, nova);
  run(nova, initial()).forEach((r, i) =>
    assert.ok(Math.abs(r.cash - history[i].cash) < 1e-8),
  );
});
test("all shocks respect timing and cash conservation", () => {
  const original = run(nova, initial());
  for (const shock of shocks.slice(1)) {
    let cash = nova.opening;
    const rows = run(nova, { ...initial(), at: 7, shock, fund: 12 });
    assert.deepEqual(rows.slice(0, 7), original.slice(0, 7));
    assert.ok(rows[7].cash < original[7].cash + 12);
    for (const [i, r] of rows.entries()) {
      cash += r.income - r.cost + (i === 7 ? 12 : 0);
      assert.ok(Math.abs(cash - r.cash) < 1e-8);
    }
  }
});
test("paired trials reproduce identical plans", () => {
  const x = assess(nova, initial(), 71);
  assert.equal(x.diff, 0);
  assert.ok(x.bands.every(([a, b, c]) => a <= b && b <= c));
  assert.deepEqual(x.bands[11], [x.low, x.median, x.high]);
  assert.deepEqual(x, assess(nova, initial(), 71));
});
test("proposal produces a reviewable policy", () => {
  const q = propose("Hire 4 in July, raise 20, price +5", initial());
  assert.deepEqual([q.hires, q.at, q.start, q.fund, q.price], [4, 6, 6, 20, 5]);
});
test("reconstruction and holdout", () => {
  const s =
    "Opening cash 240\n" +
    months.map((m) => m + " earned 8 spent 20").join("\n");
  assert.equal(backtest(reconstruct(s)).holdout, 0);
  assert.throws(() => reconstruct(s.split("\n").slice(0, -1).join("\n")));
  assert.throws(() => reconstruct(s + "\nJanuary earned 5 spent 3"));
});
test("reject circular branch ancestry", () => {
  const b = { name: "Test", parent: 0, p: initial() };
  assert.equal(
    fileSchema.safeParse({
      version: 1,
      ledger: nova,
      seed: 1,
      branches: [b, { ...b, parent: 1 }],
    }).success,
    false,
  );
});
