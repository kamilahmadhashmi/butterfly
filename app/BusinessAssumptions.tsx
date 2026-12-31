"use client";
import { useState } from "react";
import {
  assumptionSchema,
  defaultAssumptions,
  months,
  type BusinessAssumptions,
} from "../lib/engine";

const fields = [
  ["rampMonths", "Hiring ramp (months)", 1, 12, 1],
  ["cohortPayroll", "Monthly payroll for 11 hires (₹ lakh)", 0, 10000, 0.01],
  [
    "campaignYield",
    "Revenue uplift per ₹1L campaign change, per month of effect",
    0,
    20,
    0.01,
  ],
  [
    "launchCost",
    "Cost change per month of launch shift (₹ lakh)",
    0,
    10000,
    0.01,
  ],
  ["lossFrom", "First month of capacity related revenue effects", 0, 11, 1],
] as const;

export default function BusinessModel({
  value,
  apply,
}: {
  value: BusinessAssumptions;
  apply: (v: BusinessAssumptions) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = assumptionSchema.safeParse(draft);
        if (!parsed.success) {
          setError("Check the values and allowed ranges.");
          return;
        }
        apply(parsed.data);
      }}
    >
      <p>
        These settings control how the simulator translates decisions into cash
        flows. All saved branches in this workspace use the same model.
      </p>
      {fields.map(([key, label, min, max, step]) => (
        <label key={key}>
          {label}
          {key === "lossFrom" ? (
            <select
              value={draft[key]}
              onChange={(e) => setDraft({ ...draft, [key]: +e.target.value })}
            >
              {months.map((m, i) => (
                <option key={m} value={i}>
                  {m}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="number"
              required
              min={min}
              max={max}
              step={step}
              value={Number.isNaN(draft[key]) ? "" : draft[key]}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  [key]: e.target.value === "" ? NaN : Number(e.target.value),
                })
              }
            />
          )}
        </label>
      ))}
      <p>
        Current limits still use the NOVA calendar, a maximum of 11 new hires, a
        ₹5L reference campaign and an August to October launch window.
      </p>
      {error && <p role="alert">{error}</p>}
      <button
        type="button"
        className="ghost full"
        onClick={() => {
          setDraft({ ...defaultAssumptions });
          setError("");
        }}
      >
        Restore default values
      </button>
      <button type="submit" className="primary full">
        Apply model settings
      </button>
    </form>
  );
}
