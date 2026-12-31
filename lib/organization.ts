import { z } from "zod";
const id = z.string().regex(/^[a-z][a-z0-9]{0,15}$/);
const resource = z
  .object({
    id,
    name: z.string().trim().min(1).max(50),
    capacity: z.number().min(0).max(1e9),
  })
  .strict();
const department = z
  .object({
    id,
    name: z.string().trim().min(1).max(50),
    share: z.number().min(0).max(100),
    capacity: z.number().min(0).max(1e8),
    fixed: z.number().min(0).max(1e6),
    use: z.record(z.string(), z.number().min(0).max(1000)),
  })
  .strict();
export const organizationSchema = z
  .object({
    resources: z.array(resource).max(16),
    departments: z.array(department).min(1).max(24),
    allocation: z.enum(["Proportional", "Priority", "Fair share"]),
  })
  .strict()
  .superRefine((o, ctx) => {
    const ids = o.resources.map((r) => r.id);
    if (
      new Set(ids).size !== ids.length ||
      new Set(o.departments.map((d) => d.id)).size !== o.departments.length ||
      !o.departments.some((d) => d.share > 0) ||
      o.departments.some((d) =>
        Object.keys(d.use).some((k) => !ids.includes(k)),
      )
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Use unique IDs, positive demand shares and existing resources.",
      });
  });
export type Organization = z.infer<typeof organizationSchema>;
export function allocate(o: Organization, requested: number, ceiling: number) {
  const sum = o.departments.reduce((s, d) => s + d.share, 0);
  const rows = o.departments.map((d) => ({
    id: d.id,
    name: d.name,
    requested: (requested * d.share) / sum,
    fulfilled: 0,
    fixed: d.fixed,
    cap: d.capacity,
    use: d.use,
  }));
  const left = Object.fromEntries(o.resources.map((r) => [r.id, r.capacity]));
  let remaining = ceiling;
  if (o.allocation === "Fair share") {
    // Increase each active department's satisfied fraction together. Freeze
    // departments at their cap or when a resource they use is exhausted.
    let active = rows.filter(d => d.requested > 0 && d.cap > 0);
    let available = Math.max(0, ceiling);
    while (active.length && available > 0) {
      const rate = active.reduce((s, d) => s + d.requested, 0);
      if (!rate) break;
      const capSteps = active.map(d => Math.max(0, d.cap - d.fulfilled) / d.requested);
      const demandSteps = active.map(d => Math.max(0, d.requested - d.fulfilled) / d.requested);
      const resourceSteps = o.resources.map(r => {
        const useRate = active.reduce((s, d) => s + d.requested * (d.use[r.id] ?? 0), 0);
        return useRate > 0 ? left[r.id] / useRate : Infinity;
      });
      const step = Math.max(0, Math.min(available / rate, ...capSteps, ...demandSteps, ...resourceSteps));
      for (const d of active) d.fulfilled += d.requested * step;
      available = Math.max(0, available - rate * step);
      for (const r of o.resources) {
        const used = active.reduce((s, d) => s + d.requested * step * (d.use[r.id] ?? 0), 0);
        left[r.id] = Math.max(0, left[r.id] - used);
      }
      const epsilon = 1e-10;
      const exhausted = o.resources.filter((_, i) => resourceSteps[i] <= step + epsilon);
      const next = active.filter((d, i) =>
        capSteps[i] > step + epsilon && demandSteps[i] > step + epsilon &&
        !exhausted.some(r => (d.use[r.id] ?? 0) > 0));
      if (next.length === active.length) break;
      active = next;
    }
  } else if (o.allocation === "Proportional") {
    const caps = rows.map((r) => Math.min(r.requested, r.cap));
    let ratio = Math.min(1, remaining / (caps.reduce((a, b) => a + b, 0) || 1));
    for (const r of o.resources) {
      const demand = rows.reduce(
        (s, d, i) => s + caps[i] * (d.use[r.id] ?? 0),
        0,
      );
      if (demand > 0) ratio = Math.min(ratio, r.capacity / demand);
    }
    rows.forEach((d, i) => {
      d.fulfilled = caps[i] * Math.max(0, ratio);
    });
  } else {
    for (const d of rows) {
      let amount = Math.min(d.requested, d.cap, remaining);
      for (const r of o.resources)
        if (d.use[r.id] > 0)
          amount = Math.min(amount, left[r.id] / d.use[r.id]);
      d.fulfilled = Math.max(0, amount);
      remaining -= d.fulfilled;
      for (const r of o.resources)
        left[r.id] = Math.max(0, left[r.id] - d.fulfilled * (d.use[r.id] ?? 0));
    }
  }
  const resources = o.resources.map((r) => ({
    id: r.id,
    name: r.name,
    capacity: r.capacity,
    used: rows.reduce((s, d) => s + d.fulfilled * (d.use[r.id] ?? 0), 0),
  }));
  return {
    departments: rows.map(({ id, name, requested, fulfilled, fixed }) => ({
      id,
      name,
      requested,
      fulfilled,
      fixed,
    })),
    resources,
    fulfilled: rows.reduce((s, d) => s + d.fulfilled, 0),
    fixed: rows.reduce((s, d) => s + d.fixed, 0),
  };
}
