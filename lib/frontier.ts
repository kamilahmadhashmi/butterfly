import { possible, type Ledger } from "./engine";
import { run, type Policy, type Experiment } from "./worlds";

// Resample paired, centred first differences, preserving contemporaneous dependence.
export function replayRisk(l: Ledger, p: Policy, seed: number) {
  const deviations = (v: number[]) =>
    v.slice(1).map((x, i) => x - v[i] - (v[11] - v[0]) / 11);
  const a = deviations(l.income),
    b = deviations(l.cost);
  let state = seed >>> 0,
    safe = 0;
  const values = Array.from({ length: 500 }, () => {
    const picks = a.map(() => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return Math.floor((state * 11) / 4294967296);
    });
    const perturb = (v: number[], d: number[]) =>
      v.map((x, i) => (i ? Math.max(0, x + d[picks[i - 1]]) : x));
    const path = run(
      { ...l, income: perturb(l.income, a), cost: perturb(l.cost, b) },
      p,
    );
    if (path.every((x) => x.cash > 0)) safe++;
    return path[11].cash;
  }).sort((x, y) => x - y);
  return { safe, low: values[49], median: values[249], high: values[449] };
}
export function scoreboard(x: Experiment) {
  return x.branches.map(({ p, name }, id) => {
    const rows = run(x.ledger, p),
      end = rows[11],
      low = rows.reduce((a, b) => (a.cash <= b.cash ? a : b));
    return {
      id,
      name,
      low: low.cash,
      month: rows.indexOf(low),
      cash: end.cash,
      receipts: end.income,
      debt: end.outstanding,
      series: rows.map((v) => v.cash),
    };
  });
}
export function frontier(
  l: Ledger,
  p: Policy,
  target: number,
  staff: number,
  floor: number,
) {
  const changes = {
    hires: [0, 5, 8, 11],
    start: [5, 7, 8],
    launch: [7, 8, 9],
    budget: [0, 3, 5, 8],
    price: [-5, 0, 5, 10],
    retain: [0, 1, 2],
    market: [0, 1, 3],
    contract: [0, 2, 4],
    lag: [0, 1, 2],
  };
  type Key = keyof typeof changes;
  const keys = Object.keys(changes) as Key[];
  function evaluate(q: Policy) {
    const rows = run(l, q),
      end = rows[11];
    return {
      q,
      cash: end.cash,
      income: end.income,
      low: Math.min(...rows.map((r) => r.cash)),
      staff: end.staff,
      count: keys.filter((k) => q[k] !== p[k]).length,
    };
  }
  type Point = ReturnType<typeof evaluate>;
  const seen = new Set<string>(),
    pool: Point[] = [];
  function consider(q: Policy) {
    if (!possible(q)) return;
    const id = keys.map((k) => q[k]).join(",");
    if (seen.has(id)) return;
    seen.add(id);
    const v = evaluate(q);
    if (v.low > 0 && v.cash >= target && v.staff >= staff && v.income >= floor)
      pool.push(v);
  }
  consider(p);
  // Exhaustive single and pair moves from this branch, never assume extra financing.
  for (const [i, k] of keys.entries())
    for (const v of changes[k]) {
      const q = { ...p, [k]: v };
      consider(q);
      for (const j of keys.slice(i + 1))
        for (const w of changes[j]) consider({ ...q, [j]: w });
    }
  const dominates = (a: Point, b: Point) =>
    a.cash >= b.cash &&
    a.income >= b.income &&
    a.count <= b.count &&
    (a.cash > b.cash || a.income > b.income || a.count < b.count);
  const best = pool
    .filter((v) => !pool.some((u) => dominates(u, v)))
    .sort((a, b) => b.cash - a.cash || b.income - a.income);
  return { keys, best, qualified: pool.length, checked: seen.size };
}
