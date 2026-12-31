"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { removeButterflyDeviceData } from "../lib/device";
import {
  ArrowUpRight,
  ArrowRight,
  BookOpen,
  Upload,
  Play,
  Rewind,
  GitFork,
  Layers,
  SlidersHorizontal,
  FlaskConical,
  Download,
  RotateCcw,
  X,
  ChevronRight,
  Trash2,
  Check,
  CircleHelp,
  Shuffle,
  Cloud,
  Plus,
  Activity,
  Table2,
  Sparkles,
  Orbit,
  ChartNoAxesCombined,
  Pause,
  Printer,
} from "lucide-react";
import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import { create } from "zustand";
import dynamic from "next/dynamic";
import {
  Plan,
  Ledger,
  Rows,
  base,
  nova,
  cancel,
  schema,
  ledgerSchema,
  defaultAssumptions,
  simulate,
  money,
  delta,
  possible,
  names,
  search,
  describe,
  trials,
} from "../lib/engine";
import Wings from "./Wings";
import { Plot } from "./Plot";
import BusinessModel from "./BusinessAssumptions";
import { fiscalMonth, fiscalPeriods } from "../lib/calendar";
const Importer = dynamic(() => import("./Importer"), {
  loading: () => <p>Loading import tools…</p>,
});
const Assistant = dynamic(() => import("./Assistant"));
const Sensitivity = dynamic(() => import("./Sensitivity"));
const CloudSync = dynamic(() => import("./CloudSync"));
const Worlds = dynamic(() => import("./Worlds"), {
  loading: () => <p>Opening decision lab…</p>,
});
type Page = "Overview" | "Simulator" | "Reverse search" | "Lab";
type Saved = { title: string; p: Plan };
type Workspace = { ledger: Ledger; plan: Plan; saved: Saved[] };
const initial: Workspace = { ledger: nova, plan: cancel, saved: [] };
const useCase = create<Workspace>(() => initial);
function valid(w: Workspace) {
  if (!w || !Array.isArray(w.saved) || w.saved.length > 25)
    throw Error("Invalid branches");
  const plan = (p: Plan) => {
    const v = schema.parse(p);
    if (!possible(v)) throw Error("Impossible launch");
    return v;
  };
  return {
    ledger: ledgerSchema.parse(w.ledger),
    plan: plan(w.plan),
    saved: w.saved.map((b) => ({
      title: String(b.title).slice(0, 60),
      p: plan(b.p),
    })),
  };
}
const pages: Page[] = ["Overview", "Simulator", "Reverse search", "Lab"];
function Mark() {
  return (
    <svg width="39" height="36" viewBox="0 0 46 40" fill="none" aria-hidden>
      {[1, -1].map((s) => (
        <g
          key={s}
          transform={"translate(23 21) scale(" + s + " 1)"}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        >
          <path d="M0 2C2-6 14-17 21-18 20-5 14 2 0 2ZM0 2C18-1 18 10 12 16 6 15 1 9 0 2Z" />
          <path d="M0 2Q13-3 21-18M0 2Q10 4 12 16M0 2Q8-10 21-18" />
        </g>
      ))}
    </svg>
  );
}
function Nova() {
  return (
    <svg width="30" height="30" viewBox="0 0 28 28" fill="currentColor">
      <path d="M2 22V6L8 2V18ZM10 17V6L18 11V22ZM20 26V10L26 6V22Z" />
    </svg>
  );
}
function Range({
  label,
  value,
  max,
  min = 0,
  change,
  suffix = "",
  step = 1,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  change: (n: number) => void;
  suffix?: string;
  step?: number;
}) {
  return (
    <label className="range">
      <span>
        {label}{" "}
        <b>
          {value}
          {suffix}
        </b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(+e.target.value)}
        style={{
          background:
            "linear-gradient(to right,#baa0ff " +
            (100 * (value - min)) / (max - min) +
            "%,#363242 0)",
        }}
      />
    </label>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <div className="spread">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </article>
    </dialog>
  );
}
export default function Studio() {
  const clearingDevice = useRef(false);
  const { ledger, plan, saved } = useCase();
  const year = ledger.year ?? 2026;
  const months = fiscalPeriods(ledger);
  const period = (i: number) => fiscalMonth(year, ledger.fiscalStart ?? 1, i);
  const [revisionUid, setRevisionUid] = useState("");
  const [cloudRevision, setCloudRevision] = useState(0);
  const [page, setPage] = useState<Page>("Overview"),
    [modal, show] = useState(""),
    [index, pick] = useState(11),
    [tab, view] = useState(0),
    [playing, play] = useState(false),
    [notice, notify] = useState(""),
    [loaded, load] = useState(false);
  const [lab, result] = useState<ReturnType<typeof trials>>(),
    [seed, seedTo] = useState(42);
  const [target, goal] = useState(30),
    [staff, keep] = useState(20),
    [floor, limit] = useState(15);
  const [rewinding, rewind] = useState(false);
  const [title, name] = useState(""),
    [selected, choose] = useState(0);
  const reduced = useReducedMotion();
  const historical = useMemo(() => simulate(base, ledger), [ledger]),
    alt = useMemo(() => simulate(plan, ledger), [ledger, plan]);
  const end = historical[11],
    now = alt[11],
    diff = now.cash - end.cash;
  const novaMode =
    !ledger.assumptions && (ledger.fiscalStart ?? 1) === 1 &&
    ledger.label === nova.label &&
    JSON.stringify(ledger.income) === JSON.stringify(nova.income) &&
    JSON.stringify(ledger.cost) === JSON.stringify(nova.cost) &&
    ledger.opening === 240;
  const model = ledger.assumptions ?? defaultAssumptions;
  const matches = useMemo(
    () => search(plan.loss, target, staff, floor, ledger),
    [plan.loss, target, staff, floor, ledger],
  );
  const go = (to: Page) => {
    rewind(false);
    play(false);
    setPage(to);
    show("");
    pick(11);
    window.scrollTo(0, 0);
  };
  const edit = (patch: Partial<Plan>) => {
    const next = { ...plan, ...patch };
    if (!possible(next)) {
      next.launch = 8;
      notify(
        months[7] + " requires at least 8 " + months[5] + " hires. Launch moved to " + months[8] + ".",
      );
    }
    useCase.setState({ plan: schema.parse(next) });
  };
  function reset(w: Workspace) {
    useCase.setState(valid(w));
    view(0);
    go("Simulator");
  }
  useEffect(() => {
    try {
      const stored = localStorage.getItem("butterfly-v1");
      if (stored) {
        const snapshot = JSON.parse(stored);
        useCase.setState(valid(snapshot));
        if (
          Number.isSafeInteger(snapshot.cloudRevision) &&
          snapshot.cloudRevision > 0
        )
          setCloudRevision(snapshot.cloudRevision);
        if (typeof snapshot.revisionUid === "string")
          setRevisionUid(snapshot.revisionUid);
      }
    } catch {
      notify("Unable to restore this browser’s workspace. Loaded NOVA.");
    }
    load(true);
  }, []);
  useEffect(() => {
    if (loaded && !clearingDevice.current)
      try {
        localStorage.setItem(
          "butterfly-v1",
          JSON.stringify({ ledger, plan, saved, cloudRevision, revisionUid }),
        );
      } catch {
        notify("Storage unavailable. Export a copy before closing.");
      }
  }, [loaded, ledger, plan, saved, cloudRevision, revisionUid]);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => notify(""), 3800);
      return () => clearTimeout(id);
    }
  }, [notice]);
  useEffect(() => {
    if (!rewinding) return;
    if (index <= 5) {
      rewind(false);
      return;
    }
    const id = setTimeout(() => pick(index - 1), 170);
    return () => clearTimeout(id);
  }, [rewinding, index]);
  useEffect(() => {
    if (!playing) return;
    if (index === 11) {
      play(false);
      return;
    }
    const id = setTimeout(() => pick(index + 1), 650);
    return () => clearTimeout(id);
  }, [index, playing]);
  useEffect(() => {
    result(undefined);
    if (tab !== 2 || page !== "Simulator") return;
    let worker: Worker | undefined;
    let settled = false;
    const fallback = () => {
      if (settled) return;
      settled = true;
      worker?.terminate();
      result(trials(plan, ledger, seed));
    };
    const timer = window.setTimeout(fallback, 1800);
    try {
      worker = new Worker(new URL("../lib/trials.worker.ts", import.meta.url));
      worker.onmessage = (e) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        result(e.data);
        worker?.terminate();
      };
      worker.onerror = fallback;
      worker.postMessage({ plan, ledger, seed });
    } catch {
      fallback();
    }
    return () => {
      settled = true;
      window.clearTimeout(timer);
      worker?.terminate();
    };
  }, [plan, ledger, seed, tab, page]);
  function open(p: Plan, at = 11) {
    edit(p);
    go("Simulator");
    view(0);
    pick(at);
  }
  function backup() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ ledger, plan, saved }, null, 2)], {
        type: "application/json",
      }),
    );
    a.download = "Butterfly-workspace.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const cashDelta = alt[index].cash - historical[index].cash;
  const changes = historical.reduce((v, x, i) => v + x.cost - alt[i].cost, 0);
  const titleBar = (
    <div className="company">
      <span className="nova">{novaMode ? <Nova /> : <Layers />}</span>
      <div>
        <h2>{ledger.label}</h2>
        <small>
          {novaMode
            ? "B2B SaaS  ·  Bengaluru  ·  Fictional case"
            : "Imported ledger  ·  NOVA assumptions"}
        </small>
      </div>
    </div>
  );
  const tools = (
    <div className="actions">
      <button onClick={() => show("Investigator")}>
        <Sparkles />
        Investigator
      </button>
      <button onClick={() => show("Workspace")}>
        <Layers />
        Workspace {saved.length > 0 && "(" + saved.length + ")"}
      </button>
    </div>
  );
  return (
    <LazyMotion features={domAnimation}>
      <header>
        <div className="bound bar">
          <button className="brand" onClick={() => go("Overview")}>
            <Mark />
            BUTTERFLY
          </button>
          <nav>
            {pages.map((v) => (
              <button
                key={v}
                aria-current={page === v ? "page" : undefined}
                onClick={() => go(v)}
              >
                {v}
              </button>
            ))}
          </nav>
          <div className="actions">
            <button
              className="light"
              aria-label="Model guide"
              onClick={() => show("Model guide")}
            >
              <BookOpen />
              <span>Model guide</span>
            </button>
            <button className="ghost" onClick={() => show("Import data")}>
              <Upload />
              Import data
            </button>
          </div>
        </div>
      </header>
      <m.main
        key={page}
        initial={!loaded || reduced ? false : { opacity: 0.35, y: 7 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32 }}
        className="bound"
        data-ready={loaded ? "true" : "false"}
      >
        {page === "Lab" ? (
          <Worlds ledger={ledger} plan={plan} saved={saved} />
        ) : page === "Overview" ? (
          <>
            <section className="hero">
              <Wings />
              <div className="intro">
                <div className="kicker">
                  <span className="dash" />
                  Decision intelligence
                </div>
                <h1>
                  What if you
                  <br />
                  <em>chose differently?</em>
                </h1>
                <p>
                  Rewind a decision, explore alternate timelines, and see how
                  one change ripples through a business.
                </p>
                <div className="actions">
                  <button className="primary" onClick={() => go("Simulator")}>
                    Open simulator <ArrowUpRight />
                  </button>
                  <button
                    className="light"
                    onClick={() => show("How it works")}
                  >
                    <span className="round">
                      <Play size={12} fill="currentColor" />
                    </span>
                    How it works
                  </button>
                  <button className="light" onClick={() => go("Lab")}>
                    Explore the lab
                  </button>
                </div>
              </div>
            </section>
            <section className="feature">
              <div className="spread label">
                <span className="kicker">
                  <Orbit /> {novaMode ? "Featured scenario" : "Your scenario"}
                </span>
                <button className="link" onClick={() => show("Workspace")}>
                  My workspace <ChevronRight />
                </button>
              </div>
              <div className="card overview">
                <div className="case">
                  {titleBar}
                  <p>
                    {novaMode
                      ? "NOVA hired 11 people in June. By December, it ran out of cash. Could a different hiring plan have saved it?"
                      : "Explore the effects of the NOVA decision model on your imported cash flows."}
                  </p>
                  <button
                    className="text"
                    onClick={() => {
                      open(cancel, reduced ? 5 : 11);
                      rewind(!reduced);
                    }}
                  >
                    <Rewind />
                    Rewind to {months[5]} <ArrowRight />
                  </button>
                </div>
                <div className="mini">
                  <div className="spread">
                    <span>
                      <i /> Cash reserves
                    </span>
                    <small>{months[0]} {period(0).year} – {months[11]} {period(11).year}</small>
                  </div>
                  <Plot
                    year={year}
                    fiscalStart={ledger.fiscalStart}
                    history={historical}
                    index={-1}
                    home
                    onPick={(i) => open(plan, i)}
                  />
                </div>
                <div className="ending">
                  <small>Closing cash</small>
                  <strong className={end.cash <= 0 ? "red" : ""}>
                    {money(end.cash)}
                  </strong>
                  <small>{months[11]} {period(11).year}</small>
                </div>
              </div>
            </section>
          </>
        ) : (
          <>
            <div className="workspace spread">
              {titleBar}
              {tools}
            </div>
            {page === "Simulator" ? (
              <>
                <div className="desk">
                  <div className="card chart">
                    <div className="spread">
                      <span className="kicker">Cash timeline</span>
                      <button className="link" onClick={() => window.print()}>
                        <Printer /> Report
                      </button>
                    </div>
                    <div className="metrics">
                      {[
                        ["Historical", money(historical[index].cash)],
                        ["Alternative", money(alt[index].cash)],
                        ["Difference", delta(cashDelta)],
                      ].map(([key, v], i) => (
                        <div key={key}>
                          <small>{key}</small>
                          <b
                            className={
                              ["lav", "gold", cashDelta >= 0 ? "mint" : "red"][
                                i
                              ]
                            }
                          >
                            {v}
                          </b>
                        </div>
                      ))}
                    </div>
                    <Plot
                      year={year}
                      fiscalStart={ledger.fiscalStart}
                      index={index}
                      history={historical}
                      branch={alt}
                      onPick={(i) => {
                        rewind(false);
                        play(false);
                        pick(i);
                      }}
                      lab={tab === 2 ? lab : undefined}
                    />
                    <div className="transport">
                      <button
                        aria-label={playing ? "Pause replay" : "Play timeline"}
                        onClick={() => {
                          rewind(false);
                          if (index === 11) pick(0);
                          play(!playing);
                        }}
                      >
                        {playing ? <Pause /> : <Play />}
                      </button>
                      <b>
                        {months[index]} {period(index).year}
                      </b>
                      <span>
                        {rewinding
                          ? "Rewinding…"
                          : novaMode
                            ? names[index]
                            : "Month-end snapshot"}
                      </span>
                      <strong>{alt[index].staff} staff</strong>
                    </div>
                  </div>
                  <aside className="card editor">
                    <div className="spread">
                      <span className="kicker">
                        <SlidersHorizontal />
                        Decisions
                      </span>
                      <button className="link" onClick={() => edit(base)}>
                        <RotateCcw />
                        Original
                      </button>
                    </div>
                    <button
                      className="ghost full"
                      onClick={() => show("Business model settings")}
                    >
                      Business model settings
                    </button>
                    <Range
                      label="New hires"
                      value={plan.hires}
                      max={11}
                      change={(hires) => edit({ hires })}
                    />
                    <select
                      aria-label="Hire month"
                      disabled={!plan.hires}
                      value={plan.start}
                      onChange={(e) => edit({ start: +e.target.value })}
                    >
                      {months.slice(5, 9).map((v, i) => (
                        <option key={v} value={i + 5}>
                          Hire in {v} {period(i+5).year}
                        </option>
                      ))}
                    </select>
                    <Range
                      label="Marketing / month"
                      suffix="L"
                      value={plan.budget}
                      max={10}
                      change={(budget) => edit({ budget })}
                    />
                    <label>
                      Product launch
                      <select
                        value={plan.launch}
                        onChange={(e) => edit({ launch: +e.target.value })}
                      >
                        <option
                          disabled={plan.hires < 8 || plan.start !== 5}
                          value={7}
                        >
                          {months[7]} · Early
                        </option>
                        <option value={8}>{months[8]} · Standard</option>
                        <option value={9}>{months[9]} · Late</option>
                      </select>
                    </label>
                    <button
                      className="primary full"
                      onClick={() => {
                        name("Branch " + (saved.length + 1));
                        show("Save branch");
                      }}
                    >
                      <GitFork />
                      Save branch
                    </button>
                    <button
                      className="light full"
                      onClick={() => go("Reverse search")}
                    >
                      <Shuffle />
                      Reverse search <ArrowRight />
                    </button>
                  </aside>
                </div>
                <div className="tabs">
                  {[
                    "Compare",
                    "Causal graph",
                    "Uncertainty",
                    "Monthly data",
                    "Sensitivity",
                  ].map((s, i) => (
                    <button
                      key={s}
                      aria-current={tab === i ? "page" : undefined}
                      onClick={() => view(i)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <section className="card detail">
                  {tab === 0 && (
                    <>
                      <div className="spread">
                        <h2>{months[11]} outcome</h2>
                        <b className={now.cash > 0 ? "mint" : "red"}>
                          {now.cash > 0
                            ? "Positive closing cash"
                            : "Funding shortfall"}
                        </b>
                      </div>
                      <div className="stats">
                        {[
                          ["Net cost savings", delta(changes)],
                          ["Revenue change", delta(diff - changes)],
                          ["Monthly burn", money(now.burn)],
                          [
                            "Runway",
                            now.cash <= 0
                              ? "Exhausted"
                              : now.burn <= 0
                                ? "Stable"
                                : (now.cash / now.burn).toFixed(2) + " mo",
                          ],
                        ].map(([k, v]) => (
                          <div key={k}>
                            <small>{k}</small>
                            <b>{v}</b>
                          </div>
                        ))}
                      </div>
                      <div className="bridge">
                        {[
                          money(end.cash),
                          delta(changes),
                          delta(diff - changes),
                          money(now.cash),
                        ].map((v, i) => (
                          <div key={i}>
                            <small>
                              {
                                [
                                  "Historical cash",
                                  "Expense effect",
                                  "Revenue effect",
                                  "Closing cash",
                                ][i]
                              }
                            </small>
                            <strong>{v}</strong>
                          </div>
                        ))}
                      </div>
                      <p>
                        Closing cash moves from {money(end.cash)} to{" "}
                        {money(now.cash)}.{" "}
                        {alt.some((x) => x.cash <= 0)
                          ? "Cash reaches zero or less in " +
                            alt.find((x) => x.cash <= 0)?.month +
                            ". Later balances assume bridge funding is available to continue operations."
                          : "Cash stays positive through " + months[11] + "."}{" "}
                        Runway holds closing-month burn constant.
                      </p>
                    </>
                  )}
                  {tab === 1 && (
                    <>
                      <h2>{months[11]} · Trace the decision</h2>
                      <div className="chain">
                        {["Hiring", "Capacity", "Revenue", "Cash"].map(
                          (k, i) => (
                            <button
                              key={k}
                              aria-pressed={selected === i}
                              onClick={() => choose(i)}
                            >
                              <small>{k}</small>
                              {
                                [
                                  plan.hires + " new",
                                  Math.round(now.capacity * 100) + "%",
                                  money(now.income),
                                  money(now.cash),
                                ][i]
                              }
                            </button>
                          ),
                        )}
                      </div>
                      <div className="via">
                        <span>
                          ↳ Payroll change also affects cash directly ·{" "}
                          {delta(
                            ((11 - plan.hires) * model.cohortPayroll) / 11,
                          )}{" "}
                          saved in {months[11]}
                        </span>
                      </div>
                      <p>
                        {
                          [
                            "Each cohort of 11 costs " +
                              money(model.cohortPayroll) +
                              " per month, scaled by active hires. Payroll also affects cash directly.",
                            "New hires reach full capacity over " +
                              model.rampMonths +
                              " months. Capacity is compared with the reference cohort of 11.",
                            "From " +
                              months[model.lossFrom] +
                              ", missing capacity relative to the reference reduces monthly receipts. Marketing and launch timing also affect receipts.",
                            "Opening cash plus receipts less payments. Closing-month net movement is " +
                              delta(-now.burn) +
                              ".",
                          ][selected]
                        }
                      </p>
                    </>
                  )}
                  {tab === 2 && (
                    <>
                      <div className="spread">
                        <h2>1,000 paired futures</h2>
                        <button onClick={() => seedTo(seed + 1)}>
                          <Shuffle />
                          New seed
                        </button>
                      </div>
                      {lab ? (
                        <>
                          <div className="stats">
                            {["Survival", "P5 cash", "Median", "P95 cash"].map(
                              (v, i) => (
                                <div key={v}>
                                  <small>{v}</small>
                                  <b>
                                    {i
                                      ? money(lab.bands[11][i - 1])
                                      : lab.alive / 10 + "%"}
                                  </b>
                                </div>
                              ),
                            )}
                          </div>
                          <p>
                            Seed {seed}. Alternative beats historical cash in{" "}
                            {lab.better} trials. The amber band shows P5–P95
                            with 60 sample paths. These are model frequencies,
                            not predictions.
                          </p>
                        </>
                      ) : (
                        <p>Computing paired scenarios…</p>
                      )}
                    </>
                  )}
                  {tab === 3 && (
                    <div className="table">
                      <table>
                        <thead>
                          <tr>
                            {[
                              String(year),
                              "Staff",
                              "Revenue",
                              "Costs",
                              "Historical cash",
                              "Alt. cash",
                              "Δ",
                            ].map((x) => (
                              <th key={x}>{x}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {alt.map((x, i) => (
                            <tr key={i}>
                              <th>{x.month}</th>
                              <td>{x.staff}</td>
                              {[
                                x.income,
                                x.cost,
                                historical[i].cash,
                                x.cash,
                                x.cash - historical[i].cash,
                              ].map((v, k) => (
                                <td key={k}>{money(v)}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {tab === 4 && (
                    <Sensitivity plan={plan} ledger={ledger} edit={edit} />
                  )}
                  {tab !== 3 && (
                    <Range
                      label="Monthly revenue penalty at zero hires"
                      suffix="L"
                      max={18}
                      value={plan.loss}
                      change={(loss) => edit({ loss })}
                    />
                  )}
                </section>
              </>
            ) : (
              <section className="reverse">
                <div className="kicker">
                  <Shuffle />
                  Reverse search
                </div>
                <h1>
                  Find a <em>better path.</em>
                </h1>
                <p>
                  Set your {months[11]} targets. Every month must end with positive
                  cash.
                </p>
                <div className="desk">
                  <div className="card editor">
                    <h2>Constraints</h2>
                    <Range
                      label="Closing cash"
                      value={target}
                      max={120}
                      change={goal}
                      suffix="L"
                    />
                    <Range
                      label="Minimum staff"
                      value={staff}
                      min={14}
                      max={32}
                      change={keep}
                    />
                    <Range
                      label="Monthly revenue floor"
                      suffix="L"
                      value={floor}
                      max={35}
                      change={limit}
                    />
                    <p>
                      Fixed penalty {money(plan.loss)}. Search covers 12 hiring
                      counts, four start dates, 11 budgets and three launch
                      dates.
                    </p>
                  </div>
                  <div className="card detail">
                    <h2>
                      {matches.found.toLocaleString()} of{" "}
                      {matches.checked.toLocaleString()} plans qualify
                    </h2>
                    <p>
                      Fewest decisions changed first, then smallest normalized
                      adjustment. Each suggestion is distinct.
                    </p>
                    {matches.choices.map((c) => (
                      <button
                        className="option"
                        key={c.label}
                        onClick={() => open(c.p)}
                      >
                        <div>
                          <strong>{c.label}</strong>
                          <small>{describe(c.p)}</small>
                        </div>
                        <b className="mint">{money(c.end.cash)}</b>
                        <ArrowUpRight />
                      </button>
                    ))}
                    {!matches.found && (
                      <p>
                        No viable plan in the current grid. Try lowering the
                        revenue floor, cash target or minimum staff.
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}
          </>
        )}
        <footer>
          <span>BUTTERFLY &nbsp; / &nbsp; 01</span>
          <span>Scenario estimates · INR lakhs</span>
        </footer>
      </m.main>

      {modal && (
        <Modal title={modal} close={() => show("")}>
          {modal === "Business model settings" && (
            <BusinessModel
              value={ledger.assumptions ?? defaultAssumptions}
              apply={(assumptions) => {
                if (
                  saved.length &&
                  !confirm(
                    "Changing the model recalculates all saved branches. Continue?",
                  )
                )
                  return;
                const { assumptions: previous, ...facts } = ledger;
                const isDefault = Object.keys(defaultAssumptions).every(
                  (k) =>
                    assumptions[k as keyof typeof assumptions] ===
                    defaultAssumptions[k as keyof typeof assumptions],
                );
                useCase.setState({
                  ledger: isDefault ? facts : { ...facts, assumptions },
                });
                show("");
                notify("Business model settings applied.");
              }}
            />
          )}
          {modal === "How it works" && (
            <>
              <h3>01 &nbsp; Rewind</h3>
              <p>
                Start with a fictional startup facing a ₹2L shortfall. Explore
                any month of the historical timeline.
              </p>
              <h3>02 &nbsp; Change one decision</h3>
              <p>
                Choose how many people to hire, how much to spend on marketing
                and when to launch. Watch the alternative balance update in
                amber.
              </p>
              <h3>03 &nbsp; Challenge the result</h3>
              <p>
                Check 1,000 paired futures, or set a closing-month goal and search
                for the smallest changes that meet it.
              </p>
              <button className="primary" onClick={() => go("Simulator")}>
                Open simulator <ArrowRight />
              </button>
            </>
          )}
          {modal === "Model guide" && (
            <>
              <h3>01 &nbsp; A fictional cash ledger</h3>
              <p>
                All amounts in lakh rupees (₹1L = ₹100,000). Opening cash +
                revenue − expenses = closing cash. The NOVA example starts with
                ₹240L and 14 staff. The reference model adds 7 staff in {months[2]}, then
                11 in {months[5]}. Historical expenses include offsets outside hiring.
              </p>
              <h3>02 &nbsp; Editable decisions</h3>
              <p>
                Payroll changes from {months[5]} by the configured cohort payroll
                scaled to active hires out of 11. New hires reach full capacity
                over the configured ramp period. The penalty slider reduces
                revenue from the configured month when capacity falls short of
                the reference cohort.
              </p>
              <p>
                Marketing replaces ₹5L per month from {months[6]}. Each ₹1L change adds{" "}
                {money(model.campaignYield)} to {months[7]} revenue, twice that to
                {months[8]}, and so on. {months[7]} launch needs 8 or more {months[5]} hires
                and costs {money(model.launchCost)} extra in {months[7]}. Launch
                revenue effects remain fixed in this model.
              </p>
              <h3>03 &nbsp; Limits</h3>
              <p>
                Simulation assumes receipts equal sales. Sales and costs cannot
                go below zero. Change Business model settings in the simulator
                to adjust supported assumptions. Calendar and decision bounds
                remain fixed. Results are conditional estimates.
              </p>
              <p>
                Trials use independent triangular shocks shared across both
                paths. The penalty varies ±60%, marketing effect ±50%, and a
                revenue shock of up to ±₹2L in June grows by that same amount
                monthly. Survival means all months close positive.
              </p>
              <p>
                Reverse search ranks by number of changed decisions, then the
                sum of absolute changes divided by 11 hires, 3 months, ₹5L
                budget and 1 launch month respectively, then cash. No hires
                counts as June.
              </p>
            </>
          )}
          {modal === "Save branch" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!title.trim() || saved.length >= 25) return;
                useCase.setState({
                  saved: [...saved, { title: title.trim(), p: plan }],
                });
                show("");
                notify("Branch saved on this device");
              }}
            >
              <p>
                {describe(plan, ledger.fiscalStart)} · {money(now.cash)} closing cash
              </p>
              <input
                aria-label="Branch name"
                required
                maxLength={60}
                value={title}
                onChange={(e) => name(e.target.value)}
              />
              <button
                className="primary full"
                disabled={saved.length >= 25 || !title.trim()}
              >
                {saved.length >= 25 ? "Delete a branch first" : "Save locally"}
              </button>
            </form>
          )}
          {modal === "Workspace" && (
            <>
              <p>
                Current case · {ledger.label}. This browser remembers one case
                and up to 25 branches. Export before switching.
              </p>
              {saved.map((b, i) => (
                <div className="spread" key={i}>
                  <button className="option" onClick={() => open(b.p)}>
                    <div>
                      <b>{b.title}</b>
                      <small>{describe(b.p, ledger.fiscalStart)}</small>
                    </div>
                    {money(simulate(b.p, ledger)[11].cash)}
                  </button>
                  <button
                    className="icon"
                    aria-label={"Delete " + b.title}
                    onClick={() => {
                      if (confirm("Delete this branch?"))
                        useCase.setState({
                          saved: saved.filter((_, k) => k !== i),
                        });
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              <button className="ghost full" onClick={backup}>
                <Download />
                Export workspace
              </button>
              <button
                className="ghost full"
                onClick={() => show("Import data")}
              >
                <Upload />
                Import or restore
              </button>
              <button
                className="ghost full"
                onClick={() => {
                  if (
                    confirm(
                      "Replace the current case and all local branches with NOVA?",
                    )
                  )
                    reset(initial);
                }}
              >
                <RotateCcw />
                Reset NOVA
              </button>
              <CloudSync
                workspace={{ ledger, plan, saved }}
                restore={reset}
                rev={cloudRevision}
                revisionUid={revisionUid}
                setRevision={(revision, uid) => {
                  setCloudRevision(revision);
                  setRevisionUid(uid || "");
                }}
              />
              <details>
                <summary>Remove local data from this device</summary>
                <p>
                  Export anything you want to keep first. This removes the local
                  workspace, Lab and checkpoints in this browser. Cloud copies
                  and Google sign-in remain separate. Sign out above before
                  using a shared device.
                </p>
                <button
                  className="ghost full"
                  onClick={() => {
                    if (
                      !confirm(
                        "Remove Butterfly's local workspace, Lab and checkpoints from this browser? This cannot be undone without an export.",
                      )
                    )
                      return;
                    clearingDevice.current = true;
                    try {
                      removeButterflyDeviceData(localStorage);
                      window.location.reload();
                    } catch {
                      clearingDevice.current = false;
                      notify(
                        "Could not remove all local data. Check browser storage permissions.",
                      );
                    }
                  }}
                >
                  Remove Butterfly data
                </button>
              </details>
            </>
          )}
          {modal === "Import data" && (
            <Importer
              restore={reset}
              apply={(l) => reset({ ledger: l, plan: cancel, saved: [] })}
            />
          )}
          {modal === "Investigator" && (
            <Assistant
              novaMode={novaMode}
              plan={plan}
              ledger={ledger}
              apply={(p) => open(p)}
            />
          )}
        </Modal>
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </LazyMotion>
  );
}
