import { interpret } from "../lib/decisions";
import { fiscalName } from "../lib/calendar";
import { account } from "../lib/cloud";
import NovaChat from "./NovaChat";
import { useState, useRef, useEffect } from "react";
import {
  Plan,
  Ledger,
  describe,
  simulate,
  money,
  delta,
  base,
  possible,
} from "../lib/engine";
export default function Assistant({
  plan,
  novaMode,
  ledger,
  apply,
}: {
  plan: Plan;
  novaMode: boolean;
  ledger: Ledger;
  apply: (p: Plan) => void;
}) {
  const [question, ask] = useState(""),
    [msg, say] = useState(""),
    [proposal, set] = useState<Plan>(),
    [busy, wait] = useState(false);
  const [topic, selectTopic] = useState("tradeoff");
  const worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  function match() {
    wait(true);
    set(undefined);
    try {
      const decision = interpret(question, plan, ledger);
      if (decision) {
        if (decision.changes) set(decision.p);
        say(decision.answer);
        wait(false);
        return;
      }
    } catch (e) {
      say((e as Error).message);
      wait(false);
      return;
    }
    say("Loading local MiniLM and matching intent…");
    const w = worker.current ?? new Worker("/intent.js", { type: "module" });
    worker.current = w;
    const done = (id: number) => {
      wait(false);
      if (id === -2) {
        say("Local model unavailable. Use the decision sliders.");
        return;
      }
      if (id === -1) {
        say(
          "Ambiguous match. Try a single hiring, launch or marketing change.",
        );
        return;
      }
      const n = question.match(/\b(\d+)\b/);
      const patch = [
        { hires: 0 },
        { hires: n ? Math.min(11, +n[1]) : 5 },
        { start: 8 },
        { budget: Math.max(0, plan.budget - 1) },
        { launch: 9 },
      ][id];
      const p = { ...plan, ...patch };
      if (!possible(p)) p.launch = 8;
      set(p);
      say(
        "MiniLM matched a preset. Verify the quantities and dates before applying.",
      );
    };
    w.onmessage = (e) => done(e.data.error ? -2 : e.data.id);
    w.onerror = () => done(-2);
    w.postMessage(question);
  }
  const a = simulate(plan, ledger)[11],
    b = simulate(base, ledger)[11];
  async function explain() {
    wait(true);
    say("Requesting explanation…");
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (process.env.NEXT_PUBLIC_FIREBASE_APP_ID) {
        const { user } = await account();
        headers.authorization = "Bearer " + (await user.getIdToken());
      }
      const r = await fetch("/api/investigate", {
        method: "POST",
        headers,
        body: JSON.stringify({ plan: proposal || plan, topic }),
      });
      if (r.status === 429) {
        say(
          "Rate limit reached. Wait before retrying or continue with local analysis.",
        );
        return;
      }
      if (r.status === 403) {
        say(
          "Gemini is reserved for the project owner. Local analysis is available to everyone.",
        );
        return;
      }
      if (!r.ok) {
        say(
          (await r.json().catch(() => null))?.message ||
            "Request failed (HTTP " + r.status + ").",
        );
        return;
      }
      const data = await r.json();
      const outcome = simulate(proposal || plan, ledger)[11];
      say(
        data.provider +
          " draft · " +
          data.explanation +
          "\n\nCalculated for " + fiscalName(ledger,11) + " · Cash " +
          money(outcome.cash) +
          " · Net burn " +
          money(outcome.burn) +
          (outcome.cash > 0 && outcome.burn > 0
            ? " · " +
              (outcome.cash / outcome.burn).toFixed(1) +
              " months of runway at unchanged burn."
            : ""),
      );
    } catch {
      say(
        "AI unavailable or sign-in interrupted. Your calculated comparison still works.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h3>Calculated comparison</h3>
      <p>
        {describe(plan,ledger.fiscalStart)}. {fiscalName(ledger,11)} closing cash is {money(a.cash)} (
        {delta(a.cash - b.cash)} vs. history). {fiscalName(ledger,11)} revenue changes by{" "}
        {delta(a.income - b.income)} and costs by {delta(a.cost - b.cost)}.
      </p>
      <h3>Explore a decision</h3>
      <p>
        Ask about cash, burn or revenue, or combine changes in English.
        Calculations stay on your device. Short phrases can use MiniLM (55 MB on
        first use).
      </p>
      <div className="question-chips">
        {[
          "Hire 4 in July, marketing ₹3L, launch in October",
          "What is our runway?",
          "Show September revenue",
        ].map((q) => (
          <button
            type="button"
            key={q}
            disabled={busy}
            onClick={() => {
              ask(q);
              set(undefined);
              say("");
            }}
          >
            {q}
          </button>
        ))}
      </div>
      <input
        aria-label="Decision phrase"
        placeholder="Try “postpone recruitment”"
        maxLength={180}
        value={question}
        onChange={(e) => {
          ask(e.target.value);
          say("");
          set(undefined);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && question.trim() && !busy) match();
        }}
        disabled={busy}
      />
      <button
        className="primary full"
        disabled={busy || !question.trim()}
        onClick={match}
      >
        Suggest a decision
      </button>
      <p role="status" className="message">
        {msg}
      </p>
      {proposal && (
        <>
          <p>
            {describe(proposal)} → {money(simulate(proposal, ledger)[11].cash)}
          </p>
          <button className="ghost full" onClick={() => apply(proposal)}>
            Apply preview
          </button>
        </>
      )}
      {process.env.NEXT_PUBLIC_OWNER_AI === "yes" && !novaMode && (
        <section className="ai-card">
          <NovaChat
            ledger={ledger}
            plan={proposal || plan}
            key={JSON.stringify([ledger, proposal || plan])}
          />
        </section>
      )}
      {process.env.NEXT_PUBLIC_OWNER_AI === "yes" && novaMode && (
        <section className="ai-card">
          <h3>Gemini · Owner analysis</h3>
          <p>
            The preset analysis sends only fictional NOVA settings and
            calculated results to Google. Free-tier inputs and outputs may be
            reviewed.
          </p>
          <select
            aria-label="Analysis focus"
            disabled={busy}
            value={topic}
            onChange={(e) => {
              selectTopic(e.target.value);
              say("");
            }}
          >
            <option value="tradeoff">Explain the trade-off</option>
            <option value="risk">Challenge an assumption</option>
            <option value="hiring">Assess hiring and capacity</option>
            <option value="launch">Compare marketing and launch timing</option>
          </select>
          <button className="ghost full" disabled={busy} onClick={explain}>
            Analyze {proposal ? "preview" : "current plan"} with Gemini
          </button>
          <NovaChat
            key={JSON.stringify(proposal || plan)}
            plan={proposal || plan}
          />
        </section>
      )}
    </>
  );
}
