import { z } from "zod";
import { graphSchema } from "./relationship-graph";
import { organizationSchema } from "./organization";

const amount = z.number().min(0).max(1e6);
const percent = z.number().min(0).max(100);
const count = (max: number) => z.number().int().min(0).max(max);
export const relationships = {
  demand: {
    label: "Price → requested sales",
    unit: "% price change to reference-price volume",
  },
  product: {
    label: "Staff → product capacity",
    unit: "₹ lakh of capacity per staff member",
  },
  procurement: {
    label: "Procurement → fulfilled volume",
    unit: "₹ lakh at reference price",
  },
  delivery: {
    label: "Delivery → fulfilled volume",
    unit: "₹ lakh at reference price",
  },
  collection: {
    label: "Earned sales → cash receipts",
    unit: "₹ lakh after collection delay",
  },
} as const;
const evidenceNote = z
  .object({
    basis: z.enum(["Assumed", "Estimated", "Study"]),
    confidence: z.enum(["Low", "Medium", "High"]),
    source: z.string().trim().max(300),
    reason: z.string().trim().max(300),
  })
  .strict()
  .refine(
    (v) => v.basis === "Assumed" || v.source.length > 0,
    "Estimated and study links need a source reference.",
  );
const note = () => ({
  basis: "Assumed" as const,
  confidence: "Low" as const,
  source: "",
  reason: "",
});
export const relationshipEvidenceSchema = z
  .object({
    demand: evidenceNote,
    product: evidenceNote,
    procurement: evidenceNote,
    delivery: evidenceNote,
    collection: evidenceNote,
  })
  .strict();
export type RelationshipEvidence = z.infer<typeof relationshipEvidenceSchema>;
export const defaultEvidence = () => ({
  demand: note(),
  product: note(),
  procurement: note(),
  delivery: note(),
  collection: note(),
});
export const driversSchema = z
  .object({
    growth: z.number().min(-10).max(10),
    price: z.number().min(-50).max(100),
    elasticity: z.number().min(0).max(5),
    capacity: amount,
    supplyCapacity: z.number().min(0).max(1e8).default(1e8),
    supply: percent.default(100),
    deliveryCapacity: z.number().min(0).max(1e8).default(1e8),
    staff: count(100),
    staffCapacity: amount,
    ramp: z.number().int().min(1).max(12),
    payroll: amount,
    fixed: amount,
    margin: percent,
    lag: count(12),
    seasonality: z.array(z.number().min(0).max(3)).length(12),
    borrow: amount,
    borrowMonth: count(59),
    apr: z.number().min(0).max(40),
    term: z.number().int().min(1).max(60),
  })
  .strict();
export type Drivers = z.infer<typeof driversSchema>;
export type Industry = "Software" | "Distribution" | "Services";
// Illustrative starting assumptions. Applying a template leaves financing and fixed costs unchanged.
export function templateDrivers(
  d: Drivers,
  industry: Industry,
  demand: number,
): Drivers {
  const volume = Math.max(0, Math.min(1e6, demand));
  const common = {
    ...d,
    price: 0,
    capacity: Math.min(1e6, volume * 1.2),
    supplyCapacity: volume * 1.25,
    deliveryCapacity: volume * 1.25,
    supply: 100,
  };
  if (industry === "Software")
    return driversSchema.parse({
      ...common,
      margin: 75,
      lag: 0,
      ramp: 4,
      elasticity: 1,
    });
  if (industry === "Distribution")
    return driversSchema.parse({
      ...common,
      margin: 25,
      lag: 1,
      ramp: 2,
      elasticity: 1.5,
      supply: 90,
    });
  return driversSchema.parse({
    ...common,
    margin: 55,
    lag: 1,
    ramp: 3,
    elasticity: 0.8,
    deliveryCapacity: volume * 1.05,
  });
}
const branchSchema = z
  .object({
    name: z.string().trim().min(1).max(54),
    parent: count(11),
    fork: count(59),
    drivers: driversSchema,
  })
  .strict();
export const projectionSchema = z
  .object({
    version: z.literal(1),
    name: z.string().trim().min(1).max(60),
    start: z.string().regex(/^(19|20|21)\d\d-(0[1-9]|1[0-2])$/),
    months: z.number().int().min(1).max(60),
    opening: z.number().min(-1e8).max(1e8),
    demand: amount,
    receivables: z.array(amount).length(12),
    existingDebt: amount,
    existingPrincipal: amount,
    existingApr: z.number().min(0).max(40),
    evidence: relationshipEvidenceSchema.default(defaultEvidence),
    graph: graphSchema.optional(),
    organization: organizationSchema.optional(),
    branches: z.array(branchSchema).min(1).max(12),
  })
  .strict()
  .refine(
    (s) =>
      s.branches.every(
        (b, i) =>
          b.fork < s.months &&
          (i === 0
            ? b.parent === 0 && b.fork === 0
            : b.parent < i && b.fork >= s.branches[b.parent].fork),
      ),
    "Branch ancestry and dates must be valid.",
  );
export type Projection = z.infer<typeof projectionSchema>;
