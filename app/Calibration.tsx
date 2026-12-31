"use client";
import { useMemo, useState } from "react";
import { calibrationReport, type Metric } from "../lib/calibration";
import { money, type Ledger } from "../lib/engine";
import { fiscalName } from "../lib/calendar";
export default function Calibration({ ledger }: { ledger: Ledger }) {
  const [metric, select] = useState<Metric>("Net movement");
  const { selected, candidates } = useMemo(
    () => calibrationReport(ledger, metric),
    [ledger, metric],
  );
  return (
    <section className="prism">
      <h3>Historical forecast check</h3>
      <label>
        Measure{" "}
        <select
          value={metric}
          onChange={(e) => select(e.target.value as Metric)}
        >
          {(["Net movement", "Receipts", "Costs"] as const).map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <p>
        Compare one month forecasts. {fiscalName(ledger,6)} to {fiscalName(ledger,8)} selects the method.
        {" "}{fiscalName(ledger,9)} to {fiscalName(ledger,11)} checks it on months excluded from selection.
      </p>
      <strong>Selected method · {selected.method}</strong>
      {candidates.map((c) => (
        <div key={c.method} className="prismRow">
          <b>{c.method}</b>
          <p>
            Selection error {money(c.validation)} · Holdout error{" "}
            {money(c.holdout)} · Holdout bias {money(c.bias)}
          </p>
        </div>
      ))}
      <details>
        <summary>Inspect selected forecasts</summary>
        {selected.rows.map((r) => (
          <p key={r.month}>
            {r.month} · {r.index < 9 ? "Selection" : "Holdout"} · Actual{" "}
            {money(r.actual)} · Forecast {money(r.estimate)}
          </p>
        ))}
      </details>
      <p>
        Error is mean absolute error in ₹ lakh. Positive bias means
        overprediction. Each forecast uses only earlier months. This short
        history cannot establish seasonality or causal effects.
      </p>
    </section>
  );
}
