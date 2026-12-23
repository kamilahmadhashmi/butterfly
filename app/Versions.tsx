import { useEffect, useState } from "react";
import { fileSchema, type Experiment } from "../lib/worlds";
const key = "butterfly-checkpoints-1";
type Record = { date: string; org: string; data: Experiment };
export default function Versions({
  data,
  restore,
}: {
  data: Experiment;
  restore: (x: Experiment) => boolean;
}) {
  const [records, set] = useState<Record[]>([]),
    [org, name] = useState(""),
    [msg, say] = useState("");
  useEffect(() => {
    try {
      set(
        JSON.parse(localStorage.getItem(key) || "[]").map((r: Record) => ({
          date: String(r.date),
          org: String(r.org),
          data: fileSchema.parse(r.data),
        })),
      );
    } catch {
      say("Saved versions could not be read.");
    }
  }, []);
  function save(next: Record[]) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      set(next);
      say("Saved on this device.");
    } catch {
      say("Storage unavailable. Export JSON instead.");
    }
  }
  return (
    <details>
      <summary>Organisations & version history · {records.length}</summary>
      <p>
        Keep up to 40 labelled checkpoints on this browser, separate from Google
        sign-in. Export JSON for a portable copy.
      </p>
      <label>
        Organisation or project
        <input
          value={org}
          maxLength={50}
          placeholder={data.ledger.label}
          onChange={(e) => name(e.target.value)}
        />
      </label>
      <button
        disabled={records.length >= 40}
        onClick={() =>
          save([
            {
              date: new Date().toLocaleString(),
              org: org.trim() || data.ledger.label,
              data,
            },
            ...records,
          ])
        }
      >
        Save checkpoint
      </button>
      <p role="status">{msg}</p>
      {records.map((r, i) => (
        <div key={i}>
          <b>{r.org}</b> · {r.date} · {r.data.branches.length} branches{" "}
          <button onClick={() => restore(r.data)}>Restore</button>
          <button
            onClick={() => {
              if (confirm("Delete this local checkpoint?"))
                save(records.filter((_, j) => j !== i));
            }}
          >
            Delete
          </button>
        </div>
      ))}
    </details>
  );
}
