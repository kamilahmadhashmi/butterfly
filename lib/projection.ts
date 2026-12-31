import type { Ledger } from "./engine";
import { run, type Policy } from "./worlds";
import { fiscalMonth } from "./calendar";
import { runMonths } from "./monthly-engine";
import { evaluateGraph } from "./relationship-graph";
import { allocate } from "./organization";
import {
  projectionSchema,
  driversSchema,
  defaultEvidence,
  type Projection,
  type Drivers,
} from "./projection-schema";
export * from "./projection-schema";

// Amounts are in lakh. Round each cash movement to the nearest paise.
const round = (n: number) => Math.round(n * 1e7) / 1e7;
export function monthAt(start: string, offset: number) {
  const [year, month] = start.split("-").map(Number);
  const n = year * 12 + month - 1 + offset;
  return (
    String(Math.floor(n / 12)).padStart(4, "0") +
    "-" +
    String((n % 12) + 1).padStart(2, "0")
  );
}
export function fromLab(ledger: Ledger, policy: Policy): Projection {
  const end = run(ledger, policy)[11];
  const year = (ledger.year ?? 2026) + 1;
  const demand = Math.max(0, Math.min(1e6, end.earned));
  const margin = 70;
  const drivers: Drivers = {
    growth: 0,
    price: 0,
    elasticity: 1,
    capacity: Math.min(1e6, demand * 1.12),
    supplyCapacity: 1e8,
    supply: 100,
    deliveryCapacity: 1e8,
    staff: 0,
    staffCapacity: demand / Math.max(1, end.staff),
    ramp: 4,
    payroll: (ledger.assumptions?.cohortPayroll ?? 10) / 11,
    fixed: Math.max(
      0,
      Math.min(1e6, end.cost - end.interest - demand * (1 - margin / 100)),
    ),
    margin,
    lag: policy.lag,
    seasonality: Array(12).fill(1),
    borrow: 0,
    borrowMonth: 0,
    apr: 12,
    term: 12,
  };
  return projectionSchema.parse({
    version: 1,
    name: ledger.label,
    start: fiscalMonth(year, ledger.fiscalStart ?? 1, 0).iso,
    months: 24,
    opening: end.cash,
    demand,
    receivables: Array.from({ length: 12 }, (_, i) =>
      Math.max(0, end.dueAfterYear[i] ?? 0),
    ),
    existingDebt: end.outstanding,
    existingPrincipal: policy.loan / policy.term,
    existingApr: policy.apr,
    evidence: defaultEvidence(),
    branches: [{ name: "Operating baseline", parent: 0, fork: 0, drivers }],
  });
}

