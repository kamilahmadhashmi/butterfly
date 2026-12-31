import { projectBranch, type Projection } from "./projection";

export function graphSensitivity(s: Projection, branch: number, node: string, input: number, fraction: number) {
  const graph = s.graph ?? [];
  const selected = graph.find(n => n.id === node)?.inputs[input];
  if (!selected || !Number.isFinite(fraction) || fraction < 0.01 || fraction > 1)
    throw Error("Choose a graph input and a change between 1% and 100%.");
  function summarize(p: Projection) {
    const rows = projectBranch(p, branch);
    return {
      closing: rows[rows.length - 1].cash,
      minimum: Math.min(...rows.map(r => r.cash)),
      revenue: rows.reduce((sum, r) => sum + r.earned, 0),
    };
  }
  const baseline = summarize(s);
  const delta = Math.max(1, Math.abs(selected.weight)) * fraction;
  const cases = [-1, 1].map(sign => {
    const weight = Math.max(-1000, Math.min(1000, selected.weight + sign * delta));
    const changed = graph.map(n => n.id === node
      ? { ...n, inputs: n.inputs.map((e, i) => i === input ? { ...e, weight } : e) }
      : n);
    const values = summarize({ ...s, graph: changed });
    return { weight, ...values, closingChange: values.closing - baseline.closing };
  });
  return { baseline, cases, weight: selected.weight };
}
