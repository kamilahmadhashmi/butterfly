"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { money, type Ledger } from "../lib/engine";
import type { Policy } from "../lib/worlds";
import { projectionCsv, projectionFingerprint } from "../lib/projection-report";
import GraphEditor from "./GraphEditor";
import GraphSensitivity from "./GraphSensitivity";
import OptimizationStudio from "./OptimizationStudio";
import OrganizationEditor from "./OrganizationEditor";
import {
  driversAt,
  driversSchema,
  fromLab,
  monthAt,
  projectBranch,
  unifiedTimeline,
  projectionSchema,
  searchProjection,
  templateDrivers,
  relationships,
  relationshipEvidenceSchema,
  type RelationshipEvidence,
  type Industry,
  type Drivers,
  type Projection,
} from "../lib/projection";

const key = "butterfly-projection-v1";
const fields = [
  ["growth", "Monthly demand growth %", -10, 10, 0.1],
  ["price", "Price change %", -50, 100, 0.1],
  ["elasticity", "Price elasticity", 0, 5, 0.1],
  [
    "capacity",
    "Base monthly capacity at reference price (₹ lakh)",
    0,
    1000000,
    0.01,
  ],
  ["staff", "Extra staff", 0, 100, 1],
  [
    "supplyCapacity",
    "Procurement capacity at reference price (₹ lakh)",
    0,
    100000000,
    0.01,
  ],
  ["supply", "Procurement availability %", 0, 100, 0.1],
  [
    "deliveryCapacity",
    "Delivery capacity at reference price (₹ lakh)",
    0,
    100000000,
    0.01,
  ],
  [
    "staffCapacity",
    "Monthly capacity per extra staff (₹ lakh)",
    0,
    1000000,
    0.01,
  ],
  ["ramp", "Staff ramp in months", 1, 12, 1],
  ["payroll", "Monthly payroll per extra staff (₹ lakh)", 0, 1000000, 0.01],
  ["fixed", "Monthly fixed costs (₹ lakh)", 0, 1000000, 0.01],
  ["margin", "Gross margin at reference price %", 0, 100, 0.1],
  ["lag", "Collection delay in months", 0, 12, 1],
  ["borrow", "New loan (₹ lakh)", 0, 1000000, 0.01],
  ["borrowMonth", "Loan draw month index", 0, 59, 1],
  ["apr", "New loan annual interest %", 0, 40, 0.1],
  ["term", "New loan repayment months", 1, 60, 1],
] as const;
type Field = (typeof fields)[number][0];
const calendar = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

