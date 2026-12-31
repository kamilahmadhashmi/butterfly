import { z } from "zod";
import { ledgerSchema } from "./engine";

export const snapshotSchema = z
  .object({
    version: z.literal(1),
    capturedAt: z.string().datetime({ offset: true }),
    ledger: ledgerSchema,
  })
  .strict();

export function readSnapshot(raw: unknown, now = Date.now()) {
  const versioned = snapshotSchema.safeParse(raw);
  if (versioned.success) {
    const time = Date.parse(versioned.data.capturedAt);
    if (time > now + 5 * 60_000)
      throw Error("Snapshot timestamp is in the future.");
    return {
      ledger: versioned.data.ledger,
      capturedAt: versioned.data.capturedAt,
      stale: now - time > 24 * 60 * 60_000,
    };
  }
  const ledger = ledgerSchema.parse(raw);
  return { ledger, capturedAt: undefined, stale: false };
}
