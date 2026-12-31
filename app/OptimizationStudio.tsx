"use client";
import { useEffect, useRef, useState } from "react";
import {
  optimizeProjection,
  searchFields,
  type Projection,
  type SearchAxis,
  type SearchField,
  type Drivers,
  type SearchMethod,
} from "../lib/projection";
import { money } from "../lib/engine";
const presets: Record<SearchField, [number, number, number]> = {
  staff: [0, 10, 2],
  price: [-10, 10, 5],
  growth: [0, 3, 1],
  margin: [40, 80, 10],
  supply: [70, 100, 10],
  lag: [0, 3, 1],
  fixed: [0, 10, 5],
  borrow: [0, 50, 25],
};
function axis(field: SearchField): SearchAxis {
  const [min, max, step] = presets[field];
  return { field, min, max, step };
}
export default function OptimizationStudio({
  s,
  index,
  fork,
  apply,
}: {
  s: Projection;
  index: number;
  fork: number;
  apply: (d: Drivers) => void;
}) {
  const [axes, setAxes] = useState<SearchAxis[]>([
    axis("staff"),
    axis("price"),
    axis("supply"),
  ]);
  const [limits, setLimits] = useState({
    cashFloor: 0,
    revenueFloor: 0,
    debtCeiling: 1e8,
    unmetCeiling: 1e9,
  });
  const [objective, setObjective] = useState<"cash" | "revenue" | "minimum">(
    "cash",
  );
  const [method, setMethod] = useState<SearchMethod>("grid");
  const [budget, setBudget] = useState(2048);
  const [result, show] = useState<ReturnType<typeof optimizeProjection>>();
  const [error, warn] = useState("");
  const [busy, setBusy] = useState(false);
  const worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  function stop() {
    worker.current?.terminate();
    worker.current = null;
    setBusy(false);
  }
  function runSearch() {
    stop();
    warn("");
    show(undefined);
    try {
      const w = new Worker(
        new URL("../lib/projection-search.worker.ts", import.meta.url),
      );
      worker.current = w;
      setBusy(true);
      w.onmessage = ({
        data,
      }: MessageEvent<{
        result?: ReturnType<typeof optimizeProjection>;
        error?: string;
      }>) => {
        if (data.error) warn(data.error);
        else show(data.result);
        stop();
      };
      w.onerror = () => {
        warn("Search could not start. Check browser worker support.");
        stop();
      };
      w.postMessage({ s, index, fork, axes, limits, objective, method, budget });
    } catch (e) {
      warn((e as Error).message);
      stop();
    }
  }
  function update(i: number, patch: Partial<SearchAxis>) {
    setAxes(axes.map((a, j) => (i === j ? { ...a, ...patch } : a)));
    show(undefined);
  }
  return (
    <details>
      <summary>Advanced multi-variable optimization</summary>
      <p>
        Search up to eight decision ranges. Exact grid search checks every
        combination up to 4,096. Adaptive search samples and refines larger
        grids within a chosen budget and cannot guarantee the global best.
        Graph outputs override matching search fields.
      </p>
      <fieldset disabled={busy}>
        <legend>Search settings</legend>
        <label>
          Search method{" "}
          <select aria-label="Search method" value={method} onChange={(e) => {
            setMethod(e.target.value as SearchMethod);
            show(undefined);
          }}>
            <option value="grid">Exact grid</option>
            <option value="adaptive">Adaptive sampling</option>
          </select>
        </label>
        {method === "adaptive" && <label>
          Evaluation budget{" "}
          <select aria-label="Evaluation budget" value={budget} onChange={(e) => {
            setBudget(+e.target.value);
            show(undefined);
          }}>
            {[512, 2048, 4096].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>}
        {axes.map((a, i) => (
          <fieldset key={i}>
            <legend>Decision {i + 1}</legend>
            <label>
              Driver{" "}
              <select
                value={a.field}
                onChange={(e) => {
                  setAxes(
                    axes.map((v, j) =>
                      j === i ? axis(e.target.value as SearchField) : v,
                    ),
                  );
                  show(undefined);
                }}
              >
                {searchFields.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            {(["min", "max", "step"] as const).map((k) => (
              <label key={k}>
                {k}
                <input
                  type="number"
                  step="any"
                  value={a[k]}
                  onChange={(e) => update(i, { [k]: +e.target.value })}
                />
              </label>
            ))}
            <button
              disabled={axes.length === 1}
              onClick={() => {
                setAxes(axes.filter((_, j) => j !== i));
                show(undefined);
              }}
            >
              Remove decision
            </button>
          </fieldset>
        ))}
        <button
          disabled={axes.length >= searchFields.length}
          onClick={() => {
            const next = searchFields.find(field => !axes.some(a => a.field === field));
            if (next) setAxes([...axes, axis(next)]);
            show(undefined);
          }}
        >
          Add decision
        </button>
        {(
          ["cashFloor", "revenueFloor", "debtCeiling", "unmetCeiling"] as const
        ).map((k) => (
          <label key={k}>
            {k}
            <input
              type="number"
              step="any"
              value={limits[k]}
              onChange={(e) => {
                setLimits({ ...limits, [k]: +e.target.value });
                show(undefined);
              }}
            />
          </label>
        ))}
        <label>
          Rank by{" "}
          <select
            value={objective}
            onChange={(e) => {
              setObjective(e.target.value as typeof objective);
              show(undefined);
            }}
          >
            <option value="cash">Closing cash</option>
            <option value="revenue">Earned revenue</option>
            <option value="minimum">Minimum cash</option>
          </select>
        </label>
        <button disabled={busy} onClick={runSearch}>
          Run multi-variable search
        </button>
      </fieldset>
      {busy && (
        <>
          <p role="status">Searching combinations…</p>
          <button onClick={stop}>Cancel search</button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p role="status">
            {result.checked} of {result.combinations} checked · {result.feasible} feasible
            {result.method === "adaptive" && " · Sampled results"}
          </p>
          {result.candidates.map((c, i) => (
            <button
              key={i}
              disabled={s.branches.length >= 12}
              onClick={() => apply(c.drivers)}
            >
              Fork option {i + 1} · {money(c.closing)} closing ·{" "}
              {money(c.minimum)} minimum
            </button>
          ))}
        </>
      )}
    </details>
  );
}
