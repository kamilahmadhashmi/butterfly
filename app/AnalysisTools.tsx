import { Tradeoffs } from "./Frontier";
import { fiscalPeriods, fiscalName } from "../lib/calendar";
import { useState, useMemo, useEffect } from "react";
import {
  months,
  money,
  delta,
  search,
  describe,
  type Ledger,
} from "../lib/engine";
import {
  initial,
  eventKinds,
  run,
  type Policy,
  type Experiment,
} from "../lib/worlds";
import {
  fragility,
  report,
  verify,
  fingerprint,
  version,
  narrative,
} from "../lib/evidence";
type Props = {
  l: Ledger;
  p: Policy;
  change: (q: Partial<Policy>) => void;
  fork: (p: Policy, n: string) => void;
};
export function Advanced({
  p,
  change,
}: {
  p: Policy;
  change: Props["change"];
}) {
  const fields = [
    ["loan", "Borrowing", 0, 250],
    ["apr", "Annual interest %", 0, 40],
    ["term", "Repayment months", 1, 60],
    ["lag", "Collection lag · months", 0, 6],
    ["salary", "New hire pay change %", -50, 100],
    ["contract", "Contractors", 0, 12],
    ["saving", "Monthly cost cut", 0, 25],
  ] as const;
  return (
    <details>
      <summary>Financing & workforce</summary>
      {fields.map(([k, label, min, max]) => (
        <label key={k}>
          {label} · {p[k]}
          <input
            type="range"
            min={min}
            max={max}
            value={p[k]}
            onChange={(e) => change({ [k]: +e.target.value })}
          />
        </label>
      ))}
      <p>
        Amounts in ₹ lakh, effective from the policy month. Equal monthly
        principal plus interest on the balance starts next month. Each
        contractor costs ₹1.25L per month and adds immediate capacity up to the
        original team limit.
      </p>
    </details>
  );
}
export function Drivers({ p, change, l, fork }: Props) {
  const path = run(l, p),
    end = path[11];
  const rows = fragility(l, p);
  return (
    <>
      <h3>Model relationships</h3>
      <p>
        Set the strength of each assumed effect. 100% uses the original
        coefficient. Zero disconnects that effect. These are model assumptions.
      </p>
      {(
        [
          ["payrollLink", "Hiring → payroll"],
          ["deliveryLink", "Capacity gap → lost sales"],
          ["marketingLink", "Marketing change → sales"],
        ] as const
      ).map(([k, title]) => (
        <label key={k}>
          {title} · {p[k]}%
          <input
            type="range"
            min={0}
            max={200}
            value={p[k]}
            onChange={(e) => change({ [k]: +e.target.value })}
          />
        </label>
      ))}
      <h3>Fragility map</h3>
      <p>
        {fiscalName(l,11)} cash change from {money(end.cash)}, varying one input at a
        time. Select a row to fork the test. The first nonpositive month is
        shown where applicable.
      </p>
      {rows.map((a) => (
        <button key={a.name} className="frag" onClick={() => fork(a.q, a.name)}>
          <span>{a.name}</span>
          <i
            style={{
              width:
                (Math.abs(a.gap) / Math.max(1, Math.abs(rows[0].gap))) * 100 +
                "%",
              background: a.gap < 0 ? "#ef90a8" : "#75ead2",
            }}
          />
          <span>
            {delta(a.gap)} {a.failed && "· " + a.failed}
          </span>
        </button>
      ))}
    </>
  );
}
export function Stress({ p, change, l }: Pick<Props, "p" | "change" | "l">) {
  const months = fiscalPeriods(l);
  function event(index: number, patch: Partial<Policy["events"][number]>) {
    change({
      events: p.events.map((v, i) => (i === index ? { ...v, ...patch } : v)),
    });
  }
  return (
    <>
      <details>
        <summary>Layer disruptions · {p.events.length}/8</summary>
        <p>
          Percent shocks compound in overlapping months. Frozen receipts and
          delayed funding carry forward. Primary shock comparisons keep these
          events active.
        </p>
        {p.events.map((v, i) => (
          <fieldset key={i}>
            <label>
              Event {i + 1}
              <select
                value={v.kind}
                onChange={(e) =>
                  event(i, { kind: e.target.value as typeof v.kind })
                }
              >
                {eventKinds.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Starts
              <select
                value={v.month}
                onChange={(e) => event(i, { month: +e.target.value })}
              >
                {months.map((m, j) => (
                  <option key={m} value={j}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Months · {v.duration}
              <input
                type="range"
                min={1}
                max={12}
                value={v.duration}
                onChange={(e) => event(i, { duration: +e.target.value })}
              />
            </label>
            <label>
              Impact · {v.size}%
              <input
                type="range"
                min={0}
                max={100}
                value={v.size}
                onChange={(e) => event(i, { size: +e.target.value })}
              />
            </label>
            <button
              onClick={() =>
                change({ events: p.events.filter((_, j) => i !== j) })
              }
            >
              Remove event
            </button>
          </fieldset>
        ))}
        <button
          disabled={p.events.length >= 8}
          onClick={() =>
            change({
              events: [
                ...p.events,
                { kind: "Demand loss", month: p.at, duration: 2, size: 20 },
              ],
            })
          }
        >
          Add disruption
        </button>
      </details>
      <details>
        <summary>Trial distributions</summary>
        {(["demandLaw", "prodLaw"] as const).map((k) => (
          <label key={k}>
            {k === "demandLaw" ? "Demand response" : "Capacity penalty"}
            <select
              value={p[k]}
              onChange={(e) => change({ [k]: e.target.value })}
            >
              {["Uniform", "Triangular", "Fixed"].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
        ))}
        {(
          [
            ["demandRange", "Demand ± %", 100],
            ["prodRange", "Capacity penalty ± %", 100],
            ["churnRange", "Churn ± percentage points", 20],
            ["wageRange", "Wages ± %", 50],
          ] as const
        ).map(([k, s, max]) => (
          <label key={k}>
            {s} · {p[k]}
            <input
              type="range"
              min={0}
              max={max}
              value={p[k]}
              onChange={(e) => change({ [k]: +e.target.value })}
            />
          </label>
        ))}
        <p>
          Fixed holds the coefficient at its central value. Churn and wages use
          independent triangular draws, shared between paired paths.
        </p>
      </details>
    </>
  );
}
export function Goals({ l, p, fork }: Omit<Props, "change">) {
  const closingMonth = fiscalName(l,11);
  const [target, set] = useState(30),
    [staff, hire] = useState(14),
    [floor, bound] = useState(0);
  const results = useMemo(
    () =>
      search(p.loss, target, staff, floor, l, (q) => run(l, { ...p, ...q })),
    [l, p, target, staff, floor],
  );
  return (
    <>
      <h3>Reverse search · active branch</h3>
      <p>
        Vary recruitment, timing, launch and marketing while keeping this
        branch’s other decisions and shocks. Each month must remain positive.
        Cash and receipts in ₹ lakh.
      </p>
      <div className="op-controls">
        {[
          [closingMonth + " cash", target, set],
          ["Minimum staff", staff, hire],
          [closingMonth + " receipts", floor, bound],
        ].map(([label, value, fn]) => (
          <label key={String(label)}>
            {String(label)}
            <input
              type="number"
              min={0}
              value={Number(value)}
              onChange={(e) =>
                (fn as typeof set)(Math.max(0, Number(e.target.value)))
              }
            />
          </label>
        ))}
      </div>
      <p>
        {results.found} of {results.checked} plans qualify. Changes measured
        from historical hiring, marketing and launch.
      </p>
      <Tradeoffs {...{ l, p, target, staff, floor, fork }} />
      {results.choices.map((c) => (
        <button
          className="option"
          key={c.label}
          onClick={() => fork({ ...p, ...c.p }, c.label.slice(0, 54))}
        >
          <span>
            {c.label} · {describe(c.p)} · Cash {money(c.end.cash)} · Receipts{" "}
            {money(c.end.income)}
          </span>
          Fork
        </button>
      ))}
    </>
  );
}
export function Evidence({
  x,
  idx,
  source,
  restore,
}: {
  x: Experiment;
  idx: number;
  source: (value: string) => void;
  restore: (v: Experiment) => boolean;
}) {
  const months = fiscalPeriods(x.ledger);
  const [hash, set] = useState(""),
    [message, say] = useState("");
  useEffect(() => {
    let active = true;
    set("");
    fingerprint(x, idx)
      .then((h) => {
        if (active) set(h);
      })
      .catch(() => say("Fingerprint requires secure browser access."));
    return () => {
      active = false;
    };
  }, [x, idx]);
  const p = x.branches[idx].p,
    path = run(x.ledger, p),
    end = path[11];
  async function save(csv: boolean) {
    try {
      const data = await report(x, idx),
        a = document.createElement("a");
      const text = csv
        ? [
            "Month,Earned,Collected,Cost,Equity,Borrowed,Principal,Interest,Outstanding,Receivable,Cash",
            ...path.map((r) =>
              [
                r.month,
                r.earned,
                r.income,
                r.cost,
                r.equity,
                r.borrowed,
                r.principal,
                r.interest,
                r.outstanding,
                r.receivable,
                r.cash,
              ].join(","),
            ),
          ].join("\r\n")
        : JSON.stringify(data, null, 2);
      a.download =
        "Butterfly-" + data.fingerprint.slice(0, 10) + (csv ? ".csv" : ".json");
      a.href = URL.createObjectURL(
        new Blob([text], { type: csv ? "text/csv" : "application/json" }),
      );
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch {
      say("Report unavailable. Check browser permissions.");
    }
  }
  return (
    <>
      <h3>Evidence & reproducibility</h3>
      {x.ledger.provenance && (
        <section>
          <h4>Ledger sources</h4>
          <p>
            {x.ledger.provenance.name}
            {x.ledger.provenance.sheet
              ? " · Sheet " + x.ledger.provenance.sheet
              : ""}
            . Locations refer to extracted text and columns.
          </p>
          {x.ledger.provenance.months.map((ref, i) => (
            <p key={i}>
              {months[i]} · Receipts{" "}
              {ref.income.page ? "page " + ref.income.page + ", " : ""}line{" "}
              {ref.income.line}, column {ref.income.column}
              {ref.income.edited ? " (edited)" : ""} · Costs{" "}
              {ref.cost.page ? "page " + ref.cost.page + ", " : ""}line{" "}
              {ref.cost.line}, column {ref.cost.column}
              {ref.cost.edited ? " (edited)" : ""}
            </p>
          ))}
        </section>
      )}
      <h4>{fiscalName(x.ledger,11)} cash bridge</h4>
      <p>
        Each line adds one group of changes to history. Interactions are
        attributed to the later group, so changing order can change individual
        contributions.
      </p>
      {(() => {
        let q = initial(),
          previous = run(x.ledger, q)[11].cash;
        const groups: [string, (keyof Policy)[]][] = [
          [
            "Staff and delivery",
            [
              "start",
              "hires",
              "loss",
              "contract",
              "salary",
              "payrollLink",
              "deliveryLink",
              "at",
            ],
          ],
          ["Launch and marketing", ["launch", "budget", "marketingLink"]],
          [
            "Customer decisions",
            [
              "price",
              "market",
              "retain",
              "accounts",
              "churn",
              "cac",
              "elasticity",
            ],
          ],
          ["Cash management", ["loan", "apr", "term", "fund", "saving", "lag"]],
          ["External environment", ["events", "shock", "severity"]],
        ];
        return groups.map(([label, keys]) => {
          q = { ...q, ...Object.fromEntries(keys.map((k) => [k, p[k]])) };
          const now = run(x.ledger, q)[11].cash,
            change = now - previous;
          previous = now;
          return (
            <p key={label}>
              {label} · {delta(change)} → {money(now)}
            </p>
          );
        });
      })()}
      <p>
        {version} · SHA-256 · {hash}
      </p>
      <label className="screen-only">
        Source reference or assumption note
        <input
          value={x.source || ""}
          maxLength={300}
          onChange={(e) => source(e.target.value)}
        />
      </label>
      <p>
        Source · {x.source || "No external reference supplied"}. Outstanding
        principal {money(end.outstanding)} · Uncollected {money(end.receivable)}
        . Interest is an expense. Principal payments reduce net financing.
      </p>
      <button onClick={() => save(false)}>Download audit JSON</button>
      <button onClick={() => save(true)}>Download monthly CSV</button>
      <details className="screen-only">
        <summary>Verify an audit file</summary>
        <p>
          Recomputes the fingerprint, all monthly rows and trial summary. This
          checks consistency, not author identity.
        </p>
        <input
          aria-label="Verify report"
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              if (f.size > 500000) throw Error();
              const checked = await verify(JSON.parse(await f.text()));
              say("Verified · " + checked.fingerprint);
              if (confirm("Load the verified experiment?"))
                restore(checked.experiment);
            } catch {
              say("Verification failed. Check version, inputs and outputs.");
            }
          }}
        />
      </details>
      <p role="status">{message}</p>
      <details>
        <summary>Complete branch settings</summary>
        <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {JSON.stringify(p, null, 2)}
        </pre>
      </details>
    </>
  );
}
export function Notes({ text }: { text: string }) {
  const facts = narrative(text);
  return facts.length ? (
    <>
      <h3>Detected evidence</h3>
      <p>Review each source sentence. No missing cash flows are inferred.</p>
      {facts.map((f, i) => (
        <details key={i}>
          <summary>
            {f.month} · {f.label} · {f.value}
          </summary>
          <p>{f.evidence}</p>
        </details>
      ))}
    </>
  ) : null;
}
