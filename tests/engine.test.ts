import { test } from "node:test";
import assert from "node:assert/strict";
import {
  base,
  cancel,
  simulate,
  search,
  trials,
  possible,
  schema,
} from "../lib/engine";
test("monthly reconciliation", () => {
  assert.deepEqual(
    simulate(base).map((x) => x.cash),
    [228, 214, 197, 179, 161, 137, 112, 87, 63, 39, 17, -2],
  );
  const c = simulate(cancel);
  assert.deepEqual(
    c.map((x) => x.cash),
    [228, 214, 197, 179, 161, 147, 132, 117, 100, 83, 68, 56],
  );
  assert.equal(c[11].burn, 12);
  assert.equal(simulate({ ...cancel, loss: 17 })[11].cash, 0);
});
test("search is distinct, feasible and replayable", () => {
  const r = search(3, 30, 20, 15);
  assert.equal(r.checked, 1485);
  assert.equal(r.choices.length, 3);
  for (const c of r.choices) {
    assert.ok(possible(c.p));
    assert.deepEqual(c.end, simulate(c.p)[11]);
    assert.ok(c.end.cash >= 30);
  }
  assert.equal(search(3, 999, 20, 15).found, 0);
  assert.ok(!schema.safeParse({ ...base, hires: -1 }).success);
});
test("paired trials", () => {
  assert.equal(trials(base).better, 0);
  const t = trials(cancel);
  assert.deepEqual(t, trials(cancel));
  assert.ok(t.bands.every(([a, b, c]) => a <= b && b <= c));
});
