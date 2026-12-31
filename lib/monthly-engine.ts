// Shared cash settlement for historical decisions and forward scenarios.
export type CashPosting = {
  receipts: number;
  costs: number;
  borrowed: number;
  principal: number;
};
export function settleMonth(
  opening: number,
  p: CashPosting,
  round: (n: number) => number = (n) => n,
) {
  const closing = round(
    opening + (p.receipts - p.costs + (p.borrowed - p.principal)),
  );
  return { opening, ...p, closing };
}
// Both the legacy decision adapter and the forward model post into this runner.
export function runMonths<T>(
  opening: number,
  count: number,
  step: (
    month: number,
    opening: number,
  ) => { posting: CashPosting; details: T },
  round: (n: number) => number = (n) => n,
) {
  let cash = opening;
  return Array.from({ length: count }, (_, i) => {
    const entry = step(i, cash);
    const settled = settleMonth(cash, entry.posting, round);
    cash = settled.closing;
    return { ...entry.details, opening: settled.opening, cash };
  });
}
