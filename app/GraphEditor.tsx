"use client";
import { useState } from "react";
import {
  graphInputs,
  graphTargets,
  graphSchema,
  type RelationshipGraph,
  type GraphTarget,
} from "../lib/relationship-graph";

export default function GraphEditor({
  value,
  apply,
}: {
  value: RelationshipGraph;
  apply: (g: RelationshipGraph) => void;
}) {
  const [draft, set] = useState(value);
  const [error, warn] = useState("");
  function change(i: number, patch: Partial<RelationshipGraph[number]>) {
    set(draft.map((n, j) => (j === i ? { ...n, ...patch } : n)));
  }
  function add() {
    let i = 1;
    while (draft.some((n) => n.id === "n" + i)) i++;
    set([
      ...draft,
      {
        id: "n" + i,
        label: "Relationship " + i,
        inputs: [{ source: "previous.cash", weight: 0.1 }],
        offset: 0,
        min: 0,
        max: 1e6,
      },
    ]);
  }
  return (
    <details>
      <summary>Custom relationship graph</summary>
      <p>
        Define bounded weighted relationships. Driver inputs use the branch’s
        original values. Previous values use the prior month. At month zero,
        cash and debt use opening balances, earned uses starting demand and
        receipts starts at zero. Outputs apply to every projection branch.
      </p>
      {draft.map((n, i) => (
        <fieldset key={n.id}>
          <legend>{n.id}</legend>
          <label>
            Relationship name{" "}
            <input
              value={n.label}
              maxLength={60}
              onChange={(e) => change(i, { label: e.target.value })}
            />
          </label>
          <label>
            Output driver{" "}
            <select
              value={n.target ?? ""}
              onChange={(e) =>
                change(i, {
                  target: e.target.value
                    ? (e.target.value as GraphTarget)
                    : undefined,
                })
              }
            >
              <option value="">Intermediate value</option>
              {graphTargets.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          {n.inputs.map((edge, j) => (
            <div className="op-controls" key={j}>
              <label>
                Source {j + 1}{" "}
                <select
                  value={edge.source}
                  onChange={(e) =>
                    change(i, {
                      inputs: n.inputs.map((v, k) =>
                        k === j ? { ...v, source: e.target.value } : v,
                      ),
                    })
                  }
                >
                  {[
                    ...graphInputs,
                    ...draft.filter((v) => v.id !== n.id).map((v) => v.id),
                  ].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Weight {j + 1}{" "}
                <input
                  type="number"
                  step="any"
                  value={edge.weight}
                  onChange={(e) =>
                    change(i, {
                      inputs: n.inputs.map((v, k) =>
                        k === j ? { ...v, weight: +e.target.value } : v,
                      ),
                    })
                  }
                />
              </label>
              <button
                disabled={n.inputs.length === 1}
                onClick={() =>
                  change(i, { inputs: n.inputs.filter((_, k) => k !== j) })
                }
              >
                Remove input
              </button>
            </div>
          ))}
          <button
            disabled={n.inputs.length >= 12}
            onClick={() =>
              change(i, {
                inputs: [...n.inputs, { source: "month", weight: 0 }],
              })
            }
          >
            Add input
          </button>
          <div className="op-controls">
            {(["offset", "min", "max"] as const).map((k) => (
              <label key={k}>
                {k}
                <input
                  type="number"
                  step="any"
                  value={n[k]}
                  onChange={(e) => change(i, { [k]: +e.target.value })}
                />
              </label>
            ))}
          </div>
          <button onClick={() => set(draft.filter((_, j) => j !== i))}>
            Remove relationship
          </button>
        </fieldset>
      ))}
      <button disabled={draft.length >= 32} onClick={add}>
        Add relationship
      </button>{" "}
      <button
        onClick={() => {
          const result = graphSchema.safeParse(draft);
          if (!result.success) {
            warn(result.error.issues[0]?.message ?? "Check relationships.");
            return;
          }
          warn("");
          apply(result.data);
        }}
      >
        Apply relationship graph
      </button>
      <button
        onClick={() => {
          set(value);
          warn("");
        }}
      >
        Reset draft
      </button>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
