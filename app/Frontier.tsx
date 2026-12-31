import { useMemo, useState } from "react";
import { money, type Ledger } from "../lib/engine";
import { fiscalPeriods, fiscalName } from "../lib/calendar";
import { type Policy, type Experiment } from "../lib/worlds";
import { frontier, scoreboard, replayRisk } from "../lib/frontier";

export function Tradeoffs({
  l,
  p,
  target,
  staff,
  floor,
  fork,
}: {
  l: Ledger;
  p: Policy;
  target: number;
  staff: number;
  floor: number;
  fork: (q: Policy, n: string) => void;
}) {
  const months = fiscalPeriods(l);
  const { best, qualified, checked, keys } = useMemo(
    () => frontier(l, p, target, staff, floor),
    [l, p, target, staff, floor],
  );
  const labels = {
    hires: "Hires",
    start: "Hiring month",
    launch: "Launch",
    price: "Price change",
    budget: "Campaign",
    market: "Acquisition",
    retain: "Retention",
    lag: "Collection lag",
    contract: "Contractors",
  };
  return (
    <details className="prism">
      <summary>Explore trade-offs · nine controls</summary>
      <p>
        Apply the goals above to a separate grid. Try up to two changes to
        hiring, start, launch, campaign, price, acquisition, retention,
        contractors or collection lag. Financing stays fixed. Other assumptions,
        including whether faster collection is feasible, are yours to verify.
      </p>
      <b>
        {qualified} of {checked} qualify · {best.length} efficient plans
      </b>
      <p>
        Each plan below is unbeaten on the combination of higher {fiscalName(l,11)} cash,
        higher {fiscalName(l,11)} receipts and fewer changes. This is a sample of possible
        decisions.
      </p>
      {best.map((v, i) => (
        <div className="prismRow" key={i}>
          <strong>
            {keys
              .filter((k) => p[k] !== v.q[k])
              .map(
                (k) =>
                  labels[k] +
                  " " +
                  (k === "launch" || k === "start"
                    ? months[v.q[k]]
                    : k === "price"
                      ? v.q[k] + "%"
                      : k === "lag"
                        ? v.q[k] + " mo"
                        : k === "budget" || k === "market" || k === "retain"
                          ? money(v.q[k])
                          : v.q[k]),
              )
              .join(" · ") || "Active plan"}
          </strong>
          <p>
            Cash {money(v.cash)} · Receipts {money(v.income)} · Lowest balance{" "}
            {money(v.low)} · Staff {v.staff}
          </p>
          {v.count > 0 && (
            <button onClick={() => fork(v.q, "Trade-off " + (i + 1))}>
              Fork trade-off {i + 1}
            </button>
          )}
        </div>
      ))}
      {!best.length && (
        <p>Try relaxing a goal or use the wider hiring grid below.</p>
      )}
    </details>
  );
}

export function HistoryRisk({
  l,
  p,
  seed,
}: {
  l: Ledger;
  p: Policy;
  seed: number;
}) {
  const v = useMemo(() => replayRisk(l, p, seed), [l, p, seed]);
  return (
    <section className="prism">
      <h3>Stress from your ledger</h3>
      <strong>{v.safe} / 500 paths stay above zero</strong>
      <p>
        {fiscalName(l,11)} cash · P10 {money(v.low)} · Median {money(v.median)} · P90{" "}
        {money(v.high)}
      </p>
      <details>
        <summary>How the ledger shapes this test</summary>
        <p>
          {fiscalName(l,0)} stays fixed. For each later month we draw one of eleven
          historical pairs of revenue and cost changes, subtract the average
          changes and add the deviations to that month’s ledger, with a floor of
          zero. Then we rerun this branch. Seed {seed}. The pairs preserve
          co-movement but ignore seasonality and persistence. This small sample
          tests sensitivity, not future odds.
        </p>
      </details>
    </section>
  );
}

