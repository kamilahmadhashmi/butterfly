import { useMemo, useState } from "react";
import {
  simulate,
  type Plan,
  type Ledger,
  money,
  delta,
  possible,
} from "../lib/engine";
export default function Sensitivity({
  plan,
  ledger,
  edit,
}: {
  plan: Plan;
  ledger: Ledger;
  edit: (p: Plan) => void;
}) {
  const [focus, choose] = useState<{ hires: number; budget: number } | null>(
    null,
  );
  const cells = useMemo(
    () =>
      Array.from({ length: 132 }, (_, i) => {
        const p = { ...plan, hires: i % 12, budget: 10 - Math.floor(i / 12) };
        if (!possible(p)) return null;
        const rows = simulate(p, ledger);
        return {
          p,
          end: rows[11],
          trough: Math.min(...rows.map((r) => r.cash)),
        };
      }),
    [plan, ledger],
  );
  const current = cells[(10 - plan.budget) * 12 + plan.hires]!;
  const active = focus
    ? cells[(10 - focus.budget) * 12 + focus.hires] || current
    : current;
  const max = Math.max(1, ...cells.map((c) => Math.abs(c?.end.cash || 0)));
  return (
    <div className="sensitivity">
      <div className="spread">
        <h2>Hiring vs. marketing</h2>
        <small>December cash · ₹ lakh</small>
      </div>
      <p>
        Pick a cell to preview a plan. Timing and the revenue penalty stay
        fixed. A dot marks a cash shortfall in at least one month.
      </p>
      <div className="heat-legend">
        <span>Monthly marketing ↓</span>
        <span>Hires →</span>
      </div>
      <div
        className="heat-scroll"
        tabIndex={0}
        aria-label="Cash sensitivity by hires and monthly marketing"
      >
        <div className="heat">
          <small>₹L</small>
          {Array.from({ length: 12 }, (_, i) => (
            <small key={i}>{i}</small>
          ))}
          {cells.map((c, i) => (
            <div className="heat-cell" key={i}>
              {i % 12 === 0 && <small>{10 - Math.floor(i / 12)}</small>}
              {c ? (
                <button
                  aria-label={
                    c.p.hires +
                    " hires, " +
                    money(c.p.budget) +
                    " marketing, " +
                    money(c.end.cash) +
                    " closing cash" +
                    (c.trough <= 0 ? ", shortfall" : "")
                  }
                  aria-pressed={c === active}
                  onClick={() => choose(c.p)}
                  style={{
                    background:
                      "rgba(" +
                      (c.end.cash > 0 ? "36,167,130," : "197,56,92,") +
                      (0.1 + (0.49 * Math.abs(c.end.cash)) / max) +
                      ")",
                  }}
                >
                  {+c.end.cash.toFixed(1)}
                  {c.trough <= 0 && <i />}
                </button>
              ) : (
                <span title="Incompatible with an August launch">—</span>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="heat-result">
        <div>
          <small>
            {active.p.hires} hires · {money(active.p.budget)} monthly marketing
          </small>
          <h3>
            {money(active.end.cash)}{" "}
            <small>
              {delta(active.end.cash - current.end.cash)} vs. current plan
            </small>
          </h3>
          <small>Lowest monthly balance {money(active.trough)}</small>
        </div>
        <button
          className="primary"
          disabled={current === active}
          onClick={() => {
            edit(active.p);
            choose(null);
          }}
        >
          Use this plan
        </button>
      </div>
    </div>
  );
}
