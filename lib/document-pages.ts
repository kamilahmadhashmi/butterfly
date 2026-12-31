export function selectedPages(total: number, range = "") {
  if (!Number.isInteger(total) || total < 1 || total > 2000)
    throw Error("PDF must have at most 2,000 pages.");
  const match = range.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if (range.trim() && !match)
    throw Error("Enter a page or range such as 52-54.");
  const first = match ? +match[1] : 1,
    last = match ? +(match[2] ?? match[1]) : total;
  if (first < 1 || last > total || last < first || last - first + 1 > 20)
    throw Error("Select up to 20 pages within the PDF, such as 52-54.");
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}
