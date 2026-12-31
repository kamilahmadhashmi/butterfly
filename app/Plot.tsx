import { scaleLinear } from "d3-scale";
import { line, area } from "d3-shape";
import { money, Rows, trials } from "../lib/engine";
import { fiscalMonth } from "../lib/calendar";
import { useRef, useState, useEffect } from "react";
export function Plot({
  history,
  branch,
  index,
  onPick,
  lab,
  home = false,
  year = 2026,
  fiscalStart = 1,
}: {
  history: Rows;
  branch?: Rows;
  index: number;
  onPick: (n: number) => void;
  lab?: ReturnType<typeof trials>;
  home?: boolean;
  year?: number;
  fiscalStart?: number;
}) {
  const months = history.map(r => r.month);
  const ref = useRef<HTMLDivElement>(null);
  const [w, width] = useState(800);
  const [hover, point] = useState(-1);
  useEffect(() => {
    const o = new ResizeObserver(([r]) =>
      width(Math.max(250, Math.round(r.contentRect.width))),
    );
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  const h = home ? 178 : 310,
    small = w < 540,
    a = history.map((x) => x.cash),
    b = branch?.map((x) => x.cash);
  const x = scaleLinear()
    .domain([0, 11])
    .range([small ? 38 : 54, w - 23]);
  const all = [...a, ...(b ?? []), ...(lab?.bands.flat() ?? []), 0];
  const y = scaleLinear()
    .domain([Math.min(-4, ...all), Math.max(...all, 1) * 1.03])
    .range([h - 34, 17]);
  const path = line<number>()
    .x((v, i) => x(i))
    .y((v) => y(v));
  const fill = area<number>()
    .x((v, i) => x(i))
    .y0(y(0))
    .y1((v) => y(v));
  const k = hover >= 0 ? hover : index;
  const closest = (e: React.PointerEvent) =>
    Math.min(
      11,
      Math.max(
        0,
        Math.round(
          x.invert(e.clientX - e.currentTarget.getBoundingClientRect().left),
        ),
      ),
    );
  return (
    <div className="plot" ref={ref}>
      <svg
        width="100%"
        height={h}
        onPointerMove={(e) => point(closest(e))}
        onPointerLeave={() => point(-1)}
        onClick={(e) => onPick(closest(e as unknown as React.PointerEvent))}
        aria-label="Month-end cash in lakhs"
        role="img"
      >
        <defs>
          <linearGradient id="shade" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#aa8aff" stopOpacity=".25" />
            <stop offset="1" stopColor="#9573fc" stopOpacity=".01" />
          </linearGradient>
        </defs>
        {y.ticks(4).map((v) => (
          <g key={v}>
            <text x={x(0) - 10} textAnchor="end" y={y(v) + 4}>
              {v}L
            </text>
            <path
              d={"M" + x(0) + " " + y(v) + "H" + x(11)}
              stroke={v === 0 ? "#514c5c" : "#292733"}
              strokeDasharray={v === 0 ? "4 4" : undefined}
            />
          </g>
        ))}
        <path fill="url(#shade)" d={fill(a)!} />
        {lab && (
          <>
            <path
              d={area<number[]>()
                .x((v, i) => x(i))
                .y0((v) => y(v[0]))
                .y1((v) => y(v[2]))(lab.bands)!}
              fill="#ffb76e33"
            />
            {lab.traces.map((v, i) => (
              <path
                key={i}
                d={path(v)!}
                fill="none"
                stroke="#ffcf9140"
                strokeWidth=".45"
              />
            ))}
            <path
              strokeDasharray="4 5"
              stroke="#ffd195"
              d={path(lab.bands.map((v) => v[1]))!}
              fill="none"
            />
          </>
        )}
        <path
          className="trace"
          fill="none"
          stroke="#b29afa"
          strokeWidth="2.2"
          d={path(a)!}
        />
        {b && (
          <path
            key="branch"
            fill="none"
            stroke="#ffc68b"
            strokeWidth="2.4"
            d={path(b)!}
            pathLength={1}
            className="reveal"
          />
        )}
        {months.map((v, i) => (
          <g key={v}>
            {k === i && (
              <line
                x1={x(i)}
                x2={x(i)}
                y1={10}
                y2={h - 30}
                stroke="#bca4ff90"
                strokeDasharray="3 4"
              />
            )}
            <circle
              cx={x(i)}
              cy={y(a[i])}
              r={i === k || a[i] <= 0 ? 10 : 0}
              fill={a[i] <= 0 ? "#ff778633" : "#bdabff33"}
            />
            <circle
              cx={x(i)}
              cy={y(a[i])}
              r={i === k || a[i] <= 0 ? 4.7 : 3}
              fill={a[i] <= 0 ? "#ff8897" : "#c4afff"}
              stroke="#15121f"
            />
            {b && (
              <circle
                cx={x(i)}
                cy={y(b[i])}
                r={i === k ? 5 : 3.2}
                fill="#ffcb93"
              />
            )}
            <text
              textAnchor="middle"
              x={x(i)}
              y={h - 8}
              style={{ fill: k === i ? "white" : undefined }}
            >
              {small ? v[0] : v}
            </text>
          </g>
        ))}
      </svg>
      {months.map((v, i) => (
        <button
          key={v}
          aria-label={v + " cash " + money(a[i])}
          className="hit"
          style={{ left: x(i) }}
          onFocus={() => point(i)}
          onBlur={() => point(-1)}
          onClick={() => onPick(i)}
        />
      ))}
      {hover !== -1 && (
        <div
          className="tip"
          style={{ left: Math.max(0, Math.min(w - 158, x(k) - 75)) }}
        >
          {months[k]} {fiscalMonth(year, fiscalStart, k).year}
          <br />
          Actual {money(a[k])}
          {b && (
            <>
              <br />
              Branch {money(b[k])}
            </>
          )}
        </div>
      )}
    </div>
  );
}
