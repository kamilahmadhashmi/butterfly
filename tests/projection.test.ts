import test from "node:test";
import assert from "node:assert/strict";
import { nova } from "../lib/engine";
import { initial } from "../lib/worlds";
import { projectionCsv, projectionFingerprint } from "../lib/projection-report";
import {
  fromLab,
  monthAt,
  projectBranch,
  projectionSchema,
  searchProjection,
  driversAt,
  templateDrivers,
} from "../lib/projection";

function fixture() {
  const s = fromLab(nova, initial());
  return projectionSchema.parse({
    ...s,
    start: "2027-01",
    months: 12,
    opening: 100,
    demand: 100,
    receivables: [20, ...Array(11).fill(0)],
    existingDebt: 12,
    existingPrincipal: 6,
    existingApr: 12,
    branches: [
      {
        name: "Base",
        parent: 0,
        fork: 0,
        drivers: {
          ...s.branches[0].drivers,
          growth: 0,
          price: 0,
          elasticity: 1,
          capacity: 200,
          staff: 2,
          staffCapacity: 10,
          ramp: 2,
          payroll: 3,
          fixed: 10,
          margin: 60,
          lag: 1,
          seasonality: Array(12).fill(1),
          borrow: 24,
          borrowMonth: 0,
          apr: 12,
          term: 2,
        },
      },
    ],
  });
}
test("cash, delayed collections and separate loan payments reconcile", () => {
  const rows = projectBranch(fixture(), 0);
  assert.equal(rows[0].earned, 100);
  assert.equal(rows[0].receipts, 20);
  assert.equal(rows[0].interest, 0.12);
  assert.equal(rows[0].cash, 81.88);
  assert.equal(rows[1].receipts, 100);
  assert.equal(rows[1].interest, 0.3);
  assert.equal(rows[1].principal, 18);
  assert.equal(rows[1].cash, 107.58);
  for (const r of rows) {
    assert.ok(
      Math.abs(
        r.cash - (r.opening + r.receipts - r.cost + r.borrowed - r.principal),
      ) < 0.000001,
    );
    assert.ok(r.debt >= 0 && r.receivable >= 0);
  }
});
test("forks inherit their parent's path until their own date", () => {
  const s = fixture();
  s.branches[0].drivers.staff = 0;
  s.branches.push({
    ...s.branches[0],
    name: "Hiring",
    parent: 0,
    fork: 2,
    drivers: { ...s.branches[0].drivers, capacity: 0, staff: 2, borrow: 0 },
  });
  s.branches.push({
    ...s.branches[1],
    name: "Price",
    parent: 1,
    fork: 4,
    drivers: { ...s.branches[1].drivers, price: 10 },
  });
  const a = projectBranch(s, 0),
    b = projectBranch(s, 1),
    c = projectBranch(s, 2);
  assert.deepEqual(a.slice(0, 2), b.slice(0, 2));
  assert.deepEqual(b.slice(0, 4), c.slice(0, 4));
  assert.equal(b[2].fulfilled, 10);
  assert.equal(b[3].fulfilled, 20);
  assert.equal(c[4].earned, 22);
  assert.equal(driversAt(s, 2, 3).price, 0);
  assert.equal(monthAt("2027-12", 2), "2028-02");
  assert.equal(
    projectionSchema.safeParse({
      ...s,
      branches: s.branches.map((x, i) => (i === 2 ? { ...x, parent: 2 } : x)),
    }).success,
    false,
  );
});
test("seasonality and bounded search use the same engine", () => {
  const s = fixture();
  s.branches[0].drivers.seasonality[0] = 0.5;
  assert.equal(projectBranch(s, 0)[0].earned, 50);
  const result = searchProjection(s, 0, 2, -1e6, 0);
  assert.equal(result.checked, 99);
  assert.equal(result.candidates.length, 5);
  const best = result.candidates[0];
  const branch = {
    ...s.branches[0],
    name: "Candidate",
    parent: 0,
    fork: 2,
    drivers: { ...s.branches[0].drivers, staff: best.staff, price: best.price },
  };
  const rows = projectBranch({ ...s, branches: [...s.branches, branch] }, 1);
  assert.equal(rows[11].cash, best.closing);
});
test("all supported horizons and full branch lists remain searchable", () => {
  const s = fixture();
  s.months = 60;
  while (s.branches.length < 12)
    s.branches.push({ ...s.branches[0], name: "Branch", parent: 0, fork: 1 });
  assert.equal(projectBranch(s, 11).length, 60);
  assert.equal(searchProjection(s, 11, 1, 0, 0).checked, 99);
  assert.throws(() => searchProjection(s, 11, 0, 0, 0));
});
test("department constraints propagate to revenue and cash", () => {
  const s = fixture();
  s.branches[0].drivers.supplyCapacity = 80;
  s.branches[0].drivers.supply = 50;
  const limited = projectBranch(s, 0);
  assert.equal(limited[0].fulfilled, 40);
  assert.deepEqual(limited[0].bottlenecks, ["Procurement"]);
  s.branches[0].drivers.deliveryCapacity = 25;
  const delivery = projectBranch(s, 0);
  assert.equal(delivery[0].earned, 25);
  assert.deepEqual(delivery[0].bottlenecks, ["Delivery"]);
  assert.ok(delivery[1].receipts < limited[1].receipts);
});
test("staff cohorts keep their own ramp across later hires and reductions", () => {
  const s = fixture();
  s.branches[0].drivers.capacity = 0;
  s.branches.push({
    ...s.branches[0],
    name: "More staff",
    parent: 0,
    fork: 1,
    drivers: { ...s.branches[0].drivers, staff: 4 },
  });
  s.branches.push({
    ...s.branches[1],
    name: "Reduce staff",
    parent: 1,
    fork: 2,
    drivers: { ...s.branches[1].drivers, staff: 3 },
  });
  const rows = projectBranch(s, 2);
  assert.equal(rows[0].capacity, 10);
  assert.equal(rows[1].capacity, 30);
  assert.equal(rows[2].capacity, 30);
});
test("industry templates preserve financing and fixed costs", () => {
  const d = fixture().branches[0].drivers;
  for (const industry of ["Software", "Distribution", "Services"] as const) {
    const next = templateDrivers(d, industry, 100);
    assert.equal(next.borrow, d.borrow);
    assert.equal(next.term, d.term);
    assert.equal(next.fixed, d.fixed);
    assert.ok(next.capacity > 100);
  }
  assert.notEqual(
    templateDrivers(d, "Software", 100).margin,
    templateDrivers(d, "Distribution", 100).margin,
  );
});
test("evidence claims need a source and survive snapshot validation", () => {
  const s = fixture();
  const changed = {
    ...s,
    evidence: {
      ...s.evidence,
      collection: { ...s.evidence.collection, basis: "Study" as const },
    },
  };
  assert.equal(projectionSchema.safeParse(changed).success, false);
  changed.evidence.collection.source = "Synthetic payment study, table 2";
  assert.equal(
    projectionSchema.parse(changed).evidence.collection.source,
    "Synthetic payment study, table 2",
  );
});
test("projection reports replay the selected branch and fingerprint changes", async () => {
  const s = fixture();
  const csv = projectionCsv(s, 0);
  assert.equal(csv.split("\r\n").length, 13);
  assert.match(csv, /Closing cash/);
  assert.match(csv, /81.88/);
  const hash = await projectionFingerprint(s, 0);
  assert.equal(hash.length, 64);
  assert.equal(await projectionFingerprint(s, 0), hash);
  s.branches[0].drivers.price = 5;
  assert.notEqual(await projectionFingerprint(s, 0), hash);
});