export function driversAt(
  s: Projection,
  branch: number,
  month: number,
): Drivers {
  const b = s.branches[branch];
  if (!b) throw Error("Unknown branch");
  return branch === 0 || month >= b.fork
    ? b.drivers
    : driversAt(s, b.parent, month);
}
export function projectBranch(s: Projection, branch: number) {
  s = projectionSchema.parse(s);
  if (!Number.isInteger(branch) || !s.branches[branch])
    throw Error("Unknown branch");
  return calculate(s, branch);
}
// The same settlement layer drives both periods. The forecast can be edited
// independently, so expose any checkpoint adjustment and calendar gap.
export function unifiedTimeline(
  l: Ledger,
  p: Policy,
  s: Projection,
  branch: number,
) {
  const lab = run(l, p);
  const history = lab.map((r, i) => ({
    date: fiscalMonth(l.year ?? 2026, l.fiscalStart ?? 1, i).iso,
    phase: "Lab" as const,
    opening: i ? lab[i - 1].cash : l.opening,
    receipts: r.income,
    costs: r.cost,
    borrowed: r.borrowed,
    principal: r.principal,
    cash: r.cash,
    equity: r.equity,
  }));
  const future = projectBranch(s, branch).map((r) => ({
    date: r.month,
    phase: "Projection" as const,
    opening: r.opening,
    receipts: r.receipts,
    costs: r.cost,
    borrowed: r.borrowed,
    principal: r.principal,
    cash: r.cash,
    equity: 0,
  }));
  return {
    rows: [...history, ...future],
    checkpointAdjustment: s.opening - history[history.length - 1].cash,
    contiguous:
      fiscalMonth(l.year ?? 2026, l.fiscalStart ?? 1, 12).iso === s.start,
  };
}
function calculate(s: Projection, branch: number) {
  let debt = s.existingDebt,
    existing = s.existingDebt;
  let receivable = round(s.receivables.reduce((a, b) => a + b, 0));
  let demand = s.demand,
    staff = 0,
    cohorts: { count: number; start: number; ramp: number }[] = [];
  const collections = Array(s.months + 12).fill(0) as number[];
  s.receivables.forEach((v, i) => (collections[i] = v));
  const loans: { balance: number; principal: number; apr: number }[] = [];
  let previous = {
    cash: s.opening,
    earned: s.demand,
    receipts: 0,
    debt: s.existingDebt,
    receivable,
  };
  return runMonths(
    s.opening,
    s.months,
    (i, opening) => {
      previous.cash = opening;
      const raw = driversAt(s, branch, i);
      const graph = s.graph?.length
        ? evaluateGraph(s.graph, raw, previous, i)
        : { outputs: raw, values: {} };
      const d = { ...raw, ...graph.outputs };
      if (d.staff > staff)
        cohorts.push({ count: d.staff - staff, start: i, ramp: d.ramp });
      let leaving = Math.max(0, staff - d.staff);
      while (leaving && cohorts.length) {
        const last = cohorts[cohorts.length - 1];
        const removed = Math.min(leaving, last.count);
        last.count -= removed;
        leaving -= removed;
        if (!last.count) cohorts.pop();
      }
      staff = d.staff;
      if (i > 0)
        demand = Math.min(1e9, Math.max(0, demand * (1 + d.growth / 100)));
      const calendar = Number(monthAt(s.start, i).slice(5)) - 1;
      const requested = Math.max(
        0,
        demand *
          d.seasonality[calendar] *
          Math.max(0, 1 - (d.price / 100) * d.elasticity),
      );
      const effectiveStaff = cohorts.reduce(
        (sum, c) => sum + c.count * Math.min(1, (i - c.start + 1) / c.ramp),
        0,
      );
      const capacity = d.capacity + effectiveStaff * d.staffCapacity;
      const supplyCapacity = (d.supplyCapacity * d.supply) / 100;
      const ceiling = Math.min(
        requested,
        capacity,
        supplyCapacity,
        d.deliveryCapacity,
      );
      const organization = s.organization
        ? allocate(s.organization, requested, ceiling)
        : undefined;
      const fulfilled = organization?.fulfilled ?? ceiling;
      const bottlenecks = [
        ...(capacity === fulfilled && fulfilled < requested
          ? ["Product capacity"]
          : []),
        ...(supplyCapacity === fulfilled && fulfilled < requested
          ? ["Procurement"]
          : []),
        ...(d.deliveryCapacity === fulfilled && fulfilled < requested
          ? ["Delivery"]
          : []),
        ...(organization && fulfilled < ceiling
          ? ["Department resources"]
          : []),
      ];
      const earned = round(fulfilled * (1 + d.price / 100));
      collections[i + d.lag] = round(collections[i + d.lag] + earned);
      const receipts = round(collections[i]);
      receivable = round(receivable + earned - receipts);
      const borrowed = i === d.borrowMonth ? d.borrow : 0;
      // New loans begin amortising next month. Existing debt is already outstanding.
      const interest = round(
        (existing * s.existingApr) / 1200 +
          loans.reduce(
            (sum, loan) => sum + (loan.balance * loan.apr) / 1200,
            0,
          ),
      );
      if (borrowed)
        loans.push({
          balance: borrowed,
          principal: borrowed / d.term,
          apr: d.apr,
        });
      const oldPrincipal = round(Math.min(existing, s.existingPrincipal));
      existing = round(existing - oldPrincipal);
      let principal = oldPrincipal;
      for (const loan of loans) {
        if (borrowed && loan === loans[loans.length - 1]) continue;
        const payment = round(Math.min(loan.balance, loan.principal));
        loan.balance = round(loan.balance - payment);
        principal = round(principal + payment);
      }
      debt = round(
        existing + loans.reduce((sum, loan) => sum + loan.balance, 0),
      );
      const variable = round(fulfilled * (1 - d.margin / 100));
      const payroll = round(staff * d.payroll);
      const departmentFixed = organization?.fixed ?? 0;
      const cost = round(
        variable + d.fixed + departmentFixed + payroll + interest,
      );
      previous = { cash: opening, earned, receipts, debt, receivable };
      return {
        posting: { receipts, costs: cost, borrowed, principal },
        details: {
          month: monthAt(s.start, i),
          requested,
          fulfilled,
          capacity,
          supplyCapacity,
          deliveryCapacity: d.deliveryCapacity,
          bottlenecks,
          graphValues: graph.values,
          departments: organization?.departments ?? [],
          resources: organization?.resources ?? [],
          earned,
          receipts,
          variable,
          fixed: d.fixed + departmentFixed,
          payroll,
          interest,
          cost,
          borrowed,
          principal,
          debt,
          receivable,
        },
      };
    },
    round,
  );
}

