import { z } from "zod";
import { fiscalMonth, fiscalPeriods } from "./calendar";
export const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(
  " ",
);
export const names = [
  "Opening balance",
  "Marketing expansion",
  "Engineering recruitment",
  "Infrastructure upgrade",
  "Enterprise contract",
  "Hiring expansion",
  "Development delay",
  "Acquisition slows",
  "Product launch",
  "Customer departure",
  "Emergency cuts",
  "Year-end shortfall",
];
export const schema = z
  .object({
    hires: z.number().int().min(0).max(11),
    start: z.number().int().min(5).max(8),
    budget: z.number().int().min(0).max(10),
    launch: z.number().int().min(7).max(9),
    loss: z.number().min(0).max(18),
  })
  .strict();
export type Plan = z.infer<typeof schema>;
export const base: Plan = {
  hires: 11,
  start: 5,
  budget: 5,
  launch: 8,
  loss: 3,
};
export const cancel = { ...base, hires: 0 };
export const assumptionSchema = z
  .object({
    rampMonths: z.number().int().min(1).max(12),
    cohortPayroll: z.number().min(0).max(10000),
    campaignYield: z.number().min(0).max(20),
    launchCost: z.number().min(0).max(10000),
    lossFrom: z.number().int().min(0).max(11),
  })
  .strict();
export type BusinessAssumptions = z.infer<typeof assumptionSchema>;
const sourceCell = z
  .object({
    line: z.number().int().min(1).max(1000),
    column: z.number().int().min(1).max(1000),
    page: z.number().int().min(1).max(2000).optional(),
    edited: z.boolean().optional(),
  })
  .strict();
export const provenanceSchema = z
  .object({
    kind: z.enum(["text", "csv", "xlsx", "pdf", "image"]),
    name: z.string().min(1).max(120),
    sheet: z.number().int().min(1).max(300).optional(),
    months: z
      .array(z.object({ income: sourceCell, cost: sourceCell }).strict())
      .length(12),
  })
  .strict();
export const defaultAssumptions: BusinessAssumptions = {
  rampMonths: 4,
  cohortPayroll: 10,
  campaignYield: 0.26,
  launchCost: 6,
  lossFrom: 8,
};
export const ledgerSchema = z
  .object({
    label: z.string().min(1).max(60),
    opening: z.number().positive().max(1e6),
    income: z.array(z.number().min(0).max(1e6)).length(12),
    cost: z.array(z.number().min(0).max(1e6)).length(12),
    year: z.number().int().min(1900).max(2099).optional(),
    fiscalStart: z.number().int().min(1).max(12).optional(),
    assumptions: assumptionSchema.optional(),
    provenance: provenanceSchema.optional(),
  })
  .strict();
export type Ledger = z.infer<typeof ledgerSchema>;
export const nova: Ledger = {
  label: "NOVA Technologies",
  opening: 240,
  income: [8, 9, 10, 12, 14, 15, 16, 17, 19, 20, 21, 23],
  cost: [20, 23, 27, 30, 32, 39, 41, 42, 43, 44, 43, 42],
};
export const money = (n: number) =>
  (n < 0 ? "−" : "") +
  "₹" +
  Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }) +
  "L";
export const delta = (n: number) => (n > 0 ? "+" : "") + money(n);
const scale = 1e7,
  paise = (n: number) => Math.round(n * scale);
export const possible = (p: Plan) =>
  p.launch !== 7 || (p.hires >= 8 && p.start === 5);
