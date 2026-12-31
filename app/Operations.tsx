import { useState, useMemo, useEffect } from "react";
import {
  project,
  defaults,
  calibrate,
  impact,
  settings,
  frontier,
  type Settings,
} from "../lib/operations";
import { money, delta, months, type Ledger } from "../lib/engine";
import type { Policy } from "../lib/worlds";
import { readSnapshot } from "../lib/feed";
import ProjectionStudio from "./ProjectionStudio";
import type { Projection } from "../lib/projection-schema";
import { fiscalName, fiscalPeriods } from "../lib/calendar";
type Handle = { getFile: () => Promise<File> };
export default function Operations({
  l,
  p,
  seed,
  projection,
  saveProjection,
}: {
  l: Ledger;
  p: Policy;
  seed: number;
  projection?: Projection;
  saveProjection: (p: Projection) => void;
}) {
  const [s, set] = useState(defaults),
    [control, input] = useState(""),
    [at, cut] = useState(6),
    [bias, assumeBias] = useState(0),
    [feed, link] = useState<Handle>(),
    [live, update] = useState<Ledger>(),
    [freshness, setFreshness] = useState<{
      capturedAt?: string;
      stale: boolean;
    }>(),
    [msg, say] = useState(""),
    [grid, list] = useState<ReturnType<typeof frontier>>([]);
  const ledger = live || l;
  useEffect(() => {
    if (!feed) return;
    let done = false,
      busy = false;
    async function read() {
      if (done || busy || !feed || document.hidden) return;
      busy = true;
      try {
        const f = await feed.getFile();
        if (f.size > 50000) throw Error();
        const next = readSnapshot(JSON.parse(await f.text()));
        if (!done) {
          update(next.ledger);
          setFreshness(next);
          say("Local feed · refreshed " + new Date().toLocaleTimeString());
        }
      } catch {
        if (!done) {
          say("Feed unavailable or invalid. Reverted to Lab ledger.");
          update(undefined);
          setFreshness(undefined);
          link(undefined);
        }
      } finally {
        busy = false;
      }
    }
    read();
    const timer = setInterval(read, 10000);
    return () => {
      done = true;
      clearInterval(timer);
    };
  }, [feed]);
  const result = useMemo(
    () => project(ledger, p, s, seed),
    [ledger, p, s, seed],
  );
  useEffect(() => list([]), [s, result]);
  const fit = calibrate(ledger.income),
    end = result.bands[s.months - 1];
  const min = Math.min(0, ...result.bands.flat()),
    max = Math.max(1, ...result.bands.flat());
  const points = (k: number) =>
    result.bands.map((v, i) =>
      [
        18 + (i * 684) / (s.months - 1),
        14 + (177 * (max - v[k])) / (max - min),
      ].join(","),
    );
  const values = control
    .trim()
    .split(/[\s,;]+/)
    .map(Number);
  const did =
    values.length === 12 &&
    values.every((v) => Number.isFinite(v) && v >= 0 && v <= 1e6)
      ? impact(ledger.income, values, at)
      : null;
  const fields: [
    Exclude<keyof Settings, "domain">,
    string,
    number,
    number,
    number?,
  ][] = [
    ["months", "Horizon in months", 6, 60],
    ["hires", "Extra staff", 0, 20],
    ["margin", "Gross margin %", 0, 100],
    ["supply", "Supplier availability %", 0, 100],
    ["growth", "Monthly demand growth %", -10, 10, 0.5],
    ["correlation", "Demand / supply correlation", -1, 1, 0.1],
  ];
  return (
    <>
      <ProjectionStudio
        ledger={ledger}
        policy={p}
        initial={projection}
        onChange={saveProjection}
      />
      <h3>Operating plan · {ledger.label}</h3>
      <p>
        Start from the active policy’s {fiscalName(ledger,11)} balance. These settings are
        local to this view. Cash in ₹ lakh.
      </p>
      <label>
        Business model
        <select
          value={s.domain}
          onChange={(e) =>
            set(settings.parse({ ...s, domain: e.target.value }))
          }
        >
          {["Software", "Distribution", "Services"].map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </label>
      <div className="op-controls">
        {fields.map(([k, label, min, max, step]) => (
          <label key={k}>
            {label} · {s[k]}
            <input
              type="range"
              min={min}
              max={max}
              step={step || 1}
              value={s[k]}
              onChange={(e) => set({ ...s, [k]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <h3>
        Month {s.months} · {money(end[1])} median cash
      </h3>
      <svg
        viewBox="0 0 720 218"
        role="img"
        aria-label="Projected monthly cash, median and 90 percent interval"
        width="100%"
      >
        <path
          d={"M18 " + (14 + (177 * max) / (max - min)) + "h684"}
          stroke="#ff8d95"
          strokeDasharray="4 6"
        />
        <polygon
          fill="#ae88ff"
          opacity=".29"
          points={[...points(0), ...points(2).reverse()].join(" ")}
        />
        <polyline
          fill="none"
          stroke="#75edd3"
          strokeWidth={3}
          points={points(1).join(" ")}
        />
        <text fill="#d7c7ff" x="18" y="213">
          Month 1
        </text>
        <text fill="#d7c7ff" x="702" y="213" textAnchor="end">
          Month {s.months}
        </text>
      </svg>
      <p>
        Central 90% · {money(end[0])} to {money(end[2])}. {result.alive} of 300
        paths stayed positive from {fiscalName(ledger,11)}. Mean delivered sales{" "}
        {money(result.fulfilled)}, lost demand {money(result.lost)}, closing
        backlog {money(result.backlog)}.
      </p>
      <button onClick={() => list(frontier(ledger, p, s, seed))}>
        Compare workforce plans
      </button>
      {!!grid.length && (
        <>
          <p>
            Plans where no other tested option improves one outcome without
            worsening another. Pick one to inspect.
          </p>
          {grid.map((a) => (
            <button key={a.hires} onClick={() => set({ ...s, hires: a.hires })}>
              +{a.hires} staff · {money(a.cash)} median · {money(a.sales)} sales
              · {a.safe}/300 positive
            </button>
          ))}
        </>
      )}
      <details>
        <summary>How sales, delivery and finance interact</summary>
        <p>
          Sales grows from {fiscalName(ledger,11)}, with monthly demand noise fitted to
          deviations from a linear revenue trend. Supply noise has 12 percentage
          points of spread. The correlation control couples their Gaussian
          shocks. Delivery starts with 12% headroom. New hires ramp over four
          months at ₹10L per eleven people per month. Distribution carries up to
          two months of inventory, services retain 60% of unmet orders, and
          software exposes 10% of capacity to supply variations. Finance holds
          estimated fixed expense constant and applies gross margin to delivered
          orders. It carries forward {fiscalName(ledger,11)} receivables, collection timing and
          debt repayments. Prior shocks end at the fiscal close. No new funding. These
          are illustrative operating assumptions.
        </p>
        <p>
          Fitted monthly trend {delta(fit.slope)} · residual deviation{" "}
          {money(fit.sigma)} · rolling {fiscalName(ledger,9)}–{fiscalName(ledger,11)} forecast error{" "}
          {money(fit.error)}. Seed {seed}.
        </p>
      </details>
      <details>
        <summary>Estimate an intervention with a comparison group</summary>
        <p>
          Enter {fiscalName(ledger,0)}–{fiscalName(ledger,11)} revenue from a comparable untreated group in
          lakh. The estimate compares the change in recorded sales against that
          group. Use only with parallel trends, no spillovers and no
          simultaneous group-specific shock.
        </p>
        <input
          aria-label="Comparison group"
          value={control}
          onChange={(e) => input(e.target.value)}
          placeholder="12 monthly amounts, separated by spaces"
        />
        <label>
          First affected month
          <select value={at} onChange={(e) => cut(+e.target.value)}>
            {fiscalPeriods(ledger).slice(4, 11).map((v, i) => (
              <option value={i + 4} key={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {did ? (
          <>
            <p>
              Difference in differences · {delta(did.estimate)} per month.
              Pre-period placebo · {delta(did.placebo)}. A large placebo casts
              doubt on parallel trends. A small one cannot establish causality.
            </p>
            <p>
              Pre-period group gap trend · {delta(did.pretrend)} per month per
              month.
            </p>
            <label>
              Assumed unobserved bias in ₹ lakh per month
              <input
                type="number"
                min={-1000000}
                max={1000000}
                step="any"
                value={bias}
                onChange={(e) =>
                  assumeBias(
                    Math.max(
                      -1000000,
                      Math.min(1000000, Number(e.target.value) || 0),
                    ),
                  )
                }
              />
            </label>
            <p>
              Estimate after subtracting assumed bias ·{" "}
              {delta(did.estimate - bias)}. This sensitivity calculation uses
              your assumption and does not establish a causal effect.
            </p>
          </>
        ) : (
          <p>Enter exactly twelve nonnegative values.</p>
        )}
      </details>
      <details>
        <summary>Connect a local data export</summary>
        <p>
          Choose a versioned JSON snapshot updated by another system. This
          browser reads it every ten seconds while visible. It affects this view
          only. Include a capturedAt timestamp and a ledger with twelve monthly
          amounts. Older plain ledgers also work, with unknown freshness.
        </p>
        <a
          href="#snapshot"
          onClick={(e) => {
            e.currentTarget.href =
              "data:application/json;charset=utf-8," +
              encodeURIComponent(
                JSON.stringify(
                  {
                    version: 1,
                    capturedAt: new Date().toISOString(),
                    ledger: l,
                  },
                  null,
                  2,
                ),
              );
          }}
          download="butterfly-snapshot.json"
        >
          Download timestamped snapshot template
        </a>
        <button
          onClick={async () => {
            if (feed) {
              link(undefined);
              update(undefined);
              setFreshness(undefined);
              say("");
              return;
            }
            try {
              const picker = (
                window as unknown as {
                  showOpenFilePicker: () => Promise<Handle[]>;
                }
              ).showOpenFilePicker;
              if (!picker) {
                say("Use a desktop browser with local file access.");
                return;
              }
              const [handle] = await picker.call(window);
              link(handle);
            } catch {
              say("No file connected.");
            }
          }}
        >
          {feed ? "Disconnect feed" : "Watch ledger file"}
        </button>
        <p role="status">{msg}</p>
        {freshness && (
          <p role="status">
            {freshness.capturedAt
              ? `Snapshot captured ${freshness.capturedAt}${freshness.stale ? " · Stale, older than 24 hours" : " · Within 24 hours"}`
              : "Snapshot age unknown · Add a capturedAt timestamp to track freshness."}
          </p>
        )}
      </details>
    </>
  );
}
