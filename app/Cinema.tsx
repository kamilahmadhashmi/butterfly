import { useState, useRef, useMemo, useEffect } from "react";
import {
  base,
  simulate,
  money,
  delta,
  type Ledger,
} from "../lib/engine";
import { run, assess, type Policy } from "../lib/worlds";
import { wingData } from "./Wings";
import { fiscalPeriods, fiscalName } from "../lib/calendar";
import "./cinema.css";
const titles = [
  "A single decision",
  "Back to the beginning",
  "Two paths diverge",
  "The domino effect",
  "The cash threshold",
  "Side by side",
  "A thousand futures",
  "The uncertainty band",
  "Inside the decision",
  "The closing balance",
  "A shock travels",
  "Back to history",
];
const mint = "#78f6d3",
  rose = "#fc8da3",
  purple = "#b99aff",
  sand = "#ffc180";
const clamp = (x: number) => Math.min(1, Math.max(x, 0));
const ease = (v: number) => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
const blend = (a: number, b: number, t: number) => a + (b - a) * t;
type Pt = [number, number];
export default function Cinema({
  l,
  p,
  seed,
  name,
  close,
}: {
  l: Ledger;
  p: Policy;
  seed: number;
  name: string;
  close: () => void;
}) {
  const months = fiscalPeriods(l);
  const box = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    bar = useRef<HTMLInputElement>(null),
    fade = useRef<{ image: HTMLCanvasElement; start: number } | null>(null);
  const [reduced, reduce] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [playing, play] = useState(!reduced),
    [scene, set] = useState(0);
  const progress = useRef(reduced ? 1 : 0);
  const data = useMemo(() => {
    const ref = simulate(base, l).map((v) => v.cash),
      rows = run(l, p),
      alt = rows.map((v) => v.cash),
      test = assess(l, p, seed);
    const shock = p.shock === "None" ? "Recession" : p.shock;
    const stress = run(l, { ...p, shock }).map((v) => v.cash),
      normal = run(l, { ...p, shock: "None" }).map((v) => v.cash);
    const different = alt.findIndex((v, i) => Math.abs(v - ref[i]) > 0.00001);
    const short = alt.findIndex((v) => v <= 0);
    const i = different < 0 ? p.start : different;
    const captions = [
      l.label + " · " + name + " · All cash balances in ₹ lakh.",
      "History began with " +
        money(l.opening) +
        " and closed at " +
        money(ref[11]) +
        ".",
      different < 0
        ? "These cash paths coincide. Change a decision in the Lab to separate them."
        : "Cash first differs in " +
          months[i] +
          ". The gap that month is " +
          delta(alt[i] - ref[i]) +
          ".",
      p.hires +
        " hires from " +
        months[p.start] +
        ". Payroll changes immediately. Capacity ramps over " +
        (l.assumptions?.rampMonths ?? 4) +
        " months under the current model.",
      short < 0
        ? "The branch stays above zero. Its lowest month ends at " +
          money(Math.min(...alt)) +
          "."
        : months[short] +
          " is the first month at or below zero. Later months assume continued operations.",
      fiscalName(l,11) + " · History " +
        money(ref[11]) +
        " · Branch " +
        money(alt[11]) +
        ".",
      "50 paths sampled from 1,000 paired trials. " +
        test.alive +
        " stayed above zero throughout the year.",
      fiscalName(l,11) + " · P5 " +
        money(test.low) +
        " · Median " +
        money(test.median) +
        " · P95 " +
        money(test.high) +
        ".",
      months[i] +
        " · Receipts " +
        money(rows[i].income) +
        " · Costs " +
        money(rows[i].cost) +
        " · Funding " +
        money(rows[i].funding) +
        ".",
      "The branch changes closing cash by " +
        delta(alt[11] - ref[11]) +
        " relative to history.",
      (p.shock === "None" ? "Preview only · " : "") +
        shock +
        " at " +
        p.severity +
        "% from " +
        months[p.at] +
        ". " + fiscalName(l,11) + " impact " +
        delta(stress[11] - normal[11]) +
        " versus no shock.",
      "The replay returns to recorded cash. Your experiment remains unchanged.",
    ];
    return {
      ref,
      rows,
      alt,
      test,
      stress,
      normal,
      i,
      short,
      captions,
      wing: wingData().coords,
    };
  }, [l, p, seed, name]);
  useEffect(() => {
    const d = box.current!;
    d.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
      d.close();
    };
  }, []);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    function changed() {
      reduce(preference.matches);
      if (preference.matches) {
        play(false);
        progress.current = 1;
        if (bar.current) bar.current.value = "1";
      }
    }
    preference.addEventListener("change", changed);
    return () => preference.removeEventListener("change", changed);
  }, []);
  function seek(n: number, t = reduced ? 1 : 0) {
    fade.current = null;
    progress.current = t;
    set(n);
    if (bar.current) bar.current.value = String(t);
  }
  useEffect(() => {
    const c = canvas.current!,
      ctx = c.getContext("2d")!;
    const { ref, alt, test, stress, normal, i, short, wing } = data;
    const lo = Math.min(
        0,
        ...ref,
        ...alt,
        ...stress,
        ...normal,
        ...test.trails.flat(),
        ...test.bands.flat(),
      ),
      hi = Math.max(
        1,
        ...ref,
        ...alt,
        ...stress,
        ...normal,
        ...test.trails.flat(),
        ...test.bands.flat(),
      );
    let frame = 0, last = 0, painted = 0;
    function paint(t: number) {
      const w = c.clientWidth,
        h = c.clientHeight,
        d = Math.min(2, devicePixelRatio);
      if (!w || !h) return;
      if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
        c.width = Math.round(w * d);
        c.height = Math.round(h * d);
      }
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const a = ease(t * 1.3),
        left = w < 600 ? 34 : 62,
        right = w - left,
        top = 35,
        bottom = h - 44;
      const focus = scene === 8 ? ease(t * 1.6) * 1.4 : 0;
      const X = (j: number) => left + ((right - left) * j) / 11;
      const Y = (v: number) => bottom - ((bottom - top) * (v - lo)) / (hi - lo);
      function project(j: number, v: number, z = 0): Pt {
        const distance = 1 / (1 + z * 0.32);
        const x = blend(X(j), w / 2 + (X(j) - X(i)) * 2.3, focus / 1.4);
        const y = blend(Y(v), h / 2 + (Y(v) - Y(alt[i])) * 1.8, focus / 1.4);
        return [
          w / 2 + (x - w / 2 + z * w * 0.09) * distance,
          h / 2 + (y - h / 2 - z * h * 0.16) * distance,
        ];
      }
      function line(points: Pt[], color: string, width = 1, alpha = 1) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = width;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        points.forEach(([x, y], k) =>
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y),
        );
        ctx.stroke();
        ctx.restore();
      }
      function label(
        text: string,
        x: number,
        y: number,
        color = "#b4adce",
        size = 12,
      ) {
        ctx.fillStyle = color;
        ctx.textAlign = "center";
        ctx.font = size + "px system-ui";
        ctx.fillText(text, x, y);
      }
      function dot([x, y]: Pt, color: string, r = 4) {
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 16;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      function ring([x, y]: Pt, r: number, color: string, opacity: number) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.globalAlpha = opacity;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      for (let k = 0; k < 175; k++) {
        ctx.fillStyle =
          "rgba(199,180,255," + (0.1 + (0.28 * (k % 7)) / 7) + ")";
        ctx.fillRect((k * 127.39 + t * 7) % w, (k * k * 31.79) % h, 1.3, 1.3);
      }
      if (scene === 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const s = Math.min(w / 640, h / 456);
        const theta = 0.44 * Math.sin(t * 6) + 0.13;
        const sin = Math.sin(theta), cos = Math.cos(theta);
        for (let k = 0; k < wing.length; k += 12) {
          const x = wing[k],
            y = wing[k + 1],
            z = wing[k + 2],
            q = ease(t * 2.1 - Math.abs(x) / 330);
          const depth = z + Math.abs(x) * sin,
            scale = (s * 760) / (760 - depth);
          const u = blend(
              Math.sin(k) * w * 0.42,
              x * cos * scale,
              q,
            ),
            v = blend(Math.cos(k * 0.32) * 3 - y * 0.08, -y * scale, q);
          ctx.fillStyle = k % 5 === 0 ? "#76f6dc99" : "#b18aff88";
          ctx.fillRect(w / 2 + u, h * 0.48 + v, 1.55, 1.55);
        }
        ctx.restore();
        return;
      }
      if (scene === 3) {
        const stages = ["Hiring", "Payroll", "Capacity", "Receipts", "Cash"];
        const nodes: Pt[] = [
          [0.1, 0.5],
          [0.35, 0.23],
          [0.35, 0.76],
          [0.62, 0.76],
          [0.87, 0.5],
        ].map(([x, y]) => [x * w, y * h]);
        for (const [u, v, delay] of [
          [0, 1, 0],
          [0, 2, 0],
          [2, 3, 0.23],
          [3, 4, 0.46],
          [1, 4, 0.21],
        ]) {
          const q = clamp((t - delay) * 3.2);
          const pt: Pt = [
            blend(nodes[u][0], nodes[v][0], q),
            blend(nodes[u][1], nodes[v][1], q),
          ];
          line([nodes[u], nodes[v]], "#40375d", 2);
          line([nodes[u], pt], u === 1 ? rose : mint, 2);
          dot(pt, purple);
        }
        nodes.forEach((pt, k) => {
          dot(pt, purple, 7);
          ring(pt, 16 + k * 2, purple, 0.65);
          label(stages[k], pt[0], pt[1] + 43, "#ede6ff", w < 500 ? 10 : 14);
        });
        return;
      }
      for (let j = 0; j < 12; j++) {
        const [x] = project(j, 0);
        line(
          [
            [x, top],
            [x, bottom],
          ],
          "#eeeaff",
          1,
          0.07,
        );
        if (w > 580 || j % 3 === 0 || j === 11)
          label(months[j], x, bottom + 26);
      }
      for (const v of [hi, 0, lo].filter((v, k, a) => a.indexOf(v) === k)) {
        const y = project(0, v)[1];
        if (v !== 0 && Math.abs(y - project(0, 0)[1]) < 16) continue;
        line(
          [
            [left, y],
            [right, y],
          ],
          v === 0 ? rose : "#ddd5ff",
          1,
          v === 0 ? 0.55 : 0.15,
        );
        label(
          Math.abs(v) >= 10000
            ? (v / 1000).toFixed(0) + "k"
            : String(Math.round(v)),
          left / 2,
          y + 4,
          v === 0 ? rose : "#cec6ed",
          10,
        );
      }
      function trace(
        values: number[],
        color: string,
        u = 11,
        width = 2,
        alpha = 1,
        z = 0,
      ) {
        const n = Math.floor(u),
          pt = project(
            u,
            blend(values[n], values[Math.min(11, n + 1)], u - n),
            z,
          );
        line(
          [...values.slice(0, n + 1).map((v, k) => project(k, v, z)), pt],
          color,
          width,
          alpha,
        );
        if (width >= 2) dot(pt, color);
        return pt;
      }
      if (scene === 1) {
        trace(ref, purple, 11, 1, 0.45);
        trace(ref, purple, 11 * (1 - a), 3);
        return;
      }
      if (scene === 6 || scene === 7) {
        const q = scene === 6 ? a : 1 - a;
        test.trails.forEach((r, k) =>
          trace(
            r.map((v, j) =>
              blend(scene === 6 ? alt[j] : test.bands[j][1], v, q),
            ),
            k % 3 ? purple : mint,
            11,
            1,
            0.24,
            (k - 25) * q * 0.018,
          ),
        );
        if (scene === 7) {
          const edge = (k: number) =>
            test.bands.map((v, j) => project(j, v[k]));
          ctx.beginPath();
          [...edge(0), ...edge(2).reverse()].forEach(([x, y], j) =>
            j ? ctx.lineTo(x, y) : ctx.moveTo(x, y),
          );
          ctx.closePath();
          ctx.fillStyle = "rgba(173,134,255," + a * 0.33 + ")";
          ctx.fill();
          line(edge(0), purple, 1, a);
          line(edge(2), purple, 1, a);
          line(edge(1), mint, 2);
        }
        return;
      }
      if (scene === 10) {
        trace(normal, purple);
        const front = p.at + (11 - p.at) * a;
        trace(stress, sand, front, 3);
        const center = project(p.at, normal[p.at]);
        for (let k = 0; k < 4; k++) {
          const q = (a * 1.6 + k * 0.25) % 1;
          ring(center, q * Math.min(w, h) * 0.49, sand, 1 - q);
        }
        return;
      }
      const u = scene === 5 ? 11 * a : 11;
      trace(ref, purple, u, 2, 0.82);
      const z = 0;
      const current =
        scene === 11 ? alt.map((v, k) => blend(v, ref[k], a)) : alt;
      trace(current, mint, scene === 2 ? i + (11 - i) * a : u, 3, 1, z);
      if (scene === 4) {
        const j = short < 0 ? alt.indexOf(Math.min(...alt)) : short,
          pt = project(j, alt[j]);
        ring(pt, 12 + 30 * a, short < 0 ? mint : rose, 1 - 0.6 * a);
        dot(pt, short < 0 ? mint : rose, 6);
      }
      if (scene === 5)
        line(
          [
            [X(u), top],
            [X(u), bottom],
          ],
          "#fff",
          1,
          0.6,
        );
      if (scene === 8) {
        const pt = project(i, alt[i]);
        ring(pt, 24, mint, 0.8);
        dot(pt, mint, 7);
      }
      if (scene === 9) {
        const n = blend(ref[11], alt[11], a);
        ctx.fillStyle = "rgba(13,10,28,.75)";
        ctx.fillRect(0, h / 2 - 62, w, 94);
        label(money(n), w / 2, h / 2, "#fff", Math.min(58, w * 0.095));
      }
    }
    function tick(now: number) {
      if (document.hidden) {
        last = 0;
        return;
      }
      if (playing && last)
        progress.current = clamp(
          progress.current + Math.min(100, now - last) / 4300,
        );
      last = now;
      // Limit expensive canvas work to about 30 frames per second.
      if (!playing || !painted || now - painted >= 32) {
        paint(progress.current);
        const transition = fade.current;
        if (transition && playing && !reduced) {
          const t = clamp((now - transition.start) / 260);
          if (t < 1) {
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 1 - ease(t);
            ctx.drawImage(transition.image, 0, 0, c.width, c.height);
            ctx.restore();
          } else fade.current = null;
        } else if (transition) fade.current = null;
        painted = now;
        if (bar.current) bar.current.value = String(progress.current);
      }
      if (!playing) return;
      if (progress.current >= 1) {
        if (scene === 11) {
          play(false);
          return;
        }
        if (!reduced && c.width && c.height) {
          const image = document.createElement("canvas");
          image.width = c.width; image.height = c.height;
          image.getContext("2d")?.drawImage(c, 0, 0);
          fade.current = { image, start: now };
        }
        progress.current = 0;
        set(scene + 1);
        return;
      }
      frame = requestAnimationFrame(tick);
    }
    function restart() {
      cancelAnimationFrame(frame);
      last = 0;
      painted = 0;
      frame = requestAnimationFrame(tick);
    }
    const observer = new ResizeObserver(restart);
    observer.observe(c);
    const slider = bar.current!;
    slider.addEventListener("input", restart);
    document.addEventListener("visibilitychange", restart);
    restart();
    return () => {
      observer.disconnect();
      slider.removeEventListener("input", restart);
      document.removeEventListener("visibilitychange", restart);
      cancelAnimationFrame(frame);
    };
  }, [scene, data, playing, reduced]);
  return (
    <dialog
      ref={box}
      className="movie"
      aria-label="Decision replay"
      onCancel={close}
    >
      <div className="movie-head">
        <small>
          {" "}
          BUTTERFLY　 /　 REPLAY　 {String(scene + 1).padStart(2, "0")} / 12
        </small>
        <button onClick={close}>Close replay</button>
      </div>
      <h2>{titles[scene]}</h2>
      <canvas ref={canvas} aria-label={data.captions[scene]} role="img" />
      <p>{data.captions[scene]}</p>
      <div className="movie-keys">
        {scene > 0 && scene !== 3 && (
          <small>
            {scene === 7
              ? "VIOLET · P5–P95　 /　 MINT · MEDIAN"
              : scene === 1
                ? "VIOLET · HISTORY"
                : scene === 6
                  ? "SIMULATED PATHS"
                  : scene === 10
                    ? "VIOLET · NO SHOCK　 /　 GOLD · SHOCK"
                    : "VIOLET · HISTORY　 /　 MINT · BRANCH"}
          </small>
        )}
      </div>
      <input
        aria-label="Scene progress"
        type="range"
        min={0}
        max={1}
        step={0.001}
        defaultValue={progress.current}
        ref={bar}
        onInput={(e) => {
          play(false);
          progress.current = +e.currentTarget.value;
        }}
      />
      <div className="movie-head">
        <button disabled={!scene} onClick={() => seek(scene - 1)}>
          Previous
        </button>
        <button
          onClick={() => {
            if (!playing && progress.current === 1)
              seek(scene === 11 ? 0 : scene, 0);
            reduce(false);
            play(!playing);
          }}
        >
          {playing ? "Pause replay" : "Play replay"}
        </button>
        <button disabled={scene === 11} onClick={() => seek(scene + 1)}>
          Next
        </button>
        <select
          aria-label="Choose scene"
          value={scene}
          onChange={(e) => {
            play(false);
            seek(+e.target.value, 1);
          }}
        >
          {titles.map((title, n) => (
            <option key={title} value={n}>
              {n + 1} · {title}
            </option>
          ))}
        </select>
      </div>
    </dialog>
  );
}
