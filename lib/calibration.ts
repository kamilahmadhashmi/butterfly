import { months, type Ledger } from "./engine";
import { fiscalPeriods } from "./calendar";
const methods = [
  "Last month",
  "Three month average",
  "Six month average",
  "Linear trend",
] as const;
type Method = (typeof methods)[number];
export type Metric = "Receipts" | "Costs" | "Net movement";
function predict(method: Method, history: number[]) {
  const n = history.length;
  if (method === "Last month") return history[n - 1];
  if (method === "Three month average" || method === "Six month average") {
    const sample = history.slice(method === "Three month average" ? -3 : -6);
    return sample.reduce((a, b) => a + b, 0) / sample.length;
  }
  const center = (n - 1) / 2,
    mean = history.reduce((a, b) => a + b, 0) / n;
  const slope =
    history.reduce((s, v, i) => s + (i - center) * (v - mean), 0) /
    history.reduce((s, _, i) => s + (i - center) ** 2, 0);
  return mean + (n - center) * slope;
}
// Select on July–September, then evaluate October–December without using
// future observations in any one-step forecast.
export function calibrationReport(ledger: Ledger, metric: Metric) {
  const labels = fiscalPeriods(ledger);
  const actual = months.map((_, i) =>
    metric === "Receipts"
      ? ledger.income[i]
      : metric === "Costs"
        ? ledger.cost[i]
        : ledger.income[i] - ledger.cost[i],
  );
  const candidates = methods.map((method) => {
    const rows = actual.slice(6).map((v, j) => {
      const i = j + 6;
      const estimate = predict(method, actual.slice(0, i));
      return {
        month: labels[i],
        index: i,
        actual: v,
        estimate,
        error: estimate - v,
      };
    });
    const mae = (a: typeof rows) =>
      a.reduce((s, r) => s + Math.abs(r.error), 0) / a.length;
    const bias = (a: typeof rows) =>
      a.reduce((s, r) => s + r.error, 0) / a.length;
    return {
      method,
      validation: mae(rows.slice(0, 3)),
      holdout: mae(rows.slice(3)),
      bias: bias(rows.slice(3)),
      rows,
    };
  });
  const selected = [...candidates].sort(
    (a, b) => a.validation - b.validation,
  )[0];
  return { selected, candidates };
}