export function searchProjection(
  s: Projection,
  parent: number,
  fork: number,
  floor: number,
  revenue: number,
  objective: "cash" | "revenue" = "cash",
) {
  s = projectionSchema.parse(s);
  if (
    !s.branches[parent] ||
    !Number.isInteger(fork) ||
    fork < s.branches[parent].fork ||
    fork >= s.months ||
    !Number.isFinite(floor) ||
    !Number.isFinite(revenue)
  )
    throw Error("Invalid search bounds");
  const original = driversAt(s, parent, fork);
  const candidates = [];
  for (let staff = 0; staff <= 20; staff += 2)
    for (let price = -20; price <= 20; price += 5) {
      const drivers = { ...original, staff, price };
      const branches = [
        ...s.branches,
        { name: "Search candidate", parent, fork, drivers },
      ];
      // The search uses the same calculation as saved branches, without modifying the source.
      const rows = calculate({ ...s, branches }, branches.length - 1);
      const minimum = Math.min(...rows.map((r) => r.cash));
      const total = rows.reduce((a, r) => a + r.earned, 0);
      if (minimum >= floor && total >= revenue)
        candidates.push({
          staff,
          price,
          minimum,
          total,
          closing: rows[rows.length - 1].cash,
        });
    }
  return {
    checked: 99,
    candidates: candidates
      .sort((a, b) =>
        objective === "cash"
          ? b.closing - a.closing || b.total - a.total
          : b.total - a.total || b.closing - a.closing,
      )
      .slice(0, 5),
  };
}

