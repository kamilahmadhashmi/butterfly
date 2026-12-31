import { z } from "zod";
import { projectionSchema } from "./projection-schema";
import { runMonths } from "./monthly-engine";
import { fiscalPeriods } from "./calendar";
import {
  defaultAssumptions,
  simulate,
  base,
  schema,
  possible,
  ledgerSchema,
  nova,
  months,
  type Ledger,
  type Plan,
} from "./engine";
export const shocks = [
  "None",
  "Recession",
  "Competitor",
  "Supplier inflation",
  "Customer loss",
  "Outage",
] as const;
const int = (max: number) => z.number().int().min(0).max(max);
export const eventKinds = [
  "Demand loss",
  "Cost spike",
  "Collection freeze",
  "Funding delay",
  "Payroll inflation",
  "Price pressure",
  "Service outage",
] as const;
const event = z
  .object({
    kind: z.enum(eventKinds),
    month: int(11),
    duration: int(12).min(1),
    size: int(100),
  })
  .strict();
const distribution = z.enum(["Uniform", "Triangular", "Fixed"]);
export const policy = schema
  .extend({
    price: z.number().int().min(-30).max(40),
    fund: int(100),
    retain: int(5),
    market: int(8),
    at: int(11),
    shock: z.enum(shocks),
    severity: int(60),
    accounts: int(100000).min(1),
    churn: int(25),
    cac: z.number().min(0.1).max(5),
    elasticity: z.number().min(0).max(3),
    loan: int(250).default(0),
    apr: int(40).default(12),
    term: int(60).min(1).default(12),
    lag: int(6).default(0),
    salary: z.number().int().min(-50).max(100).default(0),
    contract: int(12).default(0),
    saving: int(25).default(0),
    payrollLink: int(200).default(100),
    deliveryLink: int(200).default(100),
    marketingLink: int(200).default(100),
    events: z.array(event).max(8).default([]),
    demandRange: int(100).default(40),
    prodRange: int(100).default(60),
    churnRange: int(20).default(0),
    wageRange: int(50).default(0),
    demandLaw: distribution.default("Uniform"),
    prodLaw: distribution.default("Triangular"),
  })
  .refine(possible);
export type Policy = z.infer<typeof policy>;
export const initial = (p: Plan = base): Policy =>
  policy.parse({
    ...p,
    price: 0,
    fund: 0,
    retain: 0,
    market: 0,
    at: 5,
    shock: "None",
    severity: 20,
    accounts: 100,
    churn: 4,
    cac: 1,
    elasticity: 1,
  });
export const cases: Ledger[] = [
  nova,
  {
    label: "Kite · Logistics",
    opening: 112,
    income: [31, 30, 32, 34, 34, 36, 38, 39, 40, 42, 43, 46],
    cost: [32, 33, 34, 36, 37, 46, 47, 49, 51, 54, 55, 57],
  },
  {
    label: "Reef · Subscriptions",
    opening: 82,
    income: [7, 9, 12, 14, 18, 22, 26, 30, 34, 40, 44, 49],
    cost: [14, 15, 16, 19, 21, 30, 32, 34, 35, 38, 41, 42],
  },
];
export const fileSchema = z
  .object({
    version: z.literal(1),
    ledger: ledgerSchema,
    seed: int(999999),
    source: z.string().max(300).optional(),
    projection: projectionSchema.optional(),
    branches: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(54),
          parent: int(24),
          forkMonth: int(11).optional(),
          p: policy,
        }),
      )
      .min(1)
      .max(25),
  })
  .refine((x) =>
    x.branches.every((b, i) => (!i ? b.parent === 0 : b.parent < i)),
  );
