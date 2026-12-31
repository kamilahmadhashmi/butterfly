import { projectBranch, projectionSchema, type Projection } from "./projection";

export function projectionCsv(s: Projection, index: number) {
  const rows = projectBranch(s, index);
  const escape = (v: string | number) => {
    let text = String(v);
    if (typeof v === "string" && /^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return [
    [
      "Month",
      "Opening cash",
      "Demand",
      "Fulfilled",
      "Earned",
      "Receipts",
      "Costs",
      "Borrowed",
      "Principal",
      "Interest",
      "Closing cash",
      "Debt",
      "Receivables",
      "Constraints",
    ],
    ...rows.map((r) => [
      r.month,
      r.opening,
      r.requested,
      r.fulfilled,
      r.earned,
      r.receipts,
      r.cost,
      r.borrowed,
      r.principal,
      r.interest,
      r.cash,
      r.debt,
      r.receivable,
      r.bottlenecks.join("; "),
    ]),
  ]
    .map((row) => row.map(escape).join(","))
    .join("\r\n");
}

export async function projectionFingerprint(s: Projection, index: number) {
  const data = JSON.stringify({
    model: "butterfly-projection-1",
    index,
    snapshot: projectionSchema.parse(s),
  });
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(data),
  );
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
