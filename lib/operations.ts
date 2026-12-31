import { z } from "zod";
import type { Ledger } from "./engine";
import { run, type Policy } from "./worlds";
import { runMonths } from "./monthly-engine";
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
export const settings = z.object({
  domain: z.enum(["Distribution", "Software", "Services"]),
  hires: z.number().int().min(0).max(20),
  months: z.number().int().min(6).max(60),
  margin: z.number().min(0).max(100),
  supply: z.number().min(0).max(100),
  correlation: z.number().min(-1).max(1),
  growth: z.number().min(-10).max(10),
});
export type Settings = z.infer<typeof settings>;
export const defaults: Settings = {
  domain: "Software",
  hires: 0,
  months: 24,
  margin: 70,
  supply: 85,
  correlation: 0.4,
  growth: 1,
};
export function calibrate(income: number[]) {
  const fit = (x: number[]) => {
    const t = (x.length - 1) / 2;
    const slope =
      x.reduce((s, v, i) => s + (i - t) * v, 0) /
      x.reduce((s, _, i) => s + (i - t) ** 2, 0);
    const center = mean(x);
    const errors = x.map((v, i) => v - center - (i - t) * slope);
    return {
      next: center + (x.length - t) * slope,
      slope,
      sigma: Math.sqrt(errors.reduce((s, e) => s + e ** 2, 0) / (x.length - 2)),
    };
  };
  const error = mean(
    [9, 10, 11].map((i) => Math.abs(income[i] - fit(income.slice(0, i)).next)),
  );
  return { ...fit(income), error };
}
export function impact(treatment: number[], control: number[], at: number) {
  if (
    treatment.length !== 12 ||
    control.length !== 12 ||
    ![...treatment, ...control].every(Number.isFinite) ||
    !Number.isInteger(at) ||
    at < 4 ||
    at > 10
  )
    throw Error("Need aligned monthly observations");
  const gap = treatment.map((v, i) => v - control[i]);
  const split = Math.floor(at / 2);
  const before = mean(gap.slice(0, at));
  const center = (at - 1) / 2;
  const pretrend =
    gap.slice(0, at).reduce((s, v, i) => s + (i - center) * (v - before), 0) /
    gap.slice(0, at).reduce((s, _, i) => s + (i - center) ** 2, 0);
  return {
    estimate: mean(gap.slice(at)) - before,
    placebo: mean(gap.slice(split, at)) - mean(gap.slice(0, split)),
    pretrend,
  };
}
export function project(l: Ledger, p: Policy, s: Settings, seed: number) {
  const anchor = run(l, p)[11],
    fit = calibrate(l.income);
  const sales = anchor.earned;
  const fixed = Math.max(
    0,
    anchor.cost - anchor.interest - sales * (1 - s.margin / 100),
  );
  const scale = Math.max(1, anchor.staff);
  const volume = Math.max(0.01, sales);
  let state = seed;
  const rand = () =>
    ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) + 0.5) /
    4294967296;
  const results = Array.from({ length: s.months }, () => [] as number[]);
  const paths = [];
  let survived = 0;
  for (let i = 0; i < 300; i++) {
    let debt = anchor.outstanding;
    const receipts = anchor.dueAfterYear.slice();
    let stock = volume * 0.5,
      backlog = 0,
      fulfilled = 0,
      lost = 0,
      safe = anchor.cash > 0;
    const timeline = runMonths(anchor.cash, s.months, (j) => {
      const mag = Math.sqrt(-2 * Math.log(rand())),
        angle = 2 * Math.PI * rand();
      const demand = mag * Math.cos(angle),
        delivery =
          s.correlation * demand +
          Math.sqrt(1 - s.correlation ** 2) * mag * Math.sin(angle);
      const leads = Math.max(
        0,
        sales * (1 + s.growth / 100) ** (j + 1) + fit.sigma * demand,
      );
      const capacity =
        volume * 1.12 * (1 + (s.hires * Math.min(1, (j + 1) / 4)) / scale);
      const available = Math.max(0, s.supply / 100 + 0.12 * delivery);
      const request = leads + backlog;
      const shipped = Math.min(
        request,
        capacity,
        s.domain === "Distribution"
          ? stock + volume * available
          : s.domain === "Services"
            ? capacity * available
            : capacity * (0.9 + 0.1 * available),
      );
      const rest = request - shipped;
      if (s.domain === "Distribution")
        stock = Math.min(2 * volume, stock + volume * available - shipped);
      backlog = s.domain === "Services" ? rest * 0.6 : 0;
      lost += rest - backlog;
      fulfilled += shipped;
      const principal = Math.min(debt, p.loan / p.term);
      receipts[j + p.lag] = (receipts[j + p.lag] || 0) + shipped;
      const costs =
        shipped * (1 - s.margin / 100) +
        fixed +
        (s.hires * 10) / 11 +
        (debt * p.apr) / 1200;
      const collected = receipts[j] || 0;
      debt = Math.max(0, debt - principal);
      return {
        posting: { receipts: collected, costs, borrowed: 0, principal },
        details: {},
      };
    });
    timeline.forEach((r, j) => {
      if (r.cash <= 0) safe = false;
      results[j].push(r.cash);
    });
    if (safe) survived++;
    paths.push({ fulfilled, lost, backlog });
  }
  const bands = results.map((row) => {
    row.sort((a, b) => a - b);
    return [row[14], row[149], row[284]];
  });
  return {
    bands,
    alive: survived,
    fulfilled: mean(paths.map((p) => p.fulfilled)),
    lost: mean(paths.map((p) => p.lost)),
    backlog: mean(paths.map((p) => p.backlog)),
  };
}
export function frontier(l: Ledger, p: Policy, s: Settings, seed: number) {
  const all = [...new Set([0, 1, 2, 4, 6, 8, 12, 16, 20, s.hires])].map(
    (hires) => {
      const a = project(l, p, { ...s, hires }, seed);
      return {
        hires,
        cash: a.bands[s.months - 1][1],
        sales: a.fulfilled,
        safe: a.alive,
      };
    },
  );
  return all.filter(
    (a) =>
      !all.some(
        (b) =>
          b.cash >= a.cash &&
          b.sales >= a.sales &&
          b.safe >= a.safe &&
          (b.cash > a.cash || b.sales > a.sales || b.safe > a.safe),
      ),
  );
}
