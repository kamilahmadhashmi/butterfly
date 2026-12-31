import { useRef, useState, useMemo, useEffect } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import { money, base, simulate } from "../lib/engine";
import { fiscalPeriods } from "../lib/calendar";
import { run, type Experiment } from "../lib/worlds";
type Point = {
  x: number;
  y: number;
  z: number;
  k: number;
  i: number;
  cash: number;
};
export default function Universe({
  x,
  idx,
  m,
  select,
  fork,
}: {
  x: Experiment;
  idx: number;
  m: number;
  select: (k: number, i: number) => void;
  fork: () => void;
}) {
  const months = fiscalPeriods(x.ledger);
  const ref = useRef<HTMLCanvasElement>(null);
  const dots = useRef<Point[]>([]),
    gesture = useRef<
      | { x: number; y: number; move: boolean; pt?: Point; origin: number[] }
      | undefined
    >(undefined);
  const [size, resize] = useState(700),
    [pan, shift] = useState([0, 0]),
    [zoom, scale] = useState(1),
    [yaw, orbit] = useState(-18),
    [pitch, tilt] = useState(14),
    [offset, place] = useState<Record<number, number[]>>({}),
    [hover, mark] = useState<Point>();
  const rows = useMemo(
    () => [
      simulate(base, x.ledger),
      ...x.branches.map((b) => run(x.ledger, b.p)),
    ],
    [x],
  );
  const names = ["History", ...x.branches.map((b) => b.name)];
  const colors = [
    "#dbd2f9",
    "#6eead0",
    "#c497ff",
    "#ffb87a",
    "#f589b9",
    "#85bfff",
  ];
  useEffect(() => {
    const o = new ResizeObserver(() => resize(ref.current?.clientWidth || 700));
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    const c = ref.current!,
      h = c.clientHeight,
      w = size,
      d = Math.min(2, devicePixelRatio);
    c.width = w * d;
    c.height = h * d;
    const ctx = c.getContext("2d")!;
    ctx.scale(d, d);
    const camera = new PerspectiveCamera(44, w / h, 0.01, 500);
    const turn = (yaw * Math.PI) / 180,
      angle = (pitch * Math.PI) / 180;
    const radius = Math.max(11, (16 * h) / w, rows.length * 0.82);
    camera.position.set(
      radius * Math.sin(turn) * Math.cos(angle),
      radius * Math.sin(angle),
      radius * Math.cos(turn) * Math.cos(angle),
    );
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const values = rows.flatMap((r) => r.map((v) => v.cash)),
      lo = Math.min(...values, 0),
      hi = Math.max(1, ...values);
    const draw = (u: number, v: number, z: number, ox = 0, oy = 0) => {
      const a = new Vector3(u, v, z).project(camera);
      return {
        x: w / 2 + ((a.x * w) / 2) * zoom + pan[0] + ox,
        y: h / 2 - ((a.y * h) / 2) * zoom + pan[1] + oy,
        z: a.z,
      };
    };
    const pts: Point[][] = rows.map((row, k) =>
      row.map((r, i) => {
        const lane = k === 0 ? 0 : k % 2 ? Math.ceil(k / 2) : -k / 2;
        const [ox, oy] = offset[k] || [0, 0];
        return {
          ...draw(
            i - 5.5,
            4.4 * ((r.cash - lo) / (hi - lo) - 0.5) +
              lane * (rows.length <= 4 && w < 550 ? 1.55 : 0.95),
            lane * 0.45,
            ox,
            oy,
          ),
          k,
          i,
          cash: r.cash,
        };
      }),
    );
    ctx.save();
    for (let j = 0; j < 340; j++) {
      const xx = (((j * 119.21 + pan[0]) % w) + w) % w,
        yy = (((j * j * 13.641 + pan[1]) % h) + h) % h;
      ctx.fillStyle = j % 3 ? "#b5a0fc40" : "#d9cfff77";
      ctx.fillRect(xx, yy, 1.3, 1.3);
    }
    const path = (
      points: { x: number; y: number }[],
      color: string,
      width: number,
    ) => {
      ctx.beginPath();
      points.forEach((a, j) =>
        j ? ctx.lineTo(a.x, a.y) : ctx.moveTo(a.x, a.y),
      );
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    for (let j = 0; j < 12; j++)
      path([draw(j - 5.5, -2.6, -3), draw(j - 5.5, -2.6, 3)], "#ad90eb2b", 1);
    for (let j = -3; j <= 3; j++)
      path([draw(-5.5, -2.6, j), draw(5.5, -2.6, j)], "#ad90eb2b", 1);
    dots.current = [];
    const order = pts
      .map((_, k) => k)
      .filter((k) => k !== idx + 1)
      .concat(idx + 1);
    for (const k of order) {
      const row = pts[k],
        color = k ? colors[1 + ((k - 1) % 5)] : colors[0],
        active = k === idx + 1;
      if (k) {
        const parent = k === 1 ? 0 : x.branches[k - 1].parent + 1;
        let first = row.findIndex(
          (v, i) => Math.abs(v.cash - pts[parent][i].cash) > 0.00001,
        );
        if (first < 0)
          first = x.branches[k - 1].forkMonth ?? x.branches[k - 1].p.at;
        ctx.setLineDash([4, 5]);
        path([pts[parent][first], row[first]], color + "bb", 1.5);
        ctx.setLineDash([]);
      }
      ctx.shadowColor = color;
      ctx.shadowBlur = active ? 12 : 2;
      path(row, color + (active ? "ff" : "a0"), active ? 2.8 : 1.4);
      for (const a of row) {
        dots.current.push(a);
        const selected =
          (a.i === m && active) || (hover?.k === k && hover?.i === a.i);
        ctx.beginPath();
        ctx.arc(a.x, a.y, selected ? 7 : active ? 4 : 3, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        if (selected) {
          ctx.beginPath();
          ctx.arc(a.x, a.y, 12, 0, Math.PI * 2);
          ctx.strokeStyle = color;
          ctx.stroke();
        }
      }
      ctx.shadowBlur = 0;
    }
    const selected = pts[idx + 1][m];
    const text = months[m] + " · " + money(selected.cash);
    ctx.font = "12px system-ui";
    const width = ctx.measureText(text).width + 18;
    const left = Math.min(w - width - 5, Math.max(5, selected.x - width / 2));
    const y = selected.y < h / 2 ? h - 36 : 8;
    ctx.fillStyle = "#1e1938";
    ctx.fillRect(left, y, width, 27);
    ctx.fillStyle = "#f7f1ff";
    ctx.fillText(text, left + 9, y + 18);
    ctx.restore();
  }, [rows, idx, m, pan, zoom, yaw, pitch, size, offset, hover]);
  const hit = (x: number, y: number) =>
    dots.current
      .slice()
      .reverse()
      .find((a) => Math.hypot(a.x - x, a.y - y) < 13);
  function reset() {
    shift([0, 0]);
    place({});
    orbit(-18);
    tilt(14);
    scale(1);
    mark(undefined);
  }
  return (
    <section className="space">
      <div className="world-actions">
        <button onClick={() => scale(Math.min(6, zoom * 1.3))}>Zoom in</button>
        <button onClick={() => scale(Math.max(0.15, zoom / 1.3))}>
          Zoom out
        </button>
        <button onClick={reset}>Reset camera</button>
        <button onClick={fork}>Branch at {months[m]}</button>
      </div>
      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          fontSize: 13,
          marginTop: 12,
          maxHeight: 90,
          overflow: "auto",
        }}
      >
        {names.map((name, j) => (
          <span
            key={j}
            style={{
              color: j ? colors[1 + ((j - 1) % 5)] : colors[0],
              fontWeight: j === idx + 1 ? 700 : 400,
            }}
          >
            ● {name}
          </span>
        ))}
      </div>
      <canvas
        ref={ref}
        aria-label="Three-dimensional timeline explorer. Select a branch and month using the controls below."
        onPointerDown={(e) => {
          const pt = hit(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
          gesture.current = {
            x: e.clientX,
            y: e.clientY,
            pt,
            move: false,
            origin: pt ? offset[pt.k] || [0, 0] : pan,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const g = gesture.current;
          if (!g) {
            mark(hit(e.nativeEvent.offsetX, e.nativeEvent.offsetY));
            return;
          }
          const dx = e.clientX - g.x,
            dy = e.clientY - g.y;
          if (Math.hypot(dx, dy) > 4) g.move = true;
          if (!g.move) return;
          const a = [g.origin[0] + dx, g.origin[1] + dy];
          if (g.pt) place((o) => ({ ...o, [g.pt!.k]: a }));
          else shift(a);
          mark(undefined);
        }}
        onPointerUp={() => {
          const g = gesture.current;
          if (g?.pt && !g.move) {
            mark(g.pt);
            select(g.pt.k ? g.pt.k - 1 : idx, g.pt.i);
          }
          gesture.current = undefined;
        }}
        onPointerCancel={() => (gesture.current = undefined)}
        onPointerLeave={() => mark(undefined)}
      />
      <p>
        {hover
          ? names[hover.k] + " · " + months[hover.i] + " · " + money(hover.cash)
          : names[idx + 1] +
            " · " +
            months[m] +
            " · " +
            money(rows[idx + 1][m].cash)}
      </p>
      <div className="op-controls">
        <label>
          Orbit
          <input
            type="range"
            min="-65"
            max="65"
            value={yaw}
            onChange={(e) => orbit(+e.target.value)}
          />
        </label>
        <label>
          Tilt
          <input
            type="range"
            min="-50"
            max="60"
            value={pitch}
            onChange={(e) => tilt(+e.target.value)}
          />
        </label>
        <label>
          Active branch
          <select value={idx} onChange={(e) => select(+e.target.value, m)}>
            {x.branches.map((b, i) => (
              <option value={i} key={i}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Decision month
          <select value={m} onChange={(e) => select(idx, +e.target.value)}>
            {months.map((v, i) => (
              <option value={i} key={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>
        Drag empty space to pan or a point to move its timeline. Dashed links
        show the first cash difference, or the selected fork month for identical
        paths. Lane offsets separate branches. Use the chart for scaled cash
        values. A fork copies the full policy and sets its intervention month.
        Hiring and launch keep their separate dates.
      </p>
    </section>
  );
}
