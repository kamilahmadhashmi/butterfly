"use client";
import { useRef, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Pause, Play } from "lucide-react";
const Flight = dynamic(() => import("./Flight"), { ssr: false });
// Cubic outlines with an asymmetric fold on the hindwing. Each rib is sampled in 3D.
function createWingData() {
  let seed = 7;
  const rnd = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const coords: number[] = [],
    colors: number[] = [],
    sizes: number[] = [];
  function dot(x: number, y: number, z: number, c: number[], size: number) {
    coords.push(x, y, z);
    colors.push(...c);
    sizes.push(size);
  }
  for (const side of [-1, 1]) {
    for (let hind = 0; hind < 2; hind++) {
      const curve = (a: number, b: number, c: number, d: number, t: number) =>
        a * (1 - t) ** 3 +
        3 * b * t * (1 - t) ** 2 +
        3 * c * t * t * (1 - t) +
        d * t ** 3;
      for (let rib = 0; rib < 104; rib++) {
        const f = rib / 103;
        let x = hind
          ? curve(199, 234, 90, 56, f)
          : curve(266, 294, 215, 170, f);
        let y = hind
          ? curve(-20, -75, -229, -160, f)
          : curve(169, 74, -52, -19, f);
        x += Math.sin(f * 16 + hind) * 6;
        y += Math.sin(f * 13) * 8;
        const col = hind
          ? [0.58 + f * 0.33, 0.44 + f * 0.22, 1]
          : [0.96 - 0.47 * f, 0.76 - 0.3 * f, 1];
        for (let j = 0; j < 210; j++) {
          const t = j / 209;
          const xx = curve(
            2,
            54 + 30 * f,
            hind ? 164 - 118 * f : 206 - 50 * f,
            x,
            t,
          );
          const yy =
            curve(
              hind ? -7 : 1,
              hind ? -18 - 90 * f : 99 - 147 * f,
              hind ? y * 1.12 : y + 12 + 45 * (1 - f),
              y,
              t,
            ) +
            Math.sin(t * 7 + f * 6) * 14 * Math.sin(t * Math.PI);
          const z = Math.sin(f * 11 + t * 6) * 18 * t;
          const edge = j >= 208 || rib % 8 === 0 || rib === 103;
          if (!edge && rnd() < 0.36) continue;
          const loose = rnd() < 0.09 ? 14 : edge ? 0.12 : 1.4;
          const b =
            (edge ? 0.78 : 0.31) *
            (0.48 + rnd()) *
            (0.72 + 0.28 * Math.cos(t * 18 - f * 8));
          dot(
            side * (xx + (rnd() - 0.5) * loose),
            yy + (rnd() - 0.5) * loose,
            z,
            col.map((v) => v * b),
            edge ? 1.55 + rnd() : 1 + rnd() * 1.5,
          );
        }
      }
    }
    for (let i = 0; i < 2900; i++) {
      let t = rnd(),
        x = 15 + 295 * t,
        y = (rnd() - 0.46) * t * 422;
      dot(
        side * x,
        y,
        30 * rnd(),
        [0.48, 0.36, 0.84].map((v) => v * rnd()),
        rnd() ** 4 * 3 + 0.45,
      );
    }
    for (let i = 0; i < 160; i++) {
      const t = i / 160;
      dot(
        side * (t * 31 + t * t * 18),
        t * 101 - 10 * t * t,
        1,
        [0.52, 0.4, 0.7],
        1.35,
      );
    }
  }
  for (let j = 0; j < 480; j++) {
    const t = rnd(),
      y = 34 - 98 * t;
    const radius =
      (3 + 4 * Math.exp(-(((y - 9) / 16) ** 2))) *
      Math.sin(Math.PI * t) ** 0.45;
    const a = rnd() * Math.PI * 2;
    dot(
      radius * Math.cos(a),
      y,
      9 + radius * Math.sin(a),
      [0.55, 0.44, 0.86],
      1.35,
    );
  }
  return { coords, colors, sizes };
}
let cached: ReturnType<typeof createWingData> | undefined;
export function wingData() {
  return cached ??= createWingData();
}
export default function Wings() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [on, set] = useState(false),
    [live, ready] = useState(false),
    [visible, show] = useState(true),
    [fail, setFail] = useState(false);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!,
      { coords, colors, sizes } = wingData();
    ctx.globalCompositeOperation = "lighter";
    sizes.forEach((s, i) => {
      const k = i * 3;
      ctx.fillStyle =
        "rgba(" +
        colors
          .slice(k, k + 3)
          .map((x) => Math.round(x * 255))
          .join(",") +
        ",0.72)";
      ctx.fillRect(
        720 + coords[k] * 2,
        440 - coords[k + 1] * 2,
        s * 1.23,
        s * 1.23,
      );
    });
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => {
      ready(false);
      set(!mq.matches && innerWidth > 700);
    };
    reduce();
    mq.addEventListener("change", reduce);
    return () => mq.removeEventListener("change", reduce);
  }, []);
  useEffect(() => {
    const canvas = ref.current!;
    let intersects = true;
    const update = () => {
      const active = intersects && !document.hidden;
      show(active);
      if (!active) ready(false);
    };
    const observer = new IntersectionObserver(([entry]) => {
      intersects = entry.isIntersecting;
      update();
    });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", update);
    return () => {observer.disconnect(); document.removeEventListener("visibilitychange", update);};
  }, []);
  return (
    <div className="wings">
      <div className="halo" />
      <div className="orbit" />
      <div className="orbit alt" />
      <div className="figure">
        <canvas
          width="1440"
          height="880"
          ref={ref}
          style={{ opacity: live && !fail && on && visible ? 0 : 1 }}
        />
        {on && visible && !fail && <Flight ready={ready} fail={() => setFail(true)} />}
      </div>
      {!fail && (
        <button
          className="pause"
          aria-label={on ? "Pause butterfly" : "Animate butterfly"}
          onClick={() => {
            ready(false);
            set(!on);
          }}
        >
          {on ? <Pause size={13} /> : <Play size={13} />}
        </button>
      )}
    </div>
  );
}
