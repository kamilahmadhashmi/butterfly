import test from "node:test";
import assert from "node:assert/strict";
import { nova, months, cancel } from "../lib/engine";
import { initial, reconstruct, run, policy } from "../lib/worlds";
import { scoreboard, frontier, replayRisk } from "../lib/frontier";
test("efficient plans meet every floor without adding debt", () => {
  const p = initial(),
    v = frontier(nova, p, 15, 21, 10);
  assert.ok(v.best.length > 0);
  for (const a of v.best) {
    policy.parse(a.q);
    assert.ok(
      a.count <= 2 &&
        a.cash >= 15 &&
        a.income >= 10 &&
        a.low > 0 &&
        a.staff >= 21 &&
        a.q.loan === p.loan,
    );
    assert.ok(
      !v.best.some(
        (b) => b.cash > a.cash && b.income >= a.income && b.count <= a.count,
      ),
    );
  }
  assert.equal(frontier(nova, p, 999999, 0, 0).best.length, 0);
});
test("paired ledger replay is seeded and constant changes add no noise", () => {
  const p = initial(cancel),
    l = {
      ...nova,
      income: months.map((_, i) => 20 + i),
      cost: months.map((_, i) => 25 + i),
    };
  assert.deepEqual(replayRisk(nova, p, 71), replayRisk(nova, p, 71));
  const v = replayRisk(l, p, 1);
  assert.equal(v.low, v.high);
  assert.equal(v.low, run(l, p)[11].cash);
});
test("scoreboard includes every branch with exact minimum", () => {
  const branches = Array.from({ length: 25 }, (_, i) => ({
    name: String(i),
    parent: 0,
    p: initial(),
  }));
  const rows = scoreboard({ branches, ledger: nova, seed: 1, version: 1 });
  assert.equal(rows.length, 25);
  assert.equal(rows[24].low, -2);
});
test("explicit units normalize without accepting mixed ledgers", () => {
  const s =
    "Opening cash 20000000 rupees\n" +
    months.map((m) => m + " earned 200000 spent 300000").join("\n");
  assert.equal(reconstruct(s, 0.00001).opening, 200);
  assert.throws(() => reconstruct(s + " lakh", 0.00001));
  assert.equal(
    reconstruct(
      s
        .replace("20000000 rupees", "2 crore")
        .replaceAll("200000", "1")
        .replaceAll("300000", "2"),
      100,
    ).opening,
    200,
  );
});
