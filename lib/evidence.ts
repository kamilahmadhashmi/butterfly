import { months, type Ledger } from "./engine";
import {
  run,
  assess,
  fileSchema,
  type Experiment,
  type Policy,
} from "./worlds";
export const version = "butterfly-2.0";
export function mergeExperiments(
  base: Experiment,
  mine: Experiment,
  theirs: Experiment,
) {
  const eq = (a: unknown, b: unknown) => canonical(a) === canonical(b);
  function combine(a: any, b: any, c: any, path: string): unknown {
    if (eq(a, b)) return c;
    if (eq(a, c) || eq(b, c)) return b;
    if (
      path === "branches" &&
      [a, b, c].every(Array.isArray) &&
      a.length === b.length &&
      a.length === c.length
    ) {
      return a.map((v: any, i: number) => {
        if (
          v.parent !== b[i].parent ||
          v.parent !== c[i].parent ||
          v.forkMonth !== b[i].forkMonth ||
          v.forkMonth !== c[i].forkMonth
        )
          throw Error("Branch ancestry changed");
        return combine(v, b[i], c[i], "Branch " + (i + 1));
      });
    }
    if (
      path !== "ledger" &&
      [a, b, c].every((v) => v && typeof v === "object" && !Array.isArray(v))
    ) {
      return Object.fromEntries(
        [...new Set([...Object.keys(a), ...Object.keys(b), ...Object.keys(c)])]
          .map((k) => [
            k,
            combine(a[k], b[k], c[k], path ? path + " / " + k : k),
          ])
          .filter(([, v]) => v !== undefined),
      );
    }
    throw Error("Conflict in " + path);
  }
  if (
    (!eq(base.ledger, mine.ledger) || !eq(base.ledger, theirs.ledger)) &&
    !eq(mine, theirs)
  )
    throw Error("Different source ledgers");
  return fileSchema.parse(combine(base, mine, theirs, ""));
}
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  if (v && typeof v === "object")
    return (
      "{" +
      Object.entries(v)
        .filter(([, e]) => e !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, e]) => JSON.stringify(k) + ":" + canonical(e))
        .join(",") +
      "}"
    );
  return JSON.stringify(v);
}
export async function fingerprint(x: Experiment, index: number) {
  const bytes = new TextEncoder().encode(
    canonical({
      version,
      index,
      experiment: fileSchema.parse(x),
      trials: 1000,
    }),
  );
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function report(x: Experiment, index: number) {
  const p = x.branches[index].p;
  const { alive, median, low, high, wins, diff } = assess(x.ledger, p, x.seed);
  return {
    version,
    index,
    experiment: fileSchema.parse(x),
    trials: 1000,
    created: new Date().toISOString(),
    fingerprint: await fingerprint(x, index),
    results: {
      alive,
      median,
      low,
      high,
      wins,
      diff,
      monthly: run(x.ledger, p),
    },
  };
}
export async function verify(input: unknown) {
  const v = input as Awaited<ReturnType<typeof report>>;
  if (v.version !== version || v.trials !== 1000 || !Number.isInteger(v.index))
    throw Error();
  const experiment = fileSchema.parse(v.experiment);
  const replay = await report(experiment, v.index);
  if (
    v.fingerprint !== replay.fingerprint ||
    canonical(replay.results) !== canonical(v.results)
  )
    throw Error();
  return replay;
}
export function fragility(l: Ledger, p: Policy) {
  const baseline = run(l, p)[11].cash;
  const probes: [string, Partial<Policy>][] = [
    ["Payroll +15 pts", { salary: Math.min(100, p.salary + 15) }],
    ["Collections +1 mo", { lag: Math.min(6, p.lag + 1) }],
    ["Acquisition cost +20%", { cac: Math.min(5, p.cac * 1.2) }],
    ["Churn +3 pts", { churn: Math.min(25, p.churn + 3) }],
    ["Elasticity +0.5", { elasticity: Math.min(3, p.elasticity + 0.5) }],
    ["Revenue penalty +₹2L", { loss: Math.min(18, p.loss + 2) }],
    ["Later launch", { launch: Math.min(9, p.launch + 1) }],
    ["Price −5 pts", { price: Math.max(-30, p.price - 5) }],
    ["Financing −20%", { fund: Math.round(p.fund * 0.8) }],
    ["No contractors", { contract: 0 }],
  ];
  return probes
    .map(([name, patch]) => {
      const q = { ...p, ...patch };
      const path = run(l, q);
      return {
        name,
        q,
        gap: path[11].cash - baseline,
        failed: path.find((r) => r.cash <= 0)?.month,
      };
    })
    .filter((r) => canonical(r.q) !== canonical(p))
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
}
export function narrative(text: string) {
  const facts: {
    label: string;
    month: string;
    evidence: string;
    value: string;
  }[] = [];
  for (const line of text.split(/[;\n]|(?<=[.!?])\s+/)) {
    const matches = [
      ...line.matchAll(
        /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/gi,
      ),
    ];
    const month =
      matches.length === 1
        ? months.find((m) => m.toLowerCase() === matches[0][1].toLowerCase())!
        : "Check date";
    for (const [label, re] of [
      [
        "Opening cash",
        /(?:started|opening|began)[^\d]{0,30}([\d,.]+)\s*(crore|lakh|cr\b|l\b|rupees)?/i,
      ],
      [
        "Hiring",
        /hir(?:e|ed|ing)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven)\b/i,
      ],
      [
        "Funding",
        /(?:raised|funding|investment)[^\d]{0,16}([\d,.]+)\s*(crore|lakh|cr\b|l\b|rupees)?/i,
      ],
      [
        "Spending",
        /(?:spent|costs|expenses|expenditure)[^\d]{0,16}([\d,.]+)\s*(crore|lakh|cr\b|l\b|rupees)?/i,
      ],
      ["Customer loss", /(?:lost|loss of).{0,30}customer/i],
      ["Campaign", /marketing|advertising/i],
      ["Launch", /launch|released/i],
    ] as const) {
      const m = line.match(re);
      if (!m) continue;
      let value = "Review";
      if (m[1]) {
        if (label === "Hiring") value = m[1];
        else if (m[2]) {
          const n = Number(m[1].replace(/,/g, "").replace(/\.$/, ""));
          value = Number.isFinite(n)
            ? String(
                n *
                  (/^cr/i.test(m[2]) ? 100 : /rupee/i.test(m[2]) ? 0.00001 : 1),
              ) + " L"
            : "Review";
        } else value = m[1] + " · check units";
      }
      facts.push({ label, month, value, evidence: line.trim().slice(0, 320) });
    }
  }
  return facts.slice(0, 40);
}
