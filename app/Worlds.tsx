import { useState, useMemo, useEffect, useRef } from "react";
import Studio from "./Studio";
import {
  Advanced,
  Drivers,
  Stress,
  Evidence,
  Goals,
  Notes,
} from "./AnalysisTools";
const Universe = dynamic(() => import("./Universe"), {
  ssr: false,
  loading: () => <p>Mapping timelines…</p>,
});
import dynamic from "next/dynamic";
const Cinema = dynamic(() => import("./Cinema"), {
  ssr: false,
  loading: () => <p role="status">Preparing replay…</p>,
});
import Operations from "./Operations";
import Calibration from "./Calibration";
import Versions from "./Versions";
import LocalChat from "./LocalChat";
import NovaChat from "./NovaChat";
import { CompareAll, HistoryRisk, ReviewLedger } from "./Frontier";
import { scoreboard, replayRisk } from "../lib/frontier";
import { fiscalPeriods, fiscalName } from "../lib/calendar";
function Counter({ value }: { value: string }) {
  const [display, put] = useState(value),
    last = useRef(value);
  useEffect(() => {
    const amount = (s: string) =>
      Number(s.replace(/−/g, "-").replace(/[^0-9.-]/g, ""));
    const a = amount(last.current),
      b = amount(value);
    last.current = value;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || a === b) {
      put(value);
      return;
    }
    let frame = 0;
    const t = performance.now();
    function tick(now: number) {
      const u = Math.max(0, Math.min(1, (now - t) / 330)),
        n = b + (a - b) * (1 - u) ** 3;
      put(u === 1 ? value : value.includes("₹") ? money(n) : n.toFixed(1));
      if (u < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <strong aria-label={value}>{display}</strong>;
}
import { reconstruct, compare } from "../lib/worlds";
function Fan({ bands, trails, months }: { bands: number[][]; trails: number[][]; months: string[] }) {
  const lo = Math.min(0, ...bands.flat(), ...trails.flat()),
    hi = Math.max(1, ...bands.flat(), ...trails.flat());
  const y = (v: number) => 185 - (164 * (v - lo)) / (hi - lo);
  const points = (series: number[]) =>
    series.map((v, i) => [35 + i * 61, y(v)].join(","));
  return (
    <figure className="fan" style={{ margin: 0 }}>
      <svg
        role="img"
        aria-label="Monthly closing cash with 50 example trajectories and central 90 percent interval"
        viewBox="0 0 740 220"
        width="100%"
      >
        <path
          d={"M35 " + y(0) + "h671"}
          stroke="#f68ba9"
          strokeDasharray="4 6"
        />
        {trails.map((v, i) => (
          <polyline
            className="trail"
            key={i}
            points={points(v).join(" ")}
            fill="none"
            stroke="#bd96ff"
            opacity=".16"
          />
        ))}
        <polygon
          points={[
            ...points(bands.map((v) => v[0])),
            ...points(bands.map((v) => v[2])).reverse(),
          ].join(" ")}
          fill="#ad88ff"
          opacity=".32"
        />
        <polyline
          className="trail"
          points={points(bands.map((v) => v[1])).join(" ")}
          fill="none"
          stroke="#6aead1"
          strokeWidth="3"
        />
        {months.map((m, i) => (
          <text
            key={m}
            x={35 + i * 61}
            y="210"
            textAnchor="middle"
            fill="#ddd3f5"
          >
            {m}
          </text>
        ))}
      </svg>
      <figcaption>
        50 sample paths · Violet P5–P95 · Mint median · Dashed zero cash
      </figcaption>
    </figure>
  );
}
import {
  money,
  delta,
  describe,
  simulate,
  base,
  type Ledger,
  type Plan,
} from "../lib/engine";
import {
  initial,
  run,
  assess,
  rank,
  shocks,
  propose,
  cases,
  fileSchema,
  type Experiment,
  type Policy,
} from "../lib/worlds";
import Room from "./Room";
import "./world.css";
const colors = ["#bc9aff", "#67ead1", "#ffbc83", "#8abaff", "#f487ab"];
const sections = [
  "Multiverse",
  "Domino effect",
  "Stress & regret",
  "Investigator",
  "Dossier",
  "Review room",
  "Operations",
  "Branch goals",
];
const key = "butterfly-worlds-v1";
function create(
  ledger: Ledger,
  p: Plan,
  saved: { title: string; p: Plan }[] = [],
): Experiment {
  return {
    version: 1,
    seed: 42,
    ledger,
    branches: [
      { name: "First alternative", parent: 0, p: initial(p) },
      ...saved
        .slice(0, 24)
        .map((b) => ({ name: b.title, parent: 0, p: initial(b.p) })),
    ],
  };
}
function download(data: Experiment) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = "Butterfly-experiment.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export default function Worlds({
  ledger,
  plan,
  saved,
}: {
  ledger: Ledger;
  plan: Plan;
  saved: { title: string; p: Plan }[];
}) {
  const [unit, setUnit] = useState(1);
  const [story, record] = useState(""),
    [draft, review] = useState<Ledger>();
  const [movie, screen] = useState(false);
  const [x, put] = useState(() => create(ledger, plan, saved)),
    [idx, pick] = useState(0),
    [tab, view] = useState(0),
    [m, seek] = useState(11),
    [play, start] = useState(false),
    [direction, reverse] = useState(1),
    [focus, inspect] = useState(false),
    [removed, remember] = useState<Experiment>(),
    [loaded, ready] = useState(false),
    [msg, say] = useState(""),
    [line, type] = useState(""),
    [preview, offer] = useState<Policy>(),
    [node, select] = useState(0),
    [chat, tell] = useState<string[]>([]),
    [zoom, scale] = useState(1);
  const [spatial, mode] = useState(false);
  type Entry = { x: Experiment; idx: number };
  const past = useRef<Entry[]>([]),
    future = useRef<Entry[]>([]);
  function store(next: Experiment) {
    past.current = [...past.current.slice(-59), { x, idx }];
    future.current = [];
    put(next);
  }
  function travel(back: boolean) {
    const from = back ? past : future,
      to = back ? future : past;
    const next = from.current.pop();
    if (!next) return;
    to.current.push({ x, idx });
    put(next.x);
    switchTo(next.idx);
    remember(undefined);
    start(false);
  }
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) put(fileSchema.parse(JSON.parse(raw)));
    } catch {
      say("Saved lab could not be restored.");
    }
    ready(true);
  }, []);
  useEffect(() => {
    if (loaded)
      try {
        localStorage.setItem(key, JSON.stringify(x));
      } catch {
        say("Export this experiment to preserve changes.");
      }
  }, [x, loaded]);
  useEffect(() => {
    if (!play) return;
    if (tab !== 0 || (direction < 0 && m === 0)) {
      start(false);
      return;
    }
    const timer = setInterval(
      () => {
        if (!document.hidden) seek((i) => (i + direction + 12) % 12);
      },
      direction < 0 ? 390 : 950,
    );
    return () => clearInterval(timer);
  }, [play, direction, tab, m]);
  const { ledger: l, branches } = x,
    b = branches[idx],
    p = b.p;
  const months = fiscalPeriods(l);
  const closingMonth = fiscalName(l,11);
  const paths = useMemo(() => branches.map((a) => run(l, a.p)), [branches, l]),
    path = paths[idx],
    r = path[m],
    end = path[11],
    history = simulate(base, l);
  const reference = run(l, {
    ...initial(),
    events: p.events,
    accounts: p.accounts,
    churn: p.churn,
    cac: p.cac,
    shock: p.shock,
    severity: p.severity,
    at: p.at,
  });
  const change = (patch: Partial<Policy>) => {
    tell([]);
    const next = { ...p, ...patch };
    if (next.launch === 7 && (next.start !== 5 || next.hires < 8)) {
      next.launch = 8;
      say(months[7] + " launch requires eight " + months[5] + " hires. Moved to " + months[8] + ".");
    }
    store({
      ...x,
      branches: branches.map((a, i) => (i === idx ? { ...a, p: next } : a)),
    });
    offer(undefined);
  };
  function switchTo(i: number) {
    pick(i);
    offer(undefined);
    tell([]);
    type("");
    say("");
  }
  function fork(q = p, name = "Branch " + (branches.length + 1)) {
    if (branches.length >= 25) {
      say("25 branches reached. Export this experiment first.");
      return;
    }
    store({
      ...x,
      branches: [...branches, { name, parent: idx, p: q, forkMonth: m }],
    });
    switchTo(branches.length);
    view(0);
  }
  function restore(next: Experiment) {
    if (
      confirm(
        "Replace this local lab? Export first to keep a copy. Your original simulator stays unchanged.",
      )
    ) {
      store(next);
      switchTo(0);
      view(0);
      start(false);
      seek(11);
      remember(undefined);
      return true;
    }
    return false;
  }
  const analysis = useMemo(
    () =>
      tab === 2 || tab === 4
        ? {
            ...assess(l, p, x.seed),
            ...rank(l, p),
            rows: compare(l, p, branches),
          }
        : null,
    [tab, l, p, x.seed, branches],
  );
  const visible = branches
    .map((_, i) => i)
    .filter((i) => i === idx || i === b.parent || i < 3);
  const vals = [history, ...visible.map((i) => paths[i])].flatMap((a) =>
      a.map((v) => v.cash),
    ),
    min = Math.min(0, ...vals),
    max = Math.max(1, ...vals);
  const X = (i: number) => 55 + i * 67,
    Y = (v: number) => 20 + ((max - v) / (max - min)) * 205;
  const total = (field: "income" | "cost" | "funding") =>
    path.reduce((s, v) => s + v[field], 0);
  const diff = end.cash - history[11].cash;
  const effects = [
    ["Opening", l.opening],
    ["Receipts", total("income")],
    ["Payments", -total("cost")],
    ["Funding", total("funding")],
    ["Closing", end.cash],
  ] as const;
  const metrics = [
    [closingMonth + " cash", money(end.cash)],
    ["vs. history", delta(diff)],
    ["Customers", end.users.toFixed(1)],
    ["Net burn", money(end.burn)],
  ];
  const graph = [
    [
      "Hiring",
      p.hires + " hires",
      "New hires affect payroll immediately. Capacity ramps over four months.",
    ],
    [
      "Delivery",
      r.work.toFixed(0) + "%",
      "Progress adds eight to twelve points per month from June. It is a diagnostic, not a launch constraint.",
    ],
    [
      "Acquisition",
      r.adds.toFixed(1),
      "Baseline additions equal monthly sales divided by four times acquisition cost. Expansion has a one-month lag. Price elasticity and competitors affect demand.",
    ],
    [
      "Customers",
      r.users.toFixed(1),
      "Prior active accounts after churn, plus additions, adjusted for any customer loss. Retention reduces churn.",
    ],
    [
      "Sales",
      money(r.income),
      "Modeled receipts scale with cohort size and price. Recessions and outages reduce collections.",
    ],
    [
      "Cash",
      money(r.cash),
      "Prior balance plus receipts and funding, less operating costs. Negative balances assume bridge financing to keep simulating.",
    ],
  ];
  const worker = useRef<Worker | null>(null);
  const [thinking, think] = useState(false);
  useEffect(() => {
    think(false);
    return () => {
      worker.current?.terminate();
      worker.current = null;
    };
  }, [p, m, l, tab]);
  function semantic() {
    const groups = [
      [
        "which strategy is most resilient",
        "which alternative performs best across shocks",
        "how robust are my options",
      ],
      [
        "what could make this fail",
        "what invalidates this conclusion",
        "weakest assumptions in this forecast",
      ],
      [
        "how much does recruitment matter",
        "what is the effect of adding engineers",
        "how much did hiring cost",
      ],
      [
        "why did cash run out",
        "explain the cash flow",
        "how long can the business survive",
      ],
      [
        "explain the difference from history",
        "show the calculation behind this difference",
        "what changed compared to baseline",
      ],
      [
        "how many customers churned",
        "what happened to subscribers",
        "are we retaining users",
      ],
    ];
    const w = worker.current ?? new Worker("/intent.js", { type: "module" });
    worker.current = w;
    think(true);
    w.onerror = () => {
      think(false);
      say("MiniLM unavailable. Use Investigate for direct calculations.");
    };
    w.onmessage = ({ data }) => {
      think(false);
      const leader = compare(l, p, branches)[0];
      const weakest = shocks
        .map((shock) => ({ shock, value: run(l, { ...p, shock })[11].cash }))
        .sort((a, b) => a.value - b.value)[0];
      const historyTotal = (k: "income" | "cost") =>
        history.reduce((s, r) => s + r[k], 0);
      const answers = [
        "Lowest worst-case regret: " +
          leader.name +
          " · " +
          money(leader.max) +
          ". Stayed positive in " +
          leader.safe +
          " of six environments. See Stress & regret for standardized assumptions.",
        "Lowest closing cash: " +
          money(weakest.value) +
          " with " +
          weakest.shock +
          ". Severity is assumed at " +
          p.severity +
          "%. Test alternatives before relying on this result.",
        "Returning to eleven " + months[5] + " hires changes " + closingMonth + " cash by " +
          delta(run(l, { ...p, hires: 11, start: 5 })[11].cash - end.cash) +
          " including payroll and modeled delivery impact.",
        "Opening " +
          money(l.opening) +
          " + receipts " +
          money(total("income")) +
          " + funding " +
          money(total("funding")) +
          " − expenses " +
          money(total("cost")) +
          " = " +
          money(end.cash) +
          ". " +
          (path.find((r) => r.cash <= 0)?.month ?? "No month") +
          " reached zero or below.",
        "Receipts " +
          delta(total("income") - historyTotal("income")) +
          " · expense savings " +
          delta(historyTotal("cost") - total("cost")) +
          " · financing " +
          delta(total("funding")) +
          " · total " +
          delta(diff) +
          ".",
        months[m] +
          " · " +
          r.users.toFixed(1) +
          " modeled customers, " +
          (100 * r.attrition).toFixed(1) +
          "% churn and " +
          r.adds.toFixed(1) +
          " additions.",
      ];
      tell([
        ...chat.slice(-8),
        line,
        answers[data.id]
          ? "MiniLM match · " + answers[data.id]
          : "No confident match. Try asking about resilience, cash, customers or hiring.",
      ]);
      type("");
    };
    w.postMessage({ question: line, groups });
  }
  function ask() {
    if (thinking) return;
    let a = "";
    try {
      if (
        /\b(raise|hire |price |marketing |retention |expansion |borrow|loan|collections?|lag|outsource|contractors?|pay |salary|save|cut costs by)\s*[^?]*\d/i.test(
          line,
        ) ||
        shocks
          .slice(1)
          .some((s) => line.toLowerCase().includes(s.toLowerCase()))
      ) {
        const q = propose(line, p, l.fiscalStart);
        offer(q);
        a =
          summary(q) +
          " → " +
          money(run(l, q)[11].cash) +
          " in " + closingMonth + ". Verify the proposed values before branching.";
      } else if (
        /resilien|safest|best branch|compare (all )?branches/i.test(line)
      ) {
        const best = scoreboard(x).sort((a, b) => b.low - a.low)[0];
        a =
          best.name +
          " has the highest minimum month-end balance, " +
          money(best.low) +
          " in " +
          months[best.month] +
          ". " + closingMonth + " cash is " +
          money(best.cash) +
          " with " +
          money(best.debt) +
          " outstanding. Compared " +
          x.branches.length +
          " saved branch(es) under their own assumptions.";
      } else if (
        /difference|explain the gap|show the calculation/i.test(line)
      ) {
        const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
        const receipts = total("income") - sum(l.income),
          saved = sum(l.cost) - total("cost"),
          funds = total("funding");
        a =
          closingMonth + " cash change versus the ledger: " +
          money(receipts + saved + funds) +
          ". Add the change in receipts (" +
          money(receipts) +
          "), cost savings (" +
          money(saved) +
          ") and net financing (" +
          money(funds) +
          "). Opening cash is unchanged. This is an accounting breakdown, not proof of causation.";
      } else if (/historical risk|ledger stress/i.test(line)) {
        const risk = replayRisk(l, p, x.seed);
        a =
          risk.safe +
          " of 500 paired ledger trials stayed positive. " + closingMonth + " cash ranged from " +
          money(risk.low) +
          " at P10 to " +
          money(risk.high) +
          " at P90. Only eleven paired monthly changes inform this sensitivity test.";
      } else if (/risk|stress|fragile|assumption/i.test(line)) {
        const worst = shocks
          .map((shock) => ({ shock, v: run(l, { ...p, shock })[11].cash }))
          .sort((a, b) => a.v - b.v)[0];
        a =
          "At " +
          p.severity +
          "% severity from " +
          months[p.at] +
          ", the lowest tested closing cash is " +
          money(worst.v) +
          " under " +
          worst.shock +
          ". Test the assumed customer response by changing elasticity.";
      } else if (/hire|payroll|staff/i.test(line))
        a =
          "With the historical hiring schedule and other controls held fixed, " + closingMonth + " cash would be " +
          money(run(l, { ...p, hires: 11, start: 5 })[11].cash) +
          ". Your branch ends at " +
          money(end.cash) +
          ".";
      else if (/customer|churn/i.test(line))
        a =
          months[m] +
          " has " +
          r.users.toFixed(1) +
          " modeled accounts after " +
          (100 * r.attrition).toFixed(1) +
          "% churn and " +
          r.adds.toFixed(1) +
          " additions.";
      else if (/runway|cash|why|survive|burn|compare/i.test(line))
        a =
          "Receipts " +
          money(total("income")) +
          ", expenses " +
          money(total("cost")) +
          " and financing " +
          money(total("funding")) +
          " leave " +
          money(end.cash) +
          ". " +
          (end.cash <= 0
            ? "Cash is depleted."
            : end.burn > 0
              ? (end.cash / end.burn).toFixed(1) + " months at " + closingMonth + " burn."
              : "No net " + closingMonth + " burn.");
      else
        a =
          "Try asking about hiring, cash, churn or risk, or propose a change.";
    } catch (e) {
      a = (e as Error).message;
    }
    tell([...chat.slice(-8), line, a]);
    type("");
  }
  function summary(q: Policy) {
    return (
      describe(q) +
      " · price " +
      q.price +
      "% · funding " +
      money(q.fund) +
      " · retention " +
      money(q.retain) +
      " · expansion " +
      money(q.market) +
      " · loan " +
      money(q.loan) +
      " at " +
      q.apr +
      "% / " +
      q.term +
      " months · contractors " +
      q.contract +
      " · pay " +
      q.salary +
      "% · collections +" +
      q.lag +
      " mo · monthly cuts " +
      money(q.saving) +
      " · " +
      q.shock +
      " from " +
      months[q.at]
    );
  }
  const fields: [
    Exclude<keyof Policy, "events">,
    string,
    number,
    number,
    number?,
  ][] = [
    ["hires", "New hires", 0, 11],
    ["start", "Hiring month", 5, 8],
    ["budget", "Marketing / month", 0, 10],
    ["launch", "Launch", 7, 9],
    ["loss", "Revenue penalty", 0, 18],
    ["price", "Price change %", -30, 40],
    ["fund", "Funding injection", 0, 100],
    ["retain", "Retention / month", 0, 5],
    ["market", "Expansion / month", 0, 8],
    ["accounts", "Opening customers", 1, Math.max(500, p.accounts)],
    ["churn", "Monthly churn %", 0, 25],
    ["cac", "Acquisition cost", 0.1, 5, 0.1],
    ["elasticity", "Price elasticity", 0, 3, 0.1],
  ];
  return (
    <div className="worlds">
      <div className="spread">
        <div>
          <small className="kicker">Decision lab / {l.label}</small>
          <h1>
            Alternate <em>realities.</em>
          </h1>
        </div>
        <div className="world-actions">
          <button
            className="show-replay"
            onClick={() => {
              start(false);
              screen(true);
            }}
          >
            ▶ Watch decision replay
          </button>
          {movie && (
            <Cinema
              l={l}
              p={p}
              seed={x.seed}
              name={b.name}
              close={() => screen(false)}
            />
          )}
          <button onClick={() => download(x)}>Export experiment</button>
          <label>
            Restore JSON
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  if (f.size > 100000) throw Error();
                  restore(fileSchema.parse(JSON.parse(await f.text())));
                } catch {
                  say("Invalid experiment file.");
                }
              }}
            />
          </label>
        </div>
      </div>
      <div className="world-actions">
        <button onClick={() => restore(create(ledger, plan, saved))}>
          Copy simulator & branches
        </button>
        {cases.map((c) => (
          <button key={c.label} onClick={() => restore(create(c, plan))}>
            {c.label}
          </button>
        ))}
      </div>
      <p>
        Local lab · edits autosave separately from Workspace. Fictional
        assumptions apply to every case. All monetary inputs in ₹ lakh.
      </p>
      <div className="world-actions">
        <Versions data={x} restore={restore} />
        <button disabled={!past.current.length} onClick={() => travel(true)}>
          Undo
        </button>
        <button disabled={!future.current.length} onClick={() => travel(false)}>
          Redo
        </button>
      </div>
      <div className="tabs">
        {sections.map((s, i) => (
          <button
            key={s}
            aria-current={tab === i ? "page" : undefined}
            onClick={() => view(i)}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="world-layout">
        <div>
          <div className="world-panel">
            <div className="spread">
              <h2>{b.name}</h2>
              <button onClick={() => fork()}>＋ Fork reality</button>
            </div>
            <div className="world-stats">
              {metrics.map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <Counter value={String(v)} />
                </div>
              ))}
            </div>
            {tab === 0 && (
              <div className="world-actions">
                <button aria-pressed={!spatial} onClick={() => mode(false)}>
                  Cash chart
                </button>
                <button
                  aria-pressed={spatial}
                  onClick={() => {
                    start(false);
                    mode(true);
                  }}
                >
                  3D multiverse
                </button>
              </div>
            )}
            {tab === 0 && <CompareAll x={x} idx={idx} choose={switchTo} />}
            {tab === 0 && spatial && (
              <Universe
                x={x}
                idx={idx}
                m={m}
                select={(k, j) => {
                  switchTo(k);
                  seek(j);
                }}
                fork={() =>
                  fork(
                    { ...p, at: m },
                    months[m] + " decision " + (branches.length + 1),
                  )
                }
              />
            )}
            {tab === 0 && !spatial && (
              <>
                <div className="world-actions">
                  <button onClick={() => scale(zoom === 1 ? 1.8 : 1)}>
                    {zoom === 1 ? "Zoom timeline" : "Fit timeline"}
                  </button>
                  <button
                    onClick={() => {
                      reverse(1);
                      if (m === 11 && !play) seek(0);
                      start(!play);
                    }}
                  >
                    {play ? "Pause" : "Play timeline"}
                  </button>
                  <button
                    onClick={() => {
                      reverse(-1);
                      if (m === 0) seek(11);
                      start(true);
                    }}
                  >
                    ← Rewind
                  </button>
                  <button aria-pressed={focus} onClick={() => inspect(!focus)}>
                    {focus ? "Show full year" : "Focus month"}
                  </button>
                  {idx > 0 && !branches.some((a) => a.parent === idx) && (
                    <button
                      onClick={() => {
                        remember(x);
                        const line = document.querySelector(
                          ".worlds .selected-curve",
                        );
                        if (
                          line &&
                          !matchMedia("(prefers-reduced-motion: reduce)")
                            .matches
                        ) {
                          const ghost = line.cloneNode() as SVGPolylineElement;
                          line.parentNode?.appendChild(ghost);
                          const anim = ghost.animate(
                            [
                              { clipPath: "inset(0)" },
                              { clipPath: "inset(0 100% 0 0)" },
                            ],
                            { duration: 500 },
                          );
                          anim.onfinish = () => ghost.remove();
                        }
                        store({
                          ...x,
                          branches: branches
                            .filter((_, i) => i !== idx)
                            .map((a) => ({
                              ...a,
                              parent: a.parent > idx ? a.parent - 1 : a.parent,
                            })),
                        });
                        switchTo(b.parent);
                      }}
                    >
                      Remove leaf
                    </button>
                  )}
                  {removed && (
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            "Restore the full experiment from before removal, replacing later edits?",
                          )
                        ) {
                          store(removed);
                          switchTo(0);
                          remember(undefined);
                        }
                      }}
                    >
                      Undo removal
                    </button>
                  )}
                </div>
                <div className="timeline-scroll">
                  <svg
                    viewBox="0 0 840 274"
                    style={{
                      width: zoom * 100 + "%",
                      minWidth: 560,
                      transformOrigin: X(m) / 8.4 + "% 50%",
                      transform: focus ? "scaleX(1.7)" : "none",
                      transition: play
                        ? "none"
                        : "transform .32s,transform-origin .32s",
                    }}
                    role="img"
                    aria-label="Cash balances of historical and forked realities"
                  >
                    {[0, max, min].map((v, i) => (
                      <g key={i}>
                        <path
                          d={"M55 " + Y(v) + "H815"}
                          stroke={i ? "#ffffff20" : "#ed8ca5"}
                          strokeDasharray="4 6"
                        />
                        <text x="2" y={Y(v) + 4}>
                          {Math.round(v)}
                        </text>
                      </g>
                    ))}
                    {[-1, ...visible.filter((i) => i !== idx), idx].map((i) => {
                      const a = i < 0 ? history : paths[i],
                        color = i < 0 ? "#b6b1c9" : colors[i % 5];
                      return (
                        <g key={i} onClick={() => i >= 0 && switchTo(i)}>
                          <polyline
                            className={
                              idx === i ? "trail selected-curve" : "trail"
                            }
                            points={a
                              .map((v, j) => X(j) + "," + Y(v.cash))
                              .join(" ")}
                            fill="none"
                            stroke={color}
                            strokeWidth={idx === i ? 4 : 2}
                            opacity={i === idx ? 1 : 0.65}
                          />
                          <circle
                            cx={X(m)}
                            cy={Y(a[m].cash)}
                            r="6"
                            fill={color}
                          />
                        </g>
                      );
                    })}
                    {path.map((v, i) =>
                      v.cash <= 0 && (i === 0 || path[i - 1].cash > 0) ? (
                        <circle
                          key={i}
                          className="collapse"
                          cx={X(i)}
                          cy={Y(v.cash)}
                          r={9}
                          fill="none"
                          stroke="#ff789b"
                          strokeWidth="3"
                        />
                      ) : null,
                    )}
                    <circle
                      key={p.shock + p.at}
                      className="shock"
                      cx={X(p.at)}
                      cy={Y(path[p.at].cash)}
                      r={p.shock === "None" ? 0 : 10}
                      fill="none"
                      stroke="#ffbf82"
                      strokeWidth="2"
                    />
                    <path d={"M" + X(m) + " 10V237"} stroke="#ffffff88" />
                    {months.map((s, i) => (
                      <text key={s} x={X(i) - 11} y={258}>
                        {s}
                      </text>
                    ))}
                  </svg>
                </div>
                <input
                  aria-label="Inspect month"
                  type="range"
                  min={0}
                  max={11}
                  value={m}
                  onChange={(e) => {
                    start(false);
                    seek(+e.target.value);
                  }}
                />
                <p>
                  {months[m]} · History {money(history[m].cash)} · Selected{" "}
                  {money(r.cash)} · {delta(r.cash - history[m].cash)} difference
                </p>
                <div className="branchlist">
                  {branches.map((a, i) => (
                    <button
                      key={i}
                      aria-pressed={idx === i}
                      onClick={() => switchTo(i)}
                    >
                      <span style={{ color: colors[i % 5] }}>
                        {i ? "↳ " + (a.parent + 1) : "●"} / {i + 1} · {a.name}
                      </span>
                      {money(paths[i][m].cash)}
                    </button>
                  ))}
                </div>
                <small>
                  Chart shows history, first three branches, selection and its
                  parent. Forks copy settings at creation.
                </small>
              </>
            )}
            {tab === 1 && (
              <>
                <h3>Domino effect · {months[m]}</h3>
                <input
                  aria-label="Inspect month"
                  type="range"
                  min={0}
                  max={11}
                  value={m}
                  onChange={(e) => seek(+e.target.value)}
                />
                <div className="nodes">
                  {graph.map(([k, v], i) => (
                    <button
                      key={k}
                      aria-pressed={node === i}
                      onClick={() => select(i)}
                      style={{ animationDelay: i * 90 + "ms" }}
                    >
                      {k}
                      <strong>{v}</strong>
                    </button>
                  ))}
                </div>
                <p>{graph[node][2]}</p>
                <Drivers {...{ l, p, change, fork }} />
                <p>
                  Hiring → payroll → cash · Hiring → capacity → receipts · Price
                  and expansion → accounts → sales → cash. These are model
                  assumptions, not identified causal effects.
                </p>
                {effects.map(([k, v]) => (
                  <div key={k} className="effect">
                    <small>{k}</small>
                    <span
                      style={{
                        width:
                          (Math.abs(v) /
                            Math.max(
                              1,
                              ...effects.map((e) => Math.abs(e[1])),
                            )) *
                            100 +
                          "%",
                        background: v < 0 ? "#ed8ca5" : "#75dec8",
                      }}
                    />
                    {money(v)}
                  </div>
                ))}
              </>
            )}
            {analysis && (
              <>
                <h3>
                  {tab === 4 ? "Decision dossier" : "Stress laboratory"} ·{" "}
                  {l.label}
                </h3>
                <p>{summary(p)}</p>
                {tab === 2 && <Stress {...{ p, change, l }} />}
                <HistoryRisk l={l} p={p} seed={x.seed} />
                {tab === 4 && (
                  <Evidence
                    x={x}
                    idx={idx}
                    restore={restore}
                    source={(source) => store({ ...x, source })}
                  />
                )}
                <div className="world-actions">
                  {shocks.map((s) => (
                    <button
                      key={s}
                      aria-pressed={s === p.shock}
                      onClick={() => change({ shock: s })}
                    >
                      {s} {money(run(l, { ...p, shock: s })[11].cash)}
                    </button>
                  ))}
                </div>
                <h3>1,000 paired trials · seed {x.seed}</h3>
                <button
                  onClick={() => store({ ...x, seed: (x.seed + 1) % 1000000 })}
                >
                  Resample
                </button>
                <p>
                  {analysis.alive / 10}% stayed positive · {analysis.wins / 10}%
                  beat the same-shock baseline. Mean difference{" "}
                  {delta(analysis.diff)}. Demand {p.demandLaw}{" "}
                  {p.demandLaw !== "Fixed" && "±" + p.demandRange + "%"} ·
                  capacity penalty {p.prodLaw}{" "}
                  {p.prodLaw !== "Fixed" && "±" + p.prodRange + "%"} · churn ±
                  {p.churnRange} pts · wages ±{p.wageRange}%. {p.events.length}{" "}
                  additional disruptions.
                </p>
                <p>
                  {closingMonth} P5 {money(analysis.low)} · Median{" "}
                  {money(analysis.median)} · P95 {money(analysis.high)}
                </p>
                <Fan {...analysis} months={months} />
                <h3>Which decision holds up?</h3>
                <p>
                  Six equally weighted environments, including no shock. Each
                  strategy gets the selected timing, financing, severity and
                  model assumptions. Regret is the gap to the highest December
                  cash in each environment, even if the firm ran out earlier.
                  Sorted by worst regret. Survival counts paths that stayed
                  positive.
                </p>
                <div className="table">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Policy",
                          "Survival",
                          "Mean cash",
                          "Std. dev.",
                          "Mean regret",
                          "Worst regret",
                        ].map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {analysis.rows.map((a) => (
                        <tr
                          key={a.index}
                          style={{
                            color: a.index === idx ? "#76ead1" : undefined,
                          }}
                        >
                          <td>{a.name}</td>
                          <td>{a.safe}/6</td>
                          {[a.avg, a.sd, a.mean, a.max].map((v, i) => (
                            <td key={i}>{money(v)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <h3>Regret against tested alternatives</h3>
                <p>
                  Same-shock baseline {money(reference[11].cash)}. Historical
                  difference {delta(diff)}. Search varies hires, timing, price,
                  launch and marketing while holding funding fixed. Only paths
                  with positive cash each month qualify.
                </p>
                {analysis.best ? (
                  <>
                    <p>
                      Closing cash gap{" "}
                      {money(Math.max(0, analysis.best.end.cash - end.cash))}{" "}
                      vs. highest reserves. Fewest changes counts deviations
                      from historical policy across hiring, campaign, price and
                      launch.
                    </p>
                    {[analysis.best, analysis.least].map((a, i) => (
                      <button
                        key={i}
                        onClick={() =>
                          fork(
                            a.q,
                            i ? "Minimal intervention" : "Reserves leader",
                          )
                        }
                      >
                        {i ? "Minimal change" : "Highest reserves"} ·{" "}
                        {money(a.end.cash)} · Fork
                      </button>
                    ))}
                  </>
                ) : (
                  <p>No feasible alternative in the grid.</p>
                )}
                {tab === 4 && (
                  <>
                    <p>
                      Opening {money(l.opening)} · {p.accounts} customers · CAC{" "}
                      {money(p.cac)} · churn {p.churn}% · elasticity{" "}
                      {p.elasticity} · severity {p.severity}% · penalty{" "}
                      {money(p.loss)}. Baseline replay uses reported income and
                      expenses directly. It does not estimate causal validity.
                    </p>
                    <Calibration ledger={l} />
                    <div className="table">
                      <table>
                        <thead>
                          <tr>
                            {[
                              "Month",
                              "History",
                              "Income",
                              "Cost",
                              "Financing",
                              "Cash",
                              "Users",
                            ].map((k) => (
                              <th key={k}>{k}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {path.map((v, i) => (
                            <tr key={i}>
                              <td>{v.month}</td>
                              {[
                                history[i].cash,
                                v.income,
                                v.cost,
                                v.funding,
                                v.cash,
                                v.users,
                              ].map((a, j) => (
                                <td key={j}>{a.toFixed(2)}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <button onClick={() => window.print()}>
                      Print / Save PDF
                    </button>
                  </>
                )}
              </>
            )}
            {tab === 3 && (
              <>
                <h3>Local investigator</h3>
                <LocalChat
                  opening={l.opening}
                  closing={end.cash}
                  closingMonth={closingMonth}
                  summary={
                    "Opening cash " +
                    money(l.opening) +
                    ". Receipts " +
                    money(total("income")) +
                    ", costs " +
                    money(total("cost")) +
                    ", funding " +
                    money(total("funding")) +
                    ". " + closingMonth + " cash " +
                    money(end.cash) +
                    " versus " +
                    money(history[11].cash) +
                    " historically. " +
                    p.hires +
                    " hires in " +
                    months[p.start] +
                    ". Stress scenario: " +
                    p.shock +
                    "."
                  }
                  facts={JSON.stringify(
                    {
                      policy: p,
                      opening: l.opening,
                      history: history.map((v) => v.cash),
                      monthly: path.map((v) => [
                        v.month,
                        v.income,
                        v.cost,
                        v.funding,
                        v.cash,
                      ]),
                      columns:
                        "month, revenue, expenses, financing, closing cash",
                    },
                    (_, v) =>
                      typeof v === "number" ? Math.round(v * 100) / 100 : v,
                  )}
                />
                {process.env.NEXT_PUBLIC_OWNER_AI === "yes" && (
                  <NovaChat
                    key={JSON.stringify([
                      l.opening,
                      l.income,
                      l.cost,
                      l.assumptions,
                      p,
                    ])}
                    ledger={l}
                    lab={p}
                    plan={{
                      hires: p.hires,
                      start: p.start,
                      budget: p.budget,
                      launch: p.launch,
                      loss: p.loss,
                    }}
                  />
                )}
                <details>
                  <summary>Challenge my assumptions</summary>
                  <p>Rule-based review of {b.name}</p>
                  {end.outstanding > 0 && (
                    <p>
                      High · Outstanding debt of {money(end.outstanding)}{" "}
                      remains after December. Closing cash includes borrowed
                      funds. Check repayment capacity before comparing branches.
                    </p>
                  )}
                  {end.receivable > 0.001 && (
                    <p>
                      Medium · {money(end.receivable)} of earned sales has not
                      been collected. Confirm collection terms.
                    </p>
                  )}
                  {path.some((v) => v.cash <= 0) && (
                    <p>
                      High · Cash runs out in{" "}
                      {path.find((v) => v.cash <= 0)?.month}. Later results
                      assume continued operations. Model a funding source or cut
                      earlier spending.
                    </p>
                  )}
                  {p.fund > 0 && (
                    <p>
                      High · Funding adds {money(p.fund)} without repayment or
                      dilution. Compare an unfunded branch before crediting
                      operational improvements.
                    </p>
                  )}
                  {p.price !== 0 && (
                    <p>
                      High · Price sensitivity is assumed. Double the elasticity
                      in another branch and compare lost customers.
                    </p>
                  )}
                  {p.hires < 11 && (
                    <p>
                      High · Fewer hires change payroll and modeled sales.
                      Confirm the {money(p.loss)} monthly penalty against
                      delivery records.
                    </p>
                  )}
                  <p>
                    Medium · Account acquisition and churn are assumptions.
                    Compare against customer records before relying on sales
                    forecasts.
                  </p>
                  <p>
                    Medium · Infrastructure spending follows the ledger even
                    when customer count changes. Stress supplier costs to check
                    the margin.
                  </p>
                </details>
                <details>
                  <summary>Reconstruct a case from monthly notes</summary>
                  <label>
                    Read narrative locally
                    <input
                      aria-label="Narrative document"
                      type="file"
                      accept=".txt,.csv,.xlsx,.pdf,.png,.jpg,.jpeg"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          say("Reading locally…");
                          const { read } = await import("./Importer");
                          const text = await read(f);
                          if (text.length > 12000)
                            throw Error(
                              "Select a shorter document (12,000 characters maximum).",
                            );
                          review(undefined);
                          record(text);
                          say(
                            "Check detected evidence against your document before applying.",
                          );
                        } catch {
                          say(
                            "Unable to read this file. Use a supported document under 10 MiB and 12,000 characters.",
                          );
                        }
                      }}
                    />
                  </label>
                  <p>
                    Enter opening cash and all 12 monthly facts in one unit. Use
                    one line per month. Use plain numbers without commas.
                    Missing figures are never filled in.
                  </p>
                  <label>
                    Source amounts in
                    <select
                      value={unit}
                      onChange={(e) => {
                        review(undefined);
                        setUnit(Number(e.target.value));
                      }}
                    >
                      <option value={1}>Lakh</option>
                      <option value={0.00001}>Rupees</option>
                      <option value={100}>Crore</option>
                    </select>
                  </label>
                  <textarea
                    aria-label="Monthly notes"
                    maxLength={12000}
                    placeholder={
                      "Opening cash 240\nJanuary earned 8 and spent 20\nFebruary revenue 9 expenses 23"
                    }
                    value={story}
                    onChange={(e) => {
                      record(e.target.value);
                      review(undefined);
                    }}
                  />
                  <button
                    onClick={() => {
                      try {
                        review(reconstruct(story, unit));
                        say("");
                      } catch {
                        say(
                          "Check opening cash and all twelve monthly revenue and expense values.",
                        );
                      }
                    }}
                  >
                    Extract figures
                  </button>
                  <Notes text={story} />
                  {draft && (
                    <>
                      <ReviewLedger
                        draft={draft}
                        apply={(v) => restore(create(v, base))}
                      />
                    </>
                  )}
                </details>
                <p>
                  Try “Compare all branches”, “Show the calculation” or
                  “Historical risk”. Ask about cash, hiring, churn or risk.
                  Propose a change in plain English. Calculations use the
                  selected branch. For Gemini, use the NOVA simulator.
                </p>
                {chat.map((v, i) => (
                  <p key={i}>
                    <b>{i % 2 ? "Model" : "You"}</b> · {v}
                  </p>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    ask();
                  }}
                >
                  <input
                    aria-label="Ask the lab"
                    disabled={thinking}
                    placeholder="Hire 4 in July, raise 20, price +5"
                    maxLength={220}
                    value={line}
                    onChange={(e) => {
                      type(e.target.value);
                      offer(undefined);
                    }}
                  />
                  <button disabled={thinking || !line.trim()}>
                    Investigate
                  </button>
                </form>
                <button disabled={thinking || !line.trim()} onClick={semantic}>
                  {thinking
                    ? "Matching locally…"
                    : "Match question with MiniLM"}
                </button>
                {preview && (
                  <button
                    onClick={() => fork(preview, "Investigator proposal")}
                  >
                    Fork proposal
                  </button>
                )}
              </>
            )}
            {tab === 5 && <Room data={x} restore={restore} />}
            <div hidden={tab !== 5}>
              <Studio data={x} restore={restore} />
            </div>
            {tab === 6 && (
              <Operations
                l={l}
                p={p}
                seed={x.seed}
                projection={x.projection}
                saveProjection={(projection) => store({ ...x, projection })}
              />
            )}
            {tab === 7 && <Goals {...{ l, p, fork }} />}
          </div>
          <p role="status">{msg}</p>
        </div>
        <aside className="world-panel">
          <h2>Decision inspector</h2>
          <Advanced {...{ p, change }} />
          <label>
            Branch name
            <input
              value={b.name}
              maxLength={54}
              onChange={(e) =>
                store({
                  ...x,
                  branches: branches.map((a, i) =>
                    i === idx
                      ? {
                          ...a,
                          name: e.target.value.trim()
                            ? e.target.value
                            : "Untitled",
                        }
                      : a,
                  ),
                })
              }
            />
          </label>
          <label>
            External shock
            <select
              value={p.shock}
              onChange={(e) =>
                change({ shock: e.target.value as Policy["shock"] })
              }
            >
              {shocks.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          {(
            [
              ["at", "Policy & shock month", 0, 11],
              ["severity", "Shock strength %", 0, 60],
              ...fields,
            ] as typeof fields
          ).map(([k, label, lo, hi, step]) => (
            <label key={k}>
              {label}
              <b>
                {["at", "start", "launch"].includes(k) ? months[+p[k]] : p[k]}
              </b>
              <input
                type="range"
                min={lo}
                max={hi}
                step={step || 1}
                value={p[k]}
                onChange={(e) => {
                  change({ [k]: +e.target.value });
                  tell([]);
                }}
              />
            </label>
          ))}
        </aside>
      </div>
    </div>
  );
}
