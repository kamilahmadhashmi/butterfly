import Papa from "papaparse";
import { months } from "./engine";
const full =
  "January February March April May June July August September October November December".split(
    " ",
  );
export function tableMonth(s: string) {
  const dayFirst = s
    .trim()
    .match(/^(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])\/((?:19|20)\d{2})$/);
  if (dayFirst) {
    const d = +dayFirst[1],
      m = +dayFirst[2],
      y = +dayFirst[3];
    if (new Date(Date.UTC(y, m - 1, d)).getUTCMonth() !== m - 1)
      throw Error("Invalid calendar date.");
    return m - 1;
  }
  const iso = s
    .trim()
    .match(
      /^(?:19|20)\d{2}[-/](0?[1-9]|1[0-2])(?:[-/](0?[1-9]|[12]\d|3[01]))?$/,
    );
  if (iso) {
    const m = Number(iso[1]) - 1;
    if (
      iso[2] &&
      new Date(
        Date.UTC(Number(s.trim().slice(0, 4)), m, Number(iso[2])),
      ).getUTCMonth() !== m
    )
      throw Error("Invalid calendar date.");
    return m;
  }
  const key = s
    .toLowerCase()
    .trim()
    .replace(/[\s./-]+(?:(?:19|20)?\d{2})$/, "");
  return months.findIndex(
    (m, i) =>
      key === m.toLowerCase() ||
      key === full[i].toLowerCase() ||
      (i === 8 && key === "sept"),
  );
}
const date = tableMonth;
function metric(s: string) {
  const key = s
    .toLowerCase()
    .replace(
      /(?:₹|\binr\b|\brs\b|[()[\].]|\b(?:lakhs?|crores?|rupees?|thousands?)\b|\btotal\b|\bmonthly\b)/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  if (
    /^(?:net |gross |operating )?(?:revenue|sales|receipts|income|cash in|cash inflows?|turnover|collections)$/.test(
      key,
    )
  )
    return "in";
  if (
    /^(?:costs?|expenses?|operating (?:expenses|costs)|opex|payments|cash out|cash outflows?|spend|expenditure)$/.test(
      key,
    )
  )
    return "out";
  return "";
}
function amount(v: string) {
  const n = v
    ?.trim()
    .replace(/^(?:₹|INR|Rs\.?)\s*/i, "")
    .replace(/\s*(?:L|lakhs?|crores?|rupees?|thousands?)$/i, "");
  if (
    !n ||
    !/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?$/.test(n)
  )
    throw Error(
      "Review blank, negative or non-numeric amounts and currency units.",
    );
  return Number(n.replaceAll(",", ""));
}
export function extractTable(raw: string, scale = 1, fiscalStart = 1) {
  if (!Number.isInteger(fiscalStart) || fiscalStart < 1 || fiscalStart > 12)
    throw Error("Choose a fiscal start month.");
  const units = [
    [/\bcrores?\b/i, 100],
    [/\brupees?\b/i, 0.00001],
    [/\bthousands?\b/i, 0.01],
    [/\blakhs?\b|\d\s*L\b/i, 1],
  ] as const;
  if (units.some(([pattern, value]) => pattern.test(raw) && scale !== value))
    throw Error(
      "Choose the source unit that matches the table. Separate mixed units first.",
    );
  const rawLines = raw
    .replaceAll("\u00a0", " ")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  const normalized = [...rawLines];
  const merged = new Map<number, { line: number; column: number }[]>();
  // OCR sometimes places each cell on its own line. Preserve source locations
  // and accept only unambiguous numeric cells.
  if (!/[\t;|]/.test(raw)) {
    const numeric = (s: string) => {
      try {
        amount(s);
        return true;
      } catch {
        return false;
      }
    };
    for (let i = 0; i < normalized.length; i++) {
      if (date(normalized[i]) < 0) continue;
      const next = i + 1;
      if (next >= normalized.length) continue;
      const pair = normalized[next].trim().split(/\s+/);
      if (pair.length === 2 && pair.every(numeric)) {
        merged.set(i + 1, [
          { line: i + 1, column: 1 },
          { line: next + 1, column: 1 },
          { line: next + 1, column: 2 },
        ]);
        normalized[i] += " " + pair.join(" ");
        normalized[next] = "";
      } else if (
        numeric(normalized[next]) &&
        next + 1 < normalized.length &&
        numeric(normalized[next + 1])
      ) {
        merged.set(i + 1, [
          { line: i + 1, column: 1 },
          { line: next + 1, column: 1 },
          { line: next + 2, column: 1 },
        ]);
        normalized[i] +=
          " " + normalized[next].trim() + " " + normalized[next + 1].trim();
        normalized[next] = "";
        normalized[next + 1] = "";
      }
    }
  }
  const lines = normalized.filter((s) => s.trim());
  if (lines.length > 1000) throw Error("Select just the monthly table.");
  const first =
    lines.find(
      (l) =>
        /\b(?:month|date|period|jan(?:uary)?)\b/i.test(l) && /[\t,;|]/.test(l),
    ) ||
    lines.find((l) => /\b(?:month|date|period|jan(?:uary)?)\b/i.test(l)) ||
    lines[0] ||
    "";
  const delim = ["\t", ";", "|", ","].find(
    (d) =>
      first.split(d).length >= 3 &&
      (d !== "," ||
        /^(?:month|date|period|metric|revenue|sales|costs?|expenses?|jan(?:uary)?|\d{4}[-/]|\d{1,2}\/\d{1,2}\/)[^,]*,/i.test(
          first,
        )),
  );
  const rows = lines.map((line) => {
    if (!delim)
      return line
        .trim()
        .replace(/(?:₹|INR|Rs\.?)\s+(?=\d)/gi, "₹")
        .replace(
          /\b(operating|gross|net)\s+(expenses|costs|income|revenue|sales)\b/gi,
          "$2",
        )
        .replace(/total\s+(?=expenses|revenue|costs|income)/gi, "")
        .split(/\s+/);
    const r = Papa.parse<string[]>(line, { delimiter: delim });
    if (r.errors.length)
      throw Error("Check quoted values or pasted delimiters.");
    return r.data[0].map((v) => v.trim());
  });
  if (rawLines.length > 12000) throw Error("Select a document under 12,000 lines.");
  const lineNumbers = normalized.flatMap((line, i) =>
    line.trim() ? [i + 1] : [],
  );
  function cell(row: string[], column: number) {
    const line = lineNumbers[rows.indexOf(row)];
    const original = merged.get(line)?.[column];
    let page: number | undefined;
    for (let i = 0; i < line; i++) {
      const marker = rawLines[i].trim().match(/^\[\[Page (\d+)\]\]$/);
      if (marker) page = Number(marker[1]);
    }
    return {
      line: original?.line ?? line,
      column: original?.column ?? column + 1,
      ...(page && page <= 2000 ? { page } : {}),
    };
  }
  const references = new Map<
    number,
    { income: ReturnType<typeof cell>; cost: ReturnType<typeof cell> }
  >();
  const found = new Map<number, number[]>();
  const years = new Set<string>();
  function track(s: string) {
    const year =
      s.match(/^((?:19|20)\d\d)[/-]/)?.[1] ??
      s.match(/[ ./-]((?:19|20)?\d\d)$/)?.[1];
    if (year) {
      const y = Number(year.length === 2 ? "20" + year : year);
      years.add(String(y - (date(s) < fiscalStart - 1 ? 1 : 0)));
    }
    if (years.size > 1)
      throw Error(
        "Mixed fiscal years. Check the fiscal start and select one twelve-month period.",
      );
  }
  function add(i: number, a: string, b: string) {
    if (found.has(i))
      throw Error(
        "Multiple " + months[i] + " rows. Select one year and one table.",
      );
    found.set(
      i,
      [amount(a), amount(b)].map((n) => Math.round(n * scale * 1e7) / 1e7),
    );
  }
  const wide = rows.filter(
    (row) => row.filter((x) => date(x) >= 0).length >= 10,
  );
  if (wide.length) {
    const head = wide[0],
      idx = head.map(date);
    const pick = (kind: string) => {
      const matches = rows.filter((row) => metric(row[0]) === kind);
      if (matches.length !== 1)
        throw Error("Expected one revenue and one expenses row.");
      return matches[0];
    };
    const a = pick("in"),
      b = pick("out");
    if (wide.length > 1 || idx.filter((i) => i >= 0).length !== 12)
      throw Error("Select a single header with all twelve months.");
    const offset = idx[0] === 0 ? 1 : 0;
    idx.forEach((m, j) => {
      if (m >= 0) {
        track(head[j]);
        add(m, a[j + offset], b[j + offset]);
        references.set(m, {
          income: cell(a, j + offset),
          cost: cell(b, j + offset),
        });
      }
    });
  } else {
    let mi = 0,
      ai = 1,
      bi = 2,
      width = 3;
    for (const row of rows) {
      const m = row.findIndex((s) =>
        /^(month|date|period)(?:\s*(?:19|20)\d\d)?$/i.test(s),
      );
      if (m >= 0) {
        const labels = row.map(metric);
        if (
          ["in", "out"].some((t) => labels.filter((x) => x === t).length !== 1)
        )
          throw Error("Label one revenue column and one expense column.");
        mi = m;
        ai = labels.indexOf("in");
        bi = labels.indexOf("out");
        width = row.length;
        continue;
      }
      const i = date(row[mi] || "");
      if (i < 0) continue;
      track(row[mi]);
      if (row.length !== width)
        throw Error(
          "Check " +
            months[i] +
            " column count. Quote amounts containing commas.",
        );
      add(i, row[ai], row[bi]);
      references.set(i, { income: cell(row, ai), cost: cell(row, bi) });
    }
  }
  const missing = months.filter((_, i) => !found.has(i));
  if (missing.length) throw Error("Missing months · " + missing.join(", "));
  const order = Array.from(
    { length: 12 },
    (_, i) => (fiscalStart - 1 + i) % 12,
  );
  const values = order.map((i) => found.get(i)!);
  const totals = [0, 1].map((j) =>
    values.reduce((sum, row) => sum + row[j], 0),
  );
  return {
    references: order.map((i) => references.get(i)!),
    year: [...years][0],
    values,
    totals,
    csv: order.map((m, i) => [months[m], ...values[i]].join(",")).join("\n"),
    wide: wide.length > 0,
  };
}