export function simulate(
  p: Plan,
  l = nova,
  productivity = 1,
  efficiency = 1,
  shock = 0,
  extraCapacity = 0,
  extraFrom = 12,
) {
  const model = l.assumptions ?? defaultAssumptions;
  let cash = paise(l.opening);
  return months.map((month, i) => {
    const hired = i >= p.start ? p.hires : 0;
    const capacity = Math.min(
      1,
      (hired / 11) * Math.min(1, (i - p.start + 1) / model.rampMonths) +
        (i >= extraFrom ? extraCapacity : 0),
    );
    const payroll =
      i < 5 ? 0 : model.cohortPayroll - (hired * model.cohortPayroll) / 11;
    const campaign = i < 6 ? 0 : 5 - p.budget;
    const release = i === 7 ? (8 - p.launch) * model.launchCost : 0;
    const demand =
      i >= 7 ? (p.budget - 5) * model.campaignYield * (i - 6) * efficiency : 0;
    const referenceCapacity = Math.min(
      1,
      Math.max(0, (i - 4) / model.rampMonths),
    );
    const gap =
      i >= model.lossFrom
        ? p.loss * Math.max(0, referenceCapacity - capacity) * productivity
        : 0;
    const timing =
      p.launch === 7 && i >= 7 ? 1.5 : p.launch === 9 && i === 8 ? -5 : 0;
    const income = Math.max(
      0,
      paise(
        l.income[i] + demand - gap + timing + (i >= 5 ? shock * (i - 4) : 0),
      ),
    );
    const costs = Math.max(0, paise(l.cost[i] - payroll - campaign + release));
    cash += income - costs;
    return {
      month: fiscalMonth(l.year ?? 2026, l.fiscalStart ?? 1, i).label,
      cash: cash / scale,
      income: income / scale,
      cost: costs / scale,
      staff: 14 + (i >= 2 ? 7 : 0) + hired,
      burn: (costs - income) / scale,
      capacity,
    };
  });
}
export type Rows = ReturnType<typeof simulate>;
export function search(
  loss: number,
  target: number,
  staff: number,
  floor: number,
  l = nova,
  evaluate: (p: Plan) => Rows = (p) => simulate(p, l),
) {
  let checked = 0;
  const list: { p: Plan; end: Rows[number]; count: number; size: number }[] =
    [];
  for (let hires = 0; hires <= 11; hires++)
    for (let start = 5; start <= (hires ? 8 : 5); start++)
      for (let budget = 0; budget <= 10; budget++)
        for (let launch = 7; launch <= 9; launch++) {
          const p = { hires, start, budget, launch, loss };
          checked++;
          if (!possible(p)) continue;
          const rows = evaluate(p),
            end = rows[11];
          if (
            end.cash < target ||
            end.staff < staff ||
            end.income < floor ||
            rows.some((r) => r.cash <= 0)
          )
            continue;
          const count =
            Number(hires !== 11 || start !== 5) +
            Number(budget !== 5) +
            Number(launch !== 8);
          const size =
            (11 - hires) / 11 +
            (start - 5) / 3 +
            Math.abs(budget - 5) / 5 +
            Math.abs(launch - 8);
          list.push({ p, end, count, size });
        }
  list.sort(
    (a, b) => a.count - b.count || a.size - b.size || b.end.cash - a.end.cash,
  );
  const awards = new Map<(typeof list)[number], string[]>();
  for (const label of [
    "Smallest change",
    "Highest reserves",
    "Strongest revenue",
  ]) {
    if (label === "Highest reserves")
      list.sort((a, b) => b.end.cash - a.end.cash);
    if (label === "Strongest revenue")
      list.sort((a, b) => b.end.income - a.end.income);
    const metric = (v: (typeof list)[number]) =>
      label === "Highest reserves" ? v.end.cash : v.end.income;
    const next =
      list.find((v) => !awards.has(v) && metric(v) === metric(list[0])) ??
      list[0];
    if (next) awards.set(next, [...(awards.get(next) ?? []), label]);
  }
  const choices = Array.from(awards, ([v, labels]) => ({
    ...v,
    label: labels.join(" · "),
  }));
  return { checked, found: list.length, choices };
}
export function trials(p: Plan, l = nova, seed = 42) {
  let state = seed;
  const rnd = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const tri = () => rnd() - rnd();
  const values = months.map(() => [] as number[]),
    traces: number[][] = [];
  let alive = 0,
    better = 0;
  for (let n = 0; n < 1000; n++) {
    const params = [1 + tri() * 0.6, 1 + tri() * 0.5, tri() * 2] as const;
    const a = simulate(p, l, ...params),
      b = simulate(base, l, ...params);
    if (a.every((x) => x.cash > 0)) alive++;
    if (a[11].cash > b[11].cash) better++;
    if (n < 60) traces.push(a.map((x) => x.cash));
    a.forEach((v, i) => values[i].push(v.cash));
  }
  const bands = values.map((v) => {
    v.sort((a, b) => a - b);
    return [v[49], v[499], v[949]];
  });
  return { alive, better, bands, traces };
}
export const describe = (p: Plan, fiscalStart = 1) =>
  (p.hires
    ? p.hires + " hires in " + fiscalPeriods({ fiscalStart })[p.start]
    : "Hiring freeze") +
  " · " +
  money(p.budget) +
  " marketing · " +
  fiscalPeriods({ fiscalStart })[p.launch] +
  " launch";
