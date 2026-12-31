export const calendarMonths =
  "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const fullNames =
  "January February March April May June July August September October November December".split(
    " ",
  );
// The year identifies the calendar year in which the fiscal period starts.
export function fiscalMonth(year: number, start: number, index: number) {
  const n = year * 12 + start - 1 + index;
  const y = Math.floor(n / 12);
  const m = ((n % 12) + 12) % 12;
  return {
    year: y,
    month: m + 1,
    label: calendarMonths[m],
    iso: String(y).padStart(4, "0") + "-" + String(m + 1).padStart(2, "0"),
  };
}
export function fiscalLabel(year: number, start: number, index: number) {
  return fiscalMonth(year, start, index).label;
}
export function fiscalPeriods(l: { year?: number; fiscalStart?: number }) {
  return Array.from(
    { length: 12 },
    (_, i) => fiscalMonth(l.year ?? 2026, l.fiscalStart ?? 1, i).label,
  );
}
export function fiscalName(l: { fiscalStart?: number }, index: number) {
  return fullNames[((l.fiscalStart ?? 1) - 1 + index) % 12];
}
