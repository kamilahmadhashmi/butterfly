"use client";
import { useState } from "react";
import { organizationSchema, type Organization } from "../lib/organization";

export default function OrganizationEditor({
  value,
  demand,
  apply,
}: {
  value?: Organization;
  demand: number;
  apply: (v?: Organization) => void;
}) {
  const initial = (): Organization =>
    value ?? {
      allocation: "Proportional",
      resources: [
        {
          id: "shared",
          name: "Shared resource",
          capacity: Math.max(1, demand),
        },
      ],
      departments: [
        {
          id: "core",
          name: "Core",
          share: 60,
          capacity: Math.max(1, demand),
          fixed: 0,
          use: { shared: 1 },
        },
        {
          id: "new",
          name: "New business",
          share: 40,
          capacity: Math.max(1, demand),
          fixed: 0,
          use: { shared: 1 },
        },
      ],
    };
  const [draft, set] = useState(initial);
  const [error, warn] = useState("");
  function department(
    i: number,
    patch: Partial<Organization["departments"][number]>,
  ) {
    set({
      ...draft,
      departments: draft.departments.map((d, j) =>
        i === j ? { ...d, ...patch } : d,
      ),
    });
  }
  function resource(
    i: number,
    patch: Partial<Organization["resources"][number]>,
  ) {
    set({
      ...draft,
      resources: draft.resources.map((r, j) =>
        i === j ? { ...r, ...patch } : r,
      ),
    });
  }
  function unused(prefix: string, ids: string[]) {
    let n = 1;
    while (ids.includes(prefix + n)) n++;
    return prefix + n;
  }
  return (
    <details>
      <summary>Departments and shared resources</summary>
      <p>
        Allocate requested volume across departments. Capacity and resource
        usage are in reference-price volume units. Department fixed costs are
        added to the branch’s fixed costs. Changes apply to all branches.
      </p>
      <label>
        Allocation{" "}
        <select
          aria-label="Allocation"
          value={draft.allocation}
          onChange={(e) =>
            set({
              ...draft,
              allocation: e.target.value as Organization["allocation"],
            })
          }
        >
          <option>Proportional</option>
          <option>Priority</option>
          <option>Fair share</option>
        </select>
      </label>
      <p>
        Proportional scales all capped department requests together. Priority
        fills departments in the order shown. Fair share redistributes unused
        capacity to departments that can still use it.
      </p>
      <h4>Shared resources</h4>
      {draft.resources.map((r, i) => (
        <fieldset key={r.id}>
          <legend>{r.id}</legend>
          <label>
            Resource name{" "}
            <input
              value={r.name}
              onChange={(e) => resource(i, { name: e.target.value })}
            />
          </label>
          <label>
            Monthly capacity{" "}
            <input
              type="number"
              min={0}
              step="any"
              value={r.capacity}
              onChange={(e) => resource(i, { capacity: +e.target.value })}
            />
          </label>
          <button
            onClick={() =>
              set({
                ...draft,
                resources: draft.resources.filter((_, j) => i !== j),
                departments: draft.departments.map((d) => ({
                  ...d,
                  use: Object.fromEntries(
                    Object.entries(d.use).filter(([k]) => k !== r.id),
                  ),
                })),
              })
            }
          >
            Remove resource
          </button>
        </fieldset>
      ))}
      <button
        disabled={draft.resources.length >= 16}
        onClick={() =>
          set({
            ...draft,
            resources: [
              ...draft.resources,
              {
                id: unused(
                  "r",
                  draft.resources.map((r) => r.id),
                ),
                name: "New resource",
                capacity: Math.max(1, demand),
              },
            ],
          })
        }
      >
        Add resource
      </button>
      <h4>Departments</h4>
      {draft.departments.map((d, i) => (
        <fieldset key={d.id}>
          <legend>{d.id}</legend>
          <label>
            Department name{" "}
            <input
              value={d.name}
              onChange={(e) => department(i, { name: e.target.value })}
            />
          </label>
          {(["share", "capacity", "fixed"] as const).map((k) => (
            <label key={k}>
              {k === "share"
                ? "Demand weight"
                : k === "capacity"
                  ? "Monthly capacity"
                  : "Monthly fixed cost (₹ lakh)"}
              <input
                type="number"
                min={0}
                step="any"
                value={d[k]}
                onChange={(e) => department(i, { [k]: +e.target.value })}
              />
            </label>
          ))}
          {draft.resources.map((r) => (
            <label key={r.id}>
              Units of {r.name} per volume unit
              <input
                type="number"
                min={0}
                step="any"
                value={d.use[r.id] ?? 0}
                onChange={(e) =>
                  department(i, { use: { ...d.use, [r.id]: +e.target.value } })
                }
              />
            </label>
          ))}
          <button
            disabled={i === 0}
            onClick={() => {
              const ds = [...draft.departments];
              [ds[i - 1], ds[i]] = [ds[i], ds[i - 1]];
              set({ ...draft, departments: ds });
            }}
          >
            Move up in priority
          </button>
          <button
            disabled={draft.departments.length === 1}
            onClick={() =>
              set({
                ...draft,
                departments: draft.departments.filter((_, j) => i !== j),
              })
            }
          >
            Remove department
          </button>
        </fieldset>
      ))}
      <button
        disabled={draft.departments.length >= 24}
        onClick={() =>
          set({
            ...draft,
            departments: [
              ...draft.departments,
              {
                id: unused(
                  "d",
                  draft.departments.map((d) => d.id),
                ),
                name: "New department",
                share: 10,
                capacity: Math.max(1, demand),
                fixed: 0,
                use: {},
              },
            ],
          })
        }
      >
        Add department
      </button>
      <button
        onClick={() => {
          const v = organizationSchema.safeParse(draft);
          if (!v.success) {
            warn(v.error.issues[0]?.message ?? "Check inputs.");
            return;
          }
          warn("");
          apply(v.data);
        }}
      >
        Apply departments
      </button>
      <button
        onClick={() => {
          set(initial());
          warn("");
        }}
      >
        Reset draft
      </button>
      {value && (
        <button onClick={() => apply(undefined)}>
          Remove department model
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