export type Experiment = z.infer<typeof fileSchema>;
export function run(
  l: Ledger,
  p: Policy,
  demand = 1,
  productivity = 1,
  churnShift = 0,
  wageShift = 0,
) {
  const rows = simulate(
    p,
    l,
    (productivity * p.deliveryLink) / 100,
    (demand * p.marketingLink) / 100,
    0,
    p.contract / 11,
    p.at,
  );
  const deferred = Array(20).fill(0) as number[];
  let outstanding = 0,
    receivable = 0,
    pending = p.fund;
  let users = p.accounts,
    ref = p.accounts,
    work = 0;
  return runMonths(l.opening, rows.length, (i) => {
    const r = rows[i];
    const live = i >= p.at,
      shock = live ? p.severity / 100 : 0,
      price = live ? p.price / 100 : 0,
      spend = live ? p.retain + p.market : 0;
    const active = p.events.filter(
      (e) => i >= e.month && i < e.month + e.duration,
    );
    const factor = (kind: (typeof eventKinds)[number], direction = -1) =>
      active.reduce(
        (n, e) => (e.kind === kind ? n * (1 + (direction * e.size) / 100) : n),
        1,
      );
    const competition = p.shock === "Competitor" ? shock : 0;
    const referenceAdds = l.income[i] / (p.cac * 4);
    const adds = Math.max(
      0,
      (referenceAdds + (i > p.at ? (p.market * demand) / p.cac : 0)) *
        (1 - competition) *
        (1 - price * p.elasticity),
    );
    const attrition = Math.max(
      0,
      Math.min(
        1,
        p.churn / 100 +
          competition * 0.15 -
          (live ? p.retain * 0.008 : 0) +
          (live ? churnShift : 0),
      ),
    );
    users = users * (1 - attrition) + adds;
    ref = ref * (1 - p.churn / 100) + referenceAdds;
    if (p.shock === "Customer loss" && i === p.at) users *= 1 - shock;
    const contractors = live ? p.contract : 0;
    const capacity = r.capacity;
    work += i < 5 ? 10 : 8 + 4 * capacity;
    const hit =
      p.shock === "Recession"
        ? shock
        : p.shock === "Outage" && i === p.at
          ? shock
          : 0;
    const earned =
      r.income *
      (users / ref) *
      (1 + price) *
      (1 - hit) *
      factor("Demand loss") *
      factor("Price pressure") *
      factor("Service outage");
    deferred[i + (live ? p.lag : 0)] += earned;
    const income = deferred[i] * factor("Collection freeze");
    deferred[i + 1] += deferred[i] - income;
    receivable += earned - income;
    const borrowed = i === p.at ? p.loan : 0;
    const principal = i > p.at ? Math.min(outstanding, p.loan / p.term) : 0;
    const interest = (outstanding * p.apr) / 1200;
    outstanding = Math.max(0, outstanding + borrowed - principal);
    const equity = live ? pending * factor("Funding delay") : 0;
    pending -= equity;
    const funding = equity + borrowed - principal;
    const pay =
      i >= p.start
        ? (p.hires * (l.assumptions ?? defaultAssumptions).cohortPayroll) / 11
        : 0;
    const salaryFactor =
      (live ? 1 + p.salary / 100 + wageShift : 1) *
      factor("Payroll inflation", 1);
    const adjustment = pay * ((salaryFactor * p.payrollLink) / 100 - 1);
    const cost =
      Math.max(
        0,
        (r.cost +
          adjustment +
          contractors * 1.25 +
          spend -
          (live ? p.saving : 0)) *
          factor("Cost spike", 1) *
          (1 + (p.shock === "Supplier inflation" ? shock : 0)),
      ) + interest;
    return {
      posting: {
        receipts: income,
        costs: cost,
        borrowed: equity + borrowed,
        principal,
      },
      details: {
        ...r,
        capacity,
        earned,
        receivable,
        dueAfterYear: i === 11 ? deferred.slice(12, 18) : [],
        borrowed,
        principal,
        interest,
        outstanding,
        equity,
        income,
        cost,
        funding,
        burn: cost - income,
        users,
        adds,
        attrition,
        work: Math.min(100, work),
        mrr: earned,
      },
    };
  });
}
export function assess(l: Ledger, p: Policy, seed: number) {
  const outcomes = months.map(() => [] as number[]);
  const trails: number[][] = [];
  let state = seed;
  const rand = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const a: number[] = [],
    b: number[] = [];
  let alive = 0,
    wins = 0;
  const neutral = initial();
  const sample = (law: Policy["demandLaw"]) =>
    law === "Fixed" ? 0 : law === "Uniform" ? 2 * rand() - 1 : rand() - rand();
  for (let i = 0; i < 1000; i++) {
    const demand = 1 + (p.demandRange / 100) * sample(p.demandLaw),
      prod = 1 + (p.prodRange / 100) * sample(p.prodLaw),
      attrition = p.churnRange ? ((rand() - rand()) * p.churnRange) / 100 : 0,
      wage = p.wageRange ? ((rand() - rand()) * p.wageRange) / 100 : 0;
    const ref = {
      ...neutral,
      events: p.events,
      shock: p.shock,
      at: p.at,
      severity: p.severity,
      accounts: p.accounts,
      cac: p.cac,
      churn: p.churn,
      elasticity: p.elasticity,
    };
    const path = run(l, p, demand, prod, attrition, wage),
      x = path[11].cash,
      y = run(l, ref, demand, prod, attrition, wage)[11].cash;
    if (path.every((v) => v.cash > 0)) alive++;
    path.forEach((r, j) => outcomes[j].push(r.cash));
    if (i < 50) trails.push(path.map((r) => r.cash));
    if (x > y) wins++;
    a.push(x);
    b.push(x - y);
  }
  const sorted = a.sort((x, y) => x - y);
  return {
    alive,
    trails,
    bands: outcomes.map((values) => {
      values.sort((a, b) => a - b);
      return [values[49], values[499], values[949]];
    }),
    wins,
    low: sorted[49],
    median: sorted[499],
    high: sorted[949],
    diff: b.reduce((s, n) => s + n, 0) / 1000,
  };
}
export function compare(
  l: Ledger,
  p: Policy,
  branches: Experiment["branches"],
) {
  const strategies = [{ name: "Historical policy", p: initial() }, ...branches];
  const paths = strategies.map((b) =>
    shocks.map((shock) =>
      run(l, {
        ...b.p,
        shock,
        at: p.at,
        severity: p.severity,
        accounts: p.accounts,
        cac: p.cac,
        churn: p.churn,
        elasticity: p.elasticity,
        loss: p.loss,
        fund: p.fund,
        events: p.events,
        loan: p.loan,
        term: p.term,
        apr: p.apr,
      }),
    ),
  );
  const leaders = shocks.map((_, j) =>
    Math.max(...paths.map((row) => row[j][11].cash)),
  );
  const mean = (v: number[]) => v.reduce((s, n) => s + n, 0) / v.length;
  return paths
    .map((row, i) => {
      const values = row.map((path) => path[11].cash);
      const regret = values.map((v, j) => leaders[j] - v);
      const avg = mean(values);
      return {
        name: strategies[i].name,
        index: i - 1,
        avg,
        sd: Math.sqrt(mean(values.map((v) => (v - avg) ** 2))),
        mean: mean(regret),
        max: Math.max(...regret),
        safe: row.filter((path) => path.every((v) => v.cash > 0)).length,
      };
    })
    .sort((a, b) => a.max - b.max || a.mean - b.mean);
}
export function rank(l: Ledger, p: Policy) {
  const all = [];
  for (const hires of [0, 3, 5, 8, 11, p.hires])
    for (const start of [5, 6, 7, 8])
      for (const budget of [0, 2, 5, 8, 10, p.budget])
        for (const price of [-10, 0, 10, 20, p.price])
          for (const launch of [7, 8, 9]) {
            const q = { ...p, hires, start, budget, price, launch };
            if (!possible(q) || (!hires && start !== 5)) continue;
            const path = run(l, q);
            if (path.some((v) => v.cash <= 0)) continue;
            const end = path[11],
              distance =
                Number(hires !== 11 || start !== 5) +
                Number(price !== 0) +
                Number(budget !== 5) +
                Number(launch !== 8);
            all.push({ q, end, distance });
          }
  return {
    best: all.sort((a, b) => b.end.cash - a.end.cash)[0],
    least: all.sort(
      (a, b) => a.distance - b.distance || b.end.cash - a.end.cash,
    )[0],
  };
}
export function backtest(l: Ledger) {
  const net = l.income.map((v, i) => v - l.cost[i]);
  const candidates = [1, 2, 3, 4, 5, 6].map((window) => {
    const errors = net.map((v, i) =>
      i < 6
        ? 0
        : Math.abs(
            v - net.slice(i - window, i).reduce((a, b) => a + b, 0) / window,
          ),
    );
    return {
      window,
      fit: errors.slice(6, 9).reduce((a, b) => a + b, 0) / 3,
      holdout: errors.slice(9).reduce((a, b) => a + b, 0) / 3,
    };
  });
  return candidates.sort((a, b) => a.fit - b.fit)[0];
}
export function reconstruct(text: string, scale = 1) {
  if (
    ![1, 100, 0.00001].includes(scale) ||
    /\d,\d|\b(?:usd|million|billion)\b|[$€£]/i.test(text) ||
    (scale !== 100 && /\b(?:crores?|cr)\b/i.test(text)) ||
    (scale !== 1 && /\blakhs?\b/i.test(text)) ||
    (scale !== 0.00001 && /\brupees?\b/i.test(text))
  )
    throw Error("Use one matching unit and ungrouped values");
  const amount = (pattern: RegExp) => Number(text.match(pattern)?.[1]);
  const opening = amount(
    /(?:opening|started with|cash)[^\d\r\n-]{0,15}(\d+(?:\.\d+)?)(?![\d,])/i,
  );
  const income: number[] = [],
    cost: number[] = [];
  for (const line of text.split(/[\n;]+/)) {
    const i = months.findIndex((m) =>
      new RegExp("^" + m + "[a-z]*\\b", "i").test(line.trim()),
    );
    if (i < 0) continue;
    if (income[i] !== undefined) throw Error("Duplicate month");
    income[i] = Number(
      line.match(
        /(?:sales|income|revenue|earned)[^\d-]{0,10}(\d+(?:\.\d+)?)/i,
      )?.[1],
    );
    cost[i] = Number(
      line.match(/(?:expenses|costs|spent)[^\d-]{0,10}(\d+(?:\.\d+)?)/i)?.[1],
    );
  }
  return ledgerSchema.parse({
    label: "Reconstructed case",
    opening: scale === 0.00001 ? opening / 100000 : opening * scale,
    income: income.map((n) => (scale === 0.00001 ? n / 100000 : n * scale)),
    cost: cost.map((n) => (scale === 0.00001 ? n / 100000 : n * scale)),
  });
}
export function propose(line: string, p: Policy, fiscalStart = 1) {
  if (/\d[.,]\d|\b(?:crores?|rupees?|cr)\b/i.test(line))
    throw Error("Use whole, ungrouped amounts in lakh.");
  const q = { ...p },
    seen: string[] = [];
  for (const [field, re] of Object.entries({
    fund: /(?:raise|funding|investment)\s*(?:of )?₹?(\d+)/i,
    price: /price\w* (?:by |to )?([+-]?\d+)/i,
    hires: /hire (\d+)/i,
    budget: /marketing (?:to )?₹?(\d+)/i,
    retain: /retention (?:to )?₹?(\d+)/i,
    market: /expansion (?:to )?₹?(\d+)/i,
    loan: /(?:borrow|loan)(?: of)? ₹?(\d+)/i,
    lag: /(?:collections?|lag) (?:by )?(\d+)/i,
    contract: /(?:outsource|contractors?) (\d+)/i,
    salary: /(?:pay|salary) (?:by )?([+-]?\d+)/i,
    saving: /(?:save|cut costs by) ₹?(\d+)/i,
  })) {
    const m = re.exec(line);
    if (m) {
      Object.assign(q, { [field]: Number(m[1]) });
      seen.push(field);
    }
  }
  const shock = shocks
    .slice(1)
    .find((x) => line.toLowerCase().includes(x.toLowerCase()));
  if (shock) {
    q.shock = shock;
    seen.push("shock");
  }
  const when = line.match(/(?:from|in) ([a-z]{3})/i);
  if (when) {
    const n = fiscalPeriods({ fiscalStart }).findIndex(
      (x) => x.toLowerCase() === when[1].toLowerCase(),
    );
    if (n >= 0) {
      q.at = n;
      if (seen.includes("hires")) q.start = n;
      seen.push("month");
    }
  }
  if (!seen.length || !policy.safeParse(q).success)
    throw Error(
      "Try “hire 4 in July, raise 20, price +5”. Verify the ranges below.",
    );
  return q;
}
