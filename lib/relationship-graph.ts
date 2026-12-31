import { z } from "zod";

export const driverBounds = {
  growth: [-10, 10],
  price: [-50, 100],
  elasticity: [0, 5],
  capacity: [0, 1e6],
  supplyCapacity: [0, 1e8],
  supply: [0, 100],
  deliveryCapacity: [0, 1e8],
  staffCapacity: [0, 1e6],
  payroll: [0, 1e6],
  fixed: [0, 1e6],
  margin: [0, 100],
} as const;
export type GraphTarget = keyof typeof driverBounds;
export const graphTargets = Object.keys(driverBounds) as GraphTarget[];
export const graphInputs = [
  ...graphTargets.map((k) => "driver." + k),
  "previous.cash",
  "previous.earned",
  "previous.receipts",
  "previous.debt",
  "previous.receivable",
  "month",
];
const edge = z
  .object({
    source: z.string().max(40),
    weight: z.number().min(-1000).max(1000),
  })
  .strict();
const node = z
  .object({
    id: z.string().regex(/^n[1-9][0-9]?$/),
    label: z.string().trim().min(1).max(60),
    inputs: z.array(edge).min(1).max(12),
    offset: z.number().min(-1e8).max(1e8),
    min: z.number().min(-1e8).max(1e8),
    max: z.number().min(-1e8).max(1e8),
    target: z.enum(graphTargets as [GraphTarget, ...GraphTarget[]]).optional(),
  })
  .strict();
export const graphSchema = z
  .array(node)
  .max(32)
  .superRefine((nodes, ctx) => {
    const ids = new Set(nodes.map((n) => n.id));
    const targets = nodes.flatMap((n) => (n.target ? [n.target] : []));
    if (ids.size !== nodes.length || new Set(targets).size !== targets.length)
      ctx.addIssue({
        code: "custom",
        message: "Node IDs and output targets must be unique.",
      });
    for (const n of nodes) {
      if (
        n.min > n.max ||
        n.inputs.some(
          (e) => !graphInputs.includes(e.source) && !ids.has(e.source),
        )
      )
        ctx.addIssue({
          code: "custom",
          message: "Check graph sources and bounds.",
        });
    }
    const visiting = new Set<string>(),
      done = new Set<string>();
    function visit(id: string): boolean {
      if (visiting.has(id)) return false;
      if (done.has(id)) return true;
      visiting.add(id);
      const n = nodes.find((n) => n.id === id);
      if (n && n.inputs.some((e) => ids.has(e.source) && !visit(e.source)))
        return false;
      visiting.delete(id);
      done.add(id);
      return true;
    }
    if (nodes.some((n) => !visit(n.id)))
      ctx.addIssue({
        code: "custom",
        message: "Relationships cannot contain cycles.",
      });
  });
export type RelationshipGraph = z.infer<typeof graphSchema>;
export function evaluateGraph(
  graph: RelationshipGraph,
  drivers: Record<GraphTarget, number>,
  previous: Record<
    "cash" | "earned" | "receipts" | "debt" | "receivable",
    number
  >,
  month: number,
) {
  const values: Record<string, number> = { month };
  for (const k of graphTargets) values["driver." + k] = drivers[k];
  for (const [k, v] of Object.entries(previous)) values["previous." + k] = v;
  const outputs = { ...drivers };
  function value(id: string): number {
    if (Object.hasOwn(values, id)) return values[id];
    const n = graph.find((n) => n.id === id);
    if (!n) throw Error("Unknown graph source.");
    const v = Math.max(
      n.min,
      Math.min(
        n.max,
        n.offset +
          n.inputs.reduce((sum, e) => sum + value(e.source) * e.weight, 0),
      ),
    );
    values[id] = v;
    return v;
  }
  for (const n of graph) {
    const v = value(n.id);
    if (n.target) {
      const [lo, hi] = driverBounds[n.target];
      outputs[n.target] = Math.max(lo, Math.min(hi, v));
    }
  }
  return {
    outputs,
    values: Object.fromEntries(graph.map((n) => [n.id, values[n.id]])),
  };
}
