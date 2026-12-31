"use client";
import { useState } from "react";
import { graphSensitivity } from "../lib/graph-sensitivity";
import { type Projection } from "../lib/projection";
import { money } from "../lib/engine";

export default function GraphSensitivity({ s, branch }: { s: Projection; branch: number }) {
  const choices = (s.graph ?? []).flatMap(n => n.inputs.map((e, i) => ({
    key: n.id + ":" + i, node: n.id, input: i, label: n.label + " · " + e.source,
  })));
  const [key, setKey] = useState("");
  const [percent, setPercent] = useState(10);
  const [result, setResult] = useState<{
    snapshot: Projection; branch: number; key: string; percent: number;
    values: ReturnType<typeof graphSensitivity>;
  }>();
  const selected = choices.find(c => c.key === key) ?? choices[0];
  const visible = result && result.snapshot === s && result.branch === branch &&
    result.key === selected?.key && result.percent === percent;
  const [error, warn] = useState("");
  if (!selected) return null;
  return <details>
    <summary>Relationship sensitivity</summary>
    <p>Change one input weight in both directions and recalculate the selected branch.
      The change is a percentage of the larger of one and the absolute weight.
      This measures model sensitivity and does not establish causality.</p>
    <label>Relationship input <select value={selected.key} onChange={e => setKey(e.target.value)}>
      {choices.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
    </select></label>
    <label>Weight change (%) <input type="number" min={1} max={100} value={percent}
      onChange={e => setPercent(+e.target.value)} /></label>
    <button onClick={() => {
      try {
        const values = graphSensitivity(s, branch, selected.node, selected.input, percent / 100);
        setResult({ snapshot: s, branch, key: selected.key, percent, values });
        warn("");
      } catch (e) { warn((e as Error).message); }
    }}>Run sensitivity check</button>
    {error && <p role="alert">{error}</p>}
    {visible && <div>
      <p>Baseline weight {result.values.weight} · closing cash {money(result.values.baseline.closing)}</p>
      <div className="table" tabIndex={0} role="region" aria-label="Sensitivity results"><table>
        <thead><tr><th>Weight</th><th>Closing cash</th><th>Cash change</th><th>Minimum cash</th><th>Revenue</th></tr></thead>
        <tbody>{result.values.cases.map(c => <tr key={c.weight}>
          <th>{c.weight}</th><td>{money(c.closing)}</td><td>{money(c.closingChange)}</td>
          <td>{money(c.minimum)}</td><td>{money(c.revenue)}</td>
        </tr>)}</tbody>
      </table></div>
    </div>}
  </details>;
}