export function CompareAll({
  x,
  idx,
  choose,
}: {
  x: Experiment;
  idx: number;
  choose: (i: number) => void;
}) {
  const months = fiscalPeriods(x.ledger);
  const [sort, set] = useState<"cash" | "low" | "receipts">("low");
  const rows = useMemo(
    () => scoreboard(x).sort((a, b) => b[sort] - a[sort]),
    [x, sort],
  );
  const all = rows.flatMap((r) => r.series),
    min = Math.min(0, ...all),
    max = Math.max(0, ...all),
    y = (n: number) => 96 - (90 * (n - min)) / (max - min || 1);
  return (
    <details className="prism">
      <summary>Compare all branches · {rows.length}</summary>
      <label>
        Rank by{" "}
        <select
          value={sort}
          onChange={(e) => set(e.target.value as typeof sort)}
        >
          <option value="low">Lowest monthly balance</option>
          <option value="cash">{fiscalName(x.ledger,11)} cash</option>
          <option value="receipts">{fiscalName(x.ledger,11)} receipts</option>
        </select>
      </label>
      <p>
        {fiscalName(x.ledger,0)} → {fiscalName(x.ledger,11)} · Cash on a shared scale. The dashed line marks zero.
        Check debt before choosing a higher balance.
      </p>
      {rows.map((r) => (
        <div key={r.id} className="prismRow">
          <button aria-pressed={idx === r.id} onClick={() => choose(r.id)}>
            {r.id + 1} · {r.name}
            {idx === r.id ? " · Active" : ""}
          </button>
          <svg
            width="100%"
            height="90"
            viewBox="0 0 330 100"
            aria-hidden="true"
            preserveAspectRatio="none"
          >
            <path
              d={"M0 " + y(0) + " H330"}
              stroke="#a499bb"
              strokeDasharray="4 4"
            />
            <polyline
              pathLength="1"
              points={r.series.map((n, i) => i * 30 + "," + y(n)).join(" ")}
              stroke={r.low <= 0 ? "#ffa998" : "#84e6cf"}
              strokeWidth="2.5"
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <strong>
            Low {money(r.low)} in {months[r.month]} · {fiscalName(x.ledger,11)} {money(r.cash)}
          </strong>
          <p>
            {fiscalName(x.ledger,11)} receipts {money(r.receipts)} · Outstanding loan{" "}
            {money(r.debt)}
          </p>
        </div>
      ))}
    </details>
  );
}

import { ledgerSchema } from "../lib/engine";
export function ReviewLedger({
  draft,
  apply,
}: {
  draft: Ledger;
  apply: (l: Ledger) => void;
}) {
  const months = fiscalPeriods(draft);
  const [error, warn] = useState("");
  return (
    <form
      key={JSON.stringify(draft)}
      style={{ display: "block" }}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const read = (name: string) => Number(f.get(name));
        const v = ledgerSchema.safeParse({
          ...draft,
          label: String(f.get("label")).trim(),
          opening: read("opening"),
          income: months.map((m) => read(m + " income")),
          cost: months.map((m) => read(m + " cost")),
        });
        if (!v.success)
          return warn(
            "Check case name and amounts. Opening cash must be positive and every amount at most 1,000,000 lakh.",
          );
        warn("");
        apply(v.data);
      }}
    >
      <p>
        Check every extracted figure against the source. Correct errors here
        before replacing your Lab case. All values below are in lakh.
      </p>
      <label>
        Case name
        <input
          name="label"
          defaultValue={draft.label}
          maxLength={60}
          required
        />
      </label>

      <label>
        Opening cash
        <input
          name="opening"
          type="number"
          min="0"
          step="any"
          required
          defaultValue={draft.opening}
        />
      </label>
      {months.map((m, i) => (
        <div key={m} className="op-controls">
          {(["income", "cost"] as const).map((k) => (
            <label key={k}>
              {m} {k}
              <input
                required
                name={m + " " + k}
                type="number"
                min="0"
                step="any"
                defaultValue={draft[k][i]}
              />
            </label>
          ))}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
      <button type="submit">Use reviewed case</button>
    </form>
  );
}