export const searchFields = [
  "staff",
  "price",
  "growth",
  "margin",
  "supply",
  "lag",
  "fixed",
  "borrow",
] as const;
export type SearchField = (typeof searchFields)[number];
export type SearchAxis = {
  field: SearchField;
  min: number;
  max: number;
  step: number;
};
export type SearchLimits = {
  cashFloor: number;
  revenueFloor: number;
  debtCeiling: number;
  unmetCeiling: number;
};
export type SearchMethod = "grid" | "adaptive";
export function optimizeProjection(
  s: Projection,
  parent: number,
  fork: number,
  axes: SearchAxis[],
  limits: SearchLimits,
  objective: "cash" | "revenue" | "minimum",
  method: SearchMethod = "grid",
  budget = 2048,
) {
  s = projectionSchema.parse(s);
  if (
    !s.branches[parent] ||
    !Number.isInteger(fork) ||
    fork < s.branches[parent].fork ||
    fork >= s.months ||
    axes.length < 1 ||
    axes.length > searchFields.length ||
    !["grid", "adaptive"].includes(method) ||
    ![512, 2048, 4096].includes(budget) ||
    new Set(axes.map((a) => a.field)).size !== axes.length ||
    !Object.values(limits).every(Number.isFinite) ||
    limits.debtCeiling < 0 ||
    limits.unmetCeiling < 0
  )
    throw Error("Check search bounds and constraints.");
  let count = 1;
  const sizes = axes.map((a) => {
    if (
      !searchFields.includes(a.field) ||
      ![a.min, a.max, a.step].every(Number.isFinite) ||
      a.step <= 0 ||
      a.max < a.min ||
      ((a.field === "staff" || a.field === "lag") &&
        ![a.min, a.max, a.step].every(Number.isInteger))
    )
      throw Error("Check each search range.");
    const n = Math.floor((a.max - a.min) / a.step + 1e-9) + 1;
    if (!Number.isSafeInteger(n) || n > 1000000)
      throw Error("Use at most 1,000,000 values per decision.");
    count *= n;
    if (method === "grid" && count > 4096)
      throw Error("Use at most 4,096 combinations or choose adaptive search.");
    return n;
  });
  const at = (axis: number, index: number) =>
    Number((axes[axis].min + index * axes[axis].step).toFixed(8));
  const original = driversAt(s, parent, fork);
  for (let i = 0; i < axes.length; i++)
    for (const index of [0, sizes[i] - 1])
      if (!driversSchema.safeParse({ ...original, [axes[i].field]: at(i, index) }).success)
        throw Error("Search values exceed the driver limits or require whole numbers.");
  const best: {
    drivers: Drivers;
    minimum: number;
    revenue: number;
    closing: number;
    peakDebt: number;
    unmet: number;
  }[] = [];
  let checked = 0,
    feasible = 0;
  function evaluate(d: Drivers) {
    const parsed = driversSchema.safeParse(d);
    if (!parsed.success)
      throw Error(
        "Search values exceed the driver limits or require whole numbers.",
      );
    checked++;
    const branches = [
      ...s.branches,
      { name: "Search candidate", parent, fork, drivers: parsed.data },
    ];
    const rows = calculate({ ...s, branches }, branches.length - 1);
    const minimum = Math.min(...rows.map((r) => r.cash));
    const revenue = rows.reduce((a, r) => a + r.earned, 0);
    const peakDebt = Math.max(...rows.map((r) => r.debt));
    const unmet = rows.reduce((a, r) => a + r.requested - r.fulfilled, 0);
    const violation =
      Math.max(0, limits.cashFloor - minimum) / Math.max(1, Math.abs(limits.cashFloor)) +
      Math.max(0, limits.revenueFloor - revenue) / Math.max(1, Math.abs(limits.revenueFloor)) +
      Math.max(0, peakDebt - limits.debtCeiling) / Math.max(1, limits.debtCeiling) +
      Math.max(0, unmet - limits.unmetCeiling) / Math.max(1, limits.unmetCeiling);
    const candidate = {
      drivers: parsed.data, minimum, revenue,
      closing: rows[rows.length - 1].cash, peakDebt, unmet,
    };
    if (
      minimum < limits.cashFloor ||
      revenue < limits.revenueFloor ||
      peakDebt > limits.debtCeiling ||
      unmet > limits.unmetCeiling
    )
      return { violation, score: candidate[objective === "cash" ? "closing" : objective] };
    feasible++;
    best.push(candidate);
    best.sort(
      (a, b) =>
        b[objective === "cash" ? "closing" : objective] -
          a[objective === "cash" ? "closing" : objective] ||
        b.closing - a.closing ||
        b.revenue - a.revenue,
    );
    if (best.length > 5) best.pop();
    return { violation, score: candidate[objective === "cash" ? "closing" : objective] };
  }
  function driversAtIndices(indices: number[]) {
    return axes.reduce((d, a, i) => ({ ...d, [a.field]: at(i, indices[i]) }), original);
  }
  if (method === "grid") {
    function visit(indices: number[]) {
      if (indices.length === axes.length) { evaluate(driversAtIndices(indices)); return; }
      for (let i = 0; i < sizes[indices.length]; i++) visit([...indices, i]);
    }
    visit([]);
  } else {
    // Deterministic low-discrepancy sampling followed by coordinate refinement.
    const primes = [2, 3, 5, 7, 11, 13, 17, 19];
    const seen = new Set<string>();
    const leaders: { indices: number[]; violation: number; score: number }[] = [];
    function sample(indices: number[]) {
      const key = indices.join(",");
      if (seen.has(key) || checked >= budget) return;
      seen.add(key);
      leaders.push({ indices, ...evaluate(driversAtIndices(indices)) });
      leaders.sort((a, b) => a.violation - b.violation || b.score - a.score);
      if (leaders.length > 8) leaders.pop();
    }
    function radical(n: number, base: number) {
      let value = 0, factor = 1 / base;
      while (n > 0) { value += (n % base) * factor; n = Math.floor(n / base); factor /= base; }
      return value;
    }
    sample(sizes.map(() => 0));
    sample(sizes.map(n => n - 1));
    for (let i = 1; i <= Math.min(budget, Math.floor(budget * 0.6)); i++)
      sample(sizes.map((n, j) => Math.min(n - 1, Math.floor(radical(i, primes[j]) * n))));
    for (let fraction = 0.25; fraction >= 1 / 65536 && checked < budget; fraction /= 2) {
      for (const leader of [...leaders])
        for (let j = 0; j < sizes.length; j++)
          for (const sign of [-1, 1]) {
            const next = [...leader.indices];
            next[j] = Math.max(0, Math.min(sizes[j] - 1,
              next[j] + sign * Math.max(1, Math.round((sizes[j] - 1) * fraction))));
            sample(next);
          }
    }
  }
  return { checked, feasible, candidates: best, method, combinations: count };
}