function download(data: Projection) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "butterfly-projection.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function downloadCsv(s: Projection, index: number) {
  const url = URL.createObjectURL(
    new Blob([projectionCsv(s, index)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "butterfly-projection.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function printProjection(s: Projection, index: number) {
  const popup = window.open("", "_blank");
  if (!popup) throw Error("Allow pop-ups to print the projection.");
  popup.opener = null;
  try {
    const digest = await projectionFingerprint(s, index);
    const doc = popup.document;
    const add = (
      tag: keyof HTMLElementTagNameMap,
      text: string,
      parent: HTMLElement = doc.body,
    ) => {
      const el = doc.createElement(tag);
      el.textContent = text;
      parent.appendChild(el);
      return el;
    };
    doc.title = "Butterfly projection report";
    const style = doc.createElement("style");
    style.textContent =
      "body{font:12px system-ui;margin:24px;color:#111}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aaa;padding:4px;text-align:right}pre{white-space:pre-wrap;overflow-wrap:anywhere}thead{display:table-header-group}tr{break-inside:avoid}@page{size:landscape;margin:12mm}";
    doc.head.appendChild(style);
    add("h1", s.name + " · " + s.branches[index].name);
    add(
      "p",
      "Projected figures in ₹ lakh · " + s.start + " · " + s.months + " months",
    );
    add("p", "Model butterfly-projection-1 · SHA-256 " + digest);
    const ancestry: string[] = [];
    for (let i = index; ; i = s.branches[i].parent) {
      const b = s.branches[i];
      ancestry.unshift(b.name + " · " + monthAt(s.start, b.fork));
      if (i === 0) break;
    }
    add("p", "Ancestry · " + ancestry.join(" → "));
    add("h2", "Snapshot and assumptions");
    add("pre", JSON.stringify(s, null, 2));
    add("h2", "Monthly cash reconciliation");
    const table = add("table", "");
    const head = add("thead", "", table),
      hr = add("tr", "", head);
    for (const h of [
      "Month",
      "Opening",
      "Receipts",
      "Costs",
      "Borrowed",
      "Principal",
      "Cash",
      "Debt",
      "Receivables",
    ])
      add("th", h, hr);
    const body = add("tbody", "", table);
    for (const r of projectBranch(s, index)) {
      const row = add("tr", "", body);
      for (const value of [
        r.month,
        r.opening,
        r.receipts,
        r.cost,
        r.borrowed,
        r.principal,
        r.cash,
        r.debt,
        r.receivable,
      ])
        add("td", String(value), row);
    }
    add(
      "p",
      "Cash equals opening plus receipts minus costs plus borrowing minus principal. Figures are modelled assumptions and do not establish causal effects.",
    );
    popup.focus();
    popup.print();
  } catch (e) {
    popup.close();
    throw e;
  }
}

export default function ProjectionStudio({
  ledger,
  policy,
  initial,
  onChange,
}: {
  ledger: Ledger;
  policy: Policy;
  initial?: Projection;
  onChange: (p: Projection) => void;
}) {
  const [s, set] = useState(() => initial ?? fromLab(ledger, policy));
  const mounted = useRef(false);
  const previous = useRef(initial);
  const [idx, select] = useState(0);
  const [draft, edit] = useState<Drivers>(s.branches[0].drivers);
  const [name, rename] = useState(s.branches[0].name);
  const [evidence, editEvidence] = useState<RelationshipEvidence>(s.evidence);
  const [start, setStart] = useState(s.start);
  const [horizon, setHorizon] = useState<number>(s.months);
  const [fork, setFork] = useState(0);
  const [past, history] = useState<Projection[]>([]);
  const [future, redo] = useState<Projection[]>([]);
  const [ready, loaded] = useState(false);
  const [blocked, block] = useState(false);
  const [message, say] = useState("");
  const [floor, setFloor] = useState(0);
  const [target, setTarget] = useState(0);
  const [objective, goal] = useState<"cash" | "revenue">("cash");
  const [industry, chooseIndustry] = useState<Industry>("Software");
  const [results, list] = useState<ReturnType<typeof searchProjection>>();
  useEffect(() => {
    if (mounted.current) return;
    mounted.current = true;
    try {
      const raw = initial ? null : localStorage.getItem(key);
      if (raw) {
        const saved = projectionSchema.parse(JSON.parse(raw));
        set(saved);
        editEvidence(saved.evidence);
        edit(saved.branches[0].drivers);
        rename(saved.branches[0].name);
        setStart(saved.start);
        setHorizon(saved.months);
        onChange(saved);
      } else if (!initial) {
        onChange(s);
      }
    } catch {
      block(true);
      say(
        "Saved projection could not be read. Export or start fresh before replacing it.",
      );
    }
    loaded(true);
  }, []);
  useEffect(() => {
    if (previous.current === initial) return;
    previous.current = initial;
    const next = initial ?? fromLab(ledger, policy);
    if (JSON.stringify(next) !== JSON.stringify(s)) {
      show(next, 0);
      history([]);
      redo([]);
    }
  }, [initial]);
  useEffect(() => {
    if (!ready || blocked) return;
    try {
      localStorage.setItem(key, JSON.stringify(s));
    } catch {
      say(
        "Browser storage is unavailable. Export a copy to keep this projection.",
      );
    }
  }, [s, ready, blocked]);
  function show(next: Projection, n: number) {
    const i = Math.max(0, Math.min(n, next.branches.length - 1));
    set(next);
    editEvidence(next.evidence);
    select(i);
    edit(next.branches[i].drivers);
    rename(next.branches[i].name);
    setStart(next.start);
    setHorizon(next.months);
    setFork(next.branches[i].fork);
    list(undefined);
  }
  function commit(next: Projection, n = idx) {
    const result = projectionSchema.safeParse(next);
    if (!result.success) {
      say("Check dates, values and branch ancestry. Changes were not applied.");
      return;
    }
    if (!blocked) history((h) => [...h.slice(-19), s]);
    redo([]);
    block(false);
    show(result.data, n);
    onChange(result.data);
    say("Projection saved on this device.");
  }
  function travel(back: boolean) {
    const from = back ? past : future;
    if (!from.length) return;
    const next = from[from.length - 1];
    if (back) {
      history(from.slice(0, -1));
      redo((f) => [...f, s]);
    } else {
      redo(from.slice(0, -1));
      history((h) => [...h, s]);
    }
    show(next, idx);
    onChange(next);
    say(back ? "Undone." : "Redone.");
  }
  const rows = useMemo(() => projectBranch(s, idx), [s, idx]);
  const timeline = useMemo(
    () => unifiedTimeline(ledger, policy, s, idx),
    [ledger, policy, s, idx],
  );
  const base = useMemo(() => projectBranch(s, 0), [s]);
  const min = Math.min(...rows.map((r) => r.cash));
  const end = rows[rows.length - 1],
    baseline = base[base.length - 1];
  const lo = Math.min(
    0,
    ...rows.map((r) => r.cash),
    ...base.map((r) => r.cash),
  );
  const hi = Math.max(
    1,
    ...rows.map((r) => r.cash),
    ...base.map((r) => r.cash),
  );
  const points = (values: typeof rows) =>
    values
      .map((r, i) =>
        [
          24 + (672 * i) / Math.max(1, s.months - 1),
          180 - (160 * (r.cash - lo)) / (hi - lo),
        ].join(","),
      )
      .join(" ");
  const validFork = Math.max(
    s.branches[idx].fork,
    Math.min(s.months - 1, fork),
  );
  function makeFork(drivers = driversAt(s, idx, validFork), at = validFork) {
    if (s.branches.length >= 12) return;
    commit(
      {
        ...s,
        branches: [
          ...s.branches,
          {
            name: "Alternative " + s.branches.length,
            parent: idx,
            fork: at,
            drivers,
          },
        ],
      },
      s.branches.length,
    );
  }
  return (
    <section className="prism" aria-label="Projection studio">
      <h3>Projection studio</h3>
      <p>
        Continue from the current Lab branch’s fiscal closing position. The
        projection is editable. Recapture it explicitly when the Lab changes.
        All future figures are assumptions.
      </p>
      <details>
        <summary>Unified historical and projected timeline</summary>
        <p>
          {timeline.contiguous
            ? "The dates are contiguous."
            : "The projection start differs from the next fiscal month."}{" "}
          Opening cash adjustment at the boundary ·{" "}
          {money(timeline.checkpointAdjustment)}.
        </p>
        <div className="table">
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th>Phase</th>
                <th>Opening</th>
                <th>Receipts</th>
                <th>Costs</th>
                <th>Borrowed</th>
                <th>Equity</th>
                <th>Principal</th>
                <th>Closing</th>
              </tr>
            </thead>
            <tbody>
              {timeline.rows.map((r, i) => (
                <tr key={i}>
                  <th>{r.date}</th>
                  <td>{r.phase}</td>
                  {[
                    r.opening,
                    r.receipts,
                    r.costs,
                    r.borrowed,
                    r.equity,
                    r.principal,
                    r.cash,
                  ].map((v, j) => (
                    <td key={j}>{money(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p>
        Opening cash {money(s.opening)} · Existing debt {money(s.existingDebt)}{" "}
        · Starting demand {money(s.demand)}
      </p>
      {blocked && (
        <p role="alert">
          Existing stored data is unreadable. Export the current view or confirm
          a fresh snapshot before saving.
        </p>
      )}
      <div className="op-controls">
        <button
          onClick={() => {
            if (
              confirm(
                "Replace the projection with a fresh snapshot of the current Lab branch?",
              )
            )
              commit(fromLab(ledger, policy), 0);
          }}
        >
          Capture current Lab branch
        </button>
        <button onClick={() => download(s)}>Export projection JSON</button>
        <button onClick={() => downloadCsv(s, idx)}>Export monthly CSV</button>
        <button
          onClick={() =>
            void printProjection(s, idx).catch((e) => say((e as Error).message))
          }
        >
          Print / save projection PDF
        </button>
        <label>
          Import projection JSON
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                if (f.size > 100000) throw Error();
                const next = projectionSchema.parse(JSON.parse(await f.text()));
                if (
                  confirm("Replace this projection with the imported snapshot?")
                )
                  commit(next, 0);
              } catch {
                say(
                  "Invalid projection file. Use a Butterfly projection JSON under 100 KB.",
                );
              }
            }}
          />
        </label>
        <button disabled={!past.length} onClick={() => travel(true)}>
          Undo
        </button>
        <button disabled={!future.length} onClick={() => travel(false)}>
          Redo
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          commit({ ...s, start, months: horizon as Projection["months"] });
        }}
      >
        <label>
          First projected month{" "}
          <input
            type="month"
            min="1900-01"
            max="2199-12"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required
          />
        </label>
        <label>
          Horizon{" "}
          <select value={horizon} onChange={(e) => setHorizon(+e.target.value)}>
            {Array.from({ length: 60 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} months
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Apply calendar</button>
      </form>
      <label>
        Compare branch
        <select
          value={idx}
          onChange={(e) => {
            const i = +e.target.value;
            show(s, i);
          }}
        >
          {s.branches.map((b, i) => (
            <option value={i} key={i}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      {idx > 0 && (
        <p>
          Forked from {s.branches[s.branches[idx].parent].name} in{" "}
          {monthAt(s.start, s.branches[idx].fork)}.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = driversSchema.safeParse(draft);
          if (!parsed.success) {
            say("Check the driver ranges.");
            return;
          }
          commit({
            ...s,
            branches: s.branches.map((b, i) =>
              i === idx ? { ...b, name, drivers: parsed.data } : b,
            ),
          });
        }}
      >
        <label>
          Branch name{" "}
          <input
            value={name}
            maxLength={54}
            onChange={(e) => rename(e.target.value)}
            required
          />
        </label>
        <details>
          <summary>Edit business drivers</summary>
          <label>
            Illustrative industry template
            <select
              value={industry}
              onChange={(e) => chooseIndustry(e.target.value as Industry)}
            >
              {(["Software", "Distribution", "Services"] as const).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              try {
                edit(templateDrivers(draft, industry, s.demand));
                say(
                  "Template placed in the draft. Review assumptions before applying.",
                );
              } catch {
                say(
                  "Correct invalid driver values before applying a template.",
                );
              }
            }}
          >
            Preview template in draft
          </button>
          <p>
            Templates provide illustrative capacity, margin, collection and ramp
            assumptions. Review fixed costs and financing separately.
          </p>
          <div className="op-controls">
            {fields.map(([k, label, min, max, step]) => (
              <label key={k}>
                {label}
                <input
                  type="number"
                  min={min}
                  max={max}
                  step={step === 1 ? 1 : "any"}
                  required
                  value={Number.isFinite(draft[k]) ? draft[k] : ""}
                  onChange={(e) =>
                    edit({
                      ...draft,
                      [k]: e.target.value === "" ? NaN : +e.target.value,
                    })
                  }
                />
              </label>
            ))}
          </div>
          <details>
            <summary>Monthly seasonality multipliers</summary>
            <p>
              One is neutral. Multipliers apply to demand in the matching
              calendar month.
            </p>
            <div className="op-controls">
              {calendar.map((m, i) => (
                <label key={m}>
                  {m}
                  <input
                    type="number"
                    min={0}
                    max={3}
                    step="any"
                    required
                    value={
                      Number.isFinite(draft.seasonality[i])
                        ? draft.seasonality[i]
                        : ""
                    }
                    onChange={(e) =>
                      edit({
                        ...draft,
                        seasonality: draft.seasonality.map((v, j) =>
                          j === i
                            ? e.target.value === ""
                              ? NaN
                              : +e.target.value
                            : v,
                        ),
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </details>
        </details>
        <button type="submit">Apply branch changes</button>
      </form>
      <label>
        Fork from selected branch in
        <select
          value={validFork}
          onChange={(e) => {
            setFork(+e.target.value);
            list(undefined);
          }}
        >
          {Array.from({ length: s.months }, (_, i) => i)
            .filter((i) => i >= s.branches[idx].fork)
            .map((i) => (
              <option key={i} value={i}>
                {monthAt(s.start, i)}
              </option>
            ))}
        </select>
      </label>
      <button disabled={s.branches.length >= 12} onClick={() => makeFork()}>
        Fork branch
      </button>
      <h4>Cash comparison</h4>
      <p>
        {s.branches[idx].name} · closing {money(end.cash)} · minimum{" "}
        {money(min)} · baseline closing {money(baseline.cash)}.
      </p>
      <svg
        viewBox="0 0 720 200"
        width="100%"
        role="img"
        aria-label="Monthly cash comparison on a shared scale"
      >
        <line
          x1="24"
          x2="696"
          y1={180 - (160 * (0 - lo)) / (hi - lo)}
          y2={180 - (160 * (0 - lo)) / (hi - lo)}
          stroke="#fa8396"
          strokeDasharray="4 5"
        />
        <polyline
          points={points(base)}
          fill="none"
          stroke="#b99aff"
          strokeWidth={2}
        />
        <polyline
          points={points(rows)}
          fill="none"
          stroke="#78f6d3"
          strokeWidth={3}
        />
      </svg>
      <p>Violet · baseline. Mint · selected branch. Dashed line · zero cash.</p>
      <details>
        <summary>Relationship evidence</summary>
        <p>
          These links describe assumptions used by the model. Evidence labels
          and confidence are your assessments. A source reference does not
          establish causality.
        </p>
        <figure aria-label="Model relationships">
          <div className="op-controls">
            <span>Price → Sales demand</span>
            <span>Staff → Product capacity</span>
            <span>Procurement → Fulfilled volume</span>
            <span>Delivery → Fulfilled volume</span>
            <span>Fulfilled volume → Earned sales → Cash receipts</span>
          </div>
          <figcaption>
            Selected branch ·{" "}
            {rows.filter((r) => r.bottlenecks.length > 0).length} months with a
            capacity constraint.
          </figcaption>
        </figure>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const result = relationshipEvidenceSchema.safeParse(evidence);
            if (!result.success) {
              say("Add a source reference for each estimated or study link.");
              return;
            }
            commit({ ...s, evidence: result.data });
          }}
        >
          {(Object.keys(relationships) as (keyof RelationshipEvidence)[]).map(
            (k) => (
              <fieldset key={k}>
                <legend>{relationships[k].label}</legend>
                <p>
                  {relationships[k].unit}
                  {k === "collection"
                    ? " · " + draft.lag + " month delay in draft"
                    : ""}
                </p>
                <label>
                  Evidence basis
                  <select
                    value={evidence[k].basis}
                    onChange={(e) =>
                      editEvidence({
                        ...evidence,
                        [k]: {
                          ...evidence[k],
                          basis: e.target
                            .value as RelationshipEvidence[typeof k]["basis"],
                        },
                      })
                    }
                  >
                    {["Assumed", "Estimated", "Study"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Confidence
                  <select
                    value={evidence[k].confidence}
                    onChange={(e) =>
                      editEvidence({
                        ...evidence,
                        [k]: {
                          ...evidence[k],
                          confidence: e.target
                            .value as RelationshipEvidence[typeof k]["confidence"],
                        },
                      })
                    }
                  >
                    {["Low", "Medium", "High"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Source reference{" "}
                  <input
                    maxLength={300}
                    value={evidence[k].source}
                    required={evidence[k].basis !== "Assumed"}
                    onChange={(e) =>
                      editEvidence({
                        ...evidence,
                        [k]: { ...evidence[k], source: e.target.value },
                      })
                    }
                  />
                </label>
                <label>
                  Reason or limitation{" "}
                  <input
                    maxLength={300}
                    value={evidence[k].reason}
                    onChange={(e) =>
                      editEvidence({
                        ...evidence,
                        [k]: { ...evidence[k], reason: e.target.value },
                      })
                    }
                  />
                </label>
              </fieldset>
            ),
          )}
          <button type="submit">Save relationship evidence</button>
        </form>
      </details>
      <details>
        <summary>Inspect department constraints</summary>
        <p>
          Sales requests pass through product, procurement and delivery
          capacity. Finance receives the fulfilled volume after the collection
          delay. Capacity figures use ₹ lakh at the reference price.
        </p>
        <div className="table">
          <table>
            <thead>
              <tr>
                {[
                  "Month",
                  "Demand",
                  "Product",
                  "Procurement",
                  "Delivery",
                  "Fulfilled",
                  "Constraint",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.month}>
                  <th>{r.month}</th>
                  {[
                    r.requested,
                    r.capacity,
                    r.supplyCapacity,
                    r.deliveryCapacity,
                    r.fulfilled,
                  ].map((v, i) => (
                    <td key={i}>{money(v)}</td>
                  ))}
                  <td>{r.bottlenecks.join(", ") || "None"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>Inspect monthly cash reconciliation</summary>
        <div className="table">
          <table>
            <thead>
              <tr>
                {[
                  "Month",
                  "Opening",
                  "Receipts",
                  "Costs",
                  "Borrowed",
                  "Principal",
                  "Cash",
                  "Debt",
                  "Receivables",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.month}>
                  <th>{r.month}</th>
                  {[
                    r.opening,
                    r.receipts,
                    r.cost,
                    r.borrowed,
                    r.principal,
                    r.cash,
                    r.debt,
                    r.receivable,
                  ].map((v, i) => (
                    <td key={i}>{money(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>Search staff and price decisions</summary>
        <p>
          Tests 99 combinations from the selected fork date. Results use the
          same deterministic model.
        </p>
        <label>
          Minimum cash (₹ lakh)
          <input
            type="number"
            value={floor}
            onChange={(e) => {
              setFloor(+e.target.value);
              list(undefined);
            }}
          />
        </label>
        <label>
          Minimum total earned revenue (₹ lakh)
          <input
            type="number"
            min={0}
            value={target}
            onChange={(e) => {
              setTarget(+e.target.value);
              list(undefined);
            }}
          />
        </label>
        <label>
          Rank by
          <select
            value={objective}
            onChange={(e) => {
              goal(e.target.value as "cash" | "revenue");
              list(undefined);
            }}
          >
            <option value="cash">Closing cash</option>
            <option value="revenue">Earned revenue</option>
          </select>
        </label>
        <button
          onClick={() => {
            try {
              list(
                searchProjection(s, idx, validFork, floor, target, objective),
              );
            } catch {
              say("Check the search bounds.");
            }
          }}
        >
          Run search
        </button>
        {results && (
          <>
            <p>
              {results.checked} checked ·{" "}
              {results.candidates.length
                ? "Top feasible results"
                : "No feasible result in this grid"}
            </p>
            {results.candidates.map((c) => (
              <button
                key={c.staff + ":" + c.price}
                disabled={s.branches.length >= 12}
                onClick={() =>
                  makeFork({
                    ...driversAt(s, idx, validFork),
                    staff: c.staff,
                    price: c.price,
                  })
                }
              >
                {c.staff} staff · {c.price}% price · {money(c.closing)} cash ·
                Fork
              </button>
            ))}
          </>
        )}
      </details>
      <GraphEditor
        key={JSON.stringify(s.graph ?? [])}
        value={s.graph ?? []}
        apply={(graph) => commit({ ...s, graph })}
      />
      <GraphSensitivity s={s} branch={idx} />
      {!!s.graph?.length && (
        <details>
          <summary>Relationship calculations by month</summary>
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  {s.graph.map((n) => (
                    <th key={n.id}>{n.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.month}>
                    <th>{r.month}</th>
                    {s.graph!.map((n) => (
                      <td key={n.id}>{r.graphValues[n.id]?.toFixed(3)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      <OrganizationEditor
        key={JSON.stringify(s.organization ?? null)}
        value={s.organization}
        demand={s.demand}
        apply={(organization) => commit({ ...s, organization })}
      />
      <OptimizationStudio
        key={idx + ":" + validFork + ":" + JSON.stringify(s)}
        s={s}
        index={idx}
        fork={validFork}
        apply={(d) => makeFork(d)}
      />
      {s.organization && (
        <details>
          <summary>Department and resource allocation</summary>
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Department</th>
                  <th>Requested</th>
                  <th>Fulfilled</th>
                  <th>Fixed cost</th>
                </tr>
              </thead>
              <tbody>
                {rows.flatMap((r) =>
                  r.departments.map((d) => (
                    <tr key={r.month + d.id}>
                      <th>{r.month}</th>
                      <td>{d.name}</td>
                      <td>{money(d.requested)}</td>
                      <td>{money(d.fulfilled)}</td>
                      <td>{money(d.fixed)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Resource</th>
                  <th>Used</th>
                  <th>Capacity</th>
                </tr>
              </thead>
              <tbody>
                {rows.flatMap((r) =>
                  r.resources.map((v) => (
                    <tr key={r.month + v.id}>
                      <th>{r.month}</th>
                      <td>{v.name}</td>
                      <td>{v.used.toFixed(2)}</td>
                      <td>{v.capacity.toFixed(2)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </details>
      )}
      <details>
        <summary>Model assumptions and limits</summary>
        <p>
          Demand grows monthly and is adjusted for price and calendar
          seasonality. Product, procurement and delivery capacity limit
          fulfilled volume. Extra staff ramp linearly and incur payroll
          immediately. Variable costs use reference-price volume and margin.
          Receipts arrive after the collection delay. Existing loans repay a
          fixed monthly principal. New loans draw once at the specified month
          and start interest and principal payments the next month. Costs and
          cash movements are rounded to paise.
        </p>
        <p>
          Loan interest is included in costs. Cash equals opening cash plus
          receipts minus costs plus borrowing minus principal. Negative cash
          indicates an unfunded shortfall. These projections are illustrative
          and do not establish causal effects.
        </p>
      </details>
      <p role="status">{message}</p>
    </section>
  );
}
