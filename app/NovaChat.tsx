import { useRef, useState, useEffect } from "react";
import { account } from "../lib/cloud";
import { fiscalPeriods, fiscalName } from "../lib/calendar";
import { run as runLab, type Policy } from "../lib/worlds";
import {
  simulate,
  money,
  type Plan,
  type Ledger,
  months,
  base,
} from "../lib/engine";
export default function NovaChat({
  plan,
  ledger,
  lab,
}: {
  plan: Plan;
  ledger?: Ledger;
  lab?: Policy;
}) {
  const labels = fiscalPeriods(ledger ?? {});
  const closingMonth = fiscalName(ledger ?? {},11);
  const [history, update] = useState<{ question: string; answer: string }[]>(
      [],
    ),
    [question, type] = useState(""),
    [busy, wait] = useState(false),
    [error, say] = useState(""),
    [agree, accept] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function clear() {
    request.current?.abort();
    update([]);
    type("");
    wait(false);
    say("");
    accept(false);
  }
  async function send() {
    if (!question.trim() || !agree || busy) return;
    const ctrl = new AbortController();
    request.current = ctrl;
    wait(true);
    if (ledger) accept(false);
    say("");
    try {
      const { user } = await account();
      const token = await user.getIdToken();
      if (ctrl.signal.aborted) return;
      const r = await fetch("/api/investigate", {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({
          ...(ledger
            ? {
                topic: lab ? "lab" : "document",
                consent: "reviewed-nonconfidential-figures",
                ...(lab ? { policy: lab } : {}),
                figures: {
                  opening: ledger.opening,
                  income: ledger.income,
                  cost: ledger.cost,
                  ...(ledger.assumptions
                    ? { assumptions: ledger.assumptions }
                    : {}),
                },
              }
            : { topic: "conversation", consent: "fictional-nova-only" }),
          plan,
          question,
          history: history.slice(-3),
        }),
      });
      if (!r.ok)
        throw Error(
          r.status === 403
            ? "Owner Google sign-in required."
            : r.status === 429
              ? "Please wait at least 12 seconds. If the free quota is exhausted, use the on-device model in Lab."
              : (await r.json().catch(() => null))?.message ||
                "Request failed (HTTP " + r.status + ").",
        );
      const { explanation } = await r.json();
      if (!ctrl.signal.aborted) {
        update([...history.slice(-9), { question, answer: explanation }]);
        type("");
      }
    } catch (e) {
      if (!ctrl.signal.aborted) say((e as Error).message);
    } finally {
      if (!ctrl.signal.aborted) wait(false);
    }
  }
  return (
    <details style={{ marginTop: 18 }}>
      <summary style={{ cursor: "pointer" }}>
        {lab
          ? "Ask Gemini about this Lab branch"
          : ledger
            ? "Ask Gemini about this document"
            : "Ask Gemini a question"}
      </summary>
      {ledger ? (
        <>
          <p>
            Owner only · Reviewed figures in ₹ lakh. Opening{" "}
            {money(ledger.opening)} · {closingMonth} ledger{" "}
            {money(simulate(base, ledger)[11].cash)} · Selected plan{" "}
            {money(simulate(plan, ledger)[11].cash)}.
          </p>
          <details>
            <summary>Review figures sent to Gemini</summary>
            {lab && (
              <>
                <p>Lab policy and uncertainty settings</p>
                <pre
                  style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                >
                  {JSON.stringify(lab, null, 2)}
                </pre>
                <p>
                  Calculated branch · Month, receipts, costs, cash, debt,
                  receivables
                </p>
                {runLab(ledger, lab).map((r) => (
                  <div key={r.month}>
                    {r.month} · {money(r.income)} · {money(r.cost)} ·{" "}
                    {money(r.cash)} · {money(r.outstanding)} ·{" "}
                    {money(r.receivable)}
                  </div>
                ))}
              </>
            )}
            <p>Opening cash · {money(ledger.opening)}</p>
            <p>Month · Receipts · Costs</p>
            {labels.map((m, i) => (
              <div key={m}>
                {m} · {ledger.income[i]} · {ledger.cost[i]}
              </div>
            ))}
            {ledger.assumptions && (
              <div>
                <p>Hiring ramp · {ledger.assumptions.rampMonths} months</p>
                <p>
                  Cohort payroll · {money(ledger.assumptions.cohortPayroll)}
                </p>
                <p>Campaign yield · {ledger.assumptions.campaignYield}</p>
                <p>Launch cost · {money(ledger.assumptions.launchCost)}</p>
                <p>
                  Capacity effects begin · {labels[ledger.assumptions.lossFrom]}
                </p>
              </div>
            )}
          </details>
          <p>
            The file, company name and raw text stay out of this request. Use
            public or synthetic figures only. Google may review free-tier data
            and use it to improve its models. Check answers against the source.
          </p>
          <button
            type="button"
            className="ghost full"
            disabled={busy}
            onClick={() =>
              type(
                "Summarize annual receipts, expenses and closing cash. Show the calculation and flag the weakest month.",
              )
            }
          >
            Prepare a cash summary
          </button>
        </>
      ) : (
        <p>
          Owner only · Fictional NOVA. Changing the plan resets this chat.
          Calculated December cash {money(simulate(plan)[11].cash)}. Verify AI
          answers against the chart.
        </p>
      )}
      {history.map((t, i) => (
        <div
          key={i}
          style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
        >
          <p>
            <b>You</b> · {t.question}
          </p>
          <p>
            <b>Gemini</b> · {t.answer}
          </p>
        </div>
      ))}
      <label>
        <input
          type="checkbox"
          style={{ width: "auto" }}
          checked={agree}
          onChange={(e) => accept(e.target.checked)}
          disabled={busy}
        />{" "}
        {ledger ? (
          "I reviewed the figures and agree to send nonconfidential amounts, policy, calculated results, question and up to three prior exchanges to Google. No sensitive or personal data."
        ) : (
          <>
            I agree to send this fictional NOVA question, up to three prior
            exchanges and calculated results to Google for free-tier processing
            and possible review. No private data.
          </>
        )}
      </label>
      <textarea
        style={{
          width: "100%",
          padding: 12,
          background: "#111120",
          color: "white",
          borderRadius: 12,
          marginTop: 12,
        }}
        aria-label={
          lab
            ? "Lab branch question"
            : ledger
              ? "Document question"
              : "NOVA question"
        }
        placeholder="Why does hiring later change December cash?"
        rows={4}
        maxLength={1500}
        disabled={busy}
        value={question}
        onChange={(e) => {
          type(e.target.value);
          if (ledger) accept(false);
        }}
      />
      <button
        className="primary full"
        disabled={!agree || busy || !question.trim()}
        onClick={send}
      >
        {busy ? "Generating…" : "Send to Gemini"}
      </button>
      <button className="ghost full" onClick={clear}>
        Clear chat
      </button>
      <p role="status">{error}</p>
    </details>
  );
}
