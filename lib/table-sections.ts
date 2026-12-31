import Papa from "papaparse";
import { tableMonth } from "./tables";

export type TableSection = { start: number; end: number; header?: number };

// Keep line and page positions intact when isolating a table for review.
export function selectTableLines(raw: string, section: TableSection) {
  const lines = raw.split(/\r?\n/);
  if (!Number.isInteger(section.start) || !Number.isInteger(section.end) ||
      section.start < 1 || section.end < section.start || section.end > lines.length ||
      (section.header !== undefined && (!Number.isInteger(section.header) ||
        section.header < 1 || section.header > lines.length)))
    throw Error("Choose valid source line numbers.");
  return lines.map((line, i) =>
    (i + 1 >= section.start && i + 1 <= section.end) ||
    i + 1 === section.header || /^\s*\[\[Page \d+\]\]\s*$/.test(line)
      ? line : "").join("\n");
}

// Suggestions are conservative and never replace the user's selection automatically.
export function suggestTableSections(raw: string): TableSection[] {
  const lines = raw.split(/\r?\n/);
  if (lines.length > 12000) return [];
  const result: TableSection[] = [];
  let header: number | undefined, firstHeader: number | undefined, monthColumn = 0;
  let start = 0, end = 0;
  let seen = new Set<number>();
  function finish() {
    if (seen.size === 12 && result.length < 30)
      result.push({ start, end, ...(firstHeader ? { header: firstHeader } : {}) });
    seen = new Set();
    start = end = 0;
    firstHeader = undefined;
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || /^\[\[Page \d+\]\]$/.test(line)) continue;
    const delimiter = ["\t", ";", "|", ","].find(d => line.includes(d));
    const cells = delimiter
      ? (Papa.parse<string[]>(line, { delimiter }).data[0] ?? []).map(s => s.trim())
      : line.split(/\s+/);
    const h = cells.findIndex(s => /^(month|date|period)(?:\s*(?:19|20)\d\d)?$/i.test(s));
    if (h >= 0) {
      // Repeated page headers can occur inside a table.
      if (seen.size === 12) finish();
      header = i + 1;
      monthColumn = h;
      continue;
    }
    let month = -1;
    try { month = tableMonth(cells[monthColumn] ?? ""); } catch { continue; }
    if (month < 0) continue;
    if (seen.has(month)) finish();
    if (!start) { start = i + 1; firstHeader = header; }
    end = i + 1;
    seen.add(month);
  }
  finish();
  return result;
}
