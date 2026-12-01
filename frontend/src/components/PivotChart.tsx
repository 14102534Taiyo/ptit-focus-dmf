"use client";

import React, { useState } from "react";
import { formatNumber } from "@/lib/utils";
import { useElementWidth } from "@/lib/use-element-width";

/** Validated categorical order (light / dark); a series keeps its slot while selected. */
export const MAX_SERIES = 5;

export interface ChartSeries {
  key: string;
  label: string;
  slot: number;
  values: number[];
}

interface PivotChartProps {
  title: string;
  unit: string;
  precision: number;
  labels: string[];
  series: ChartSeries[];
}

const HEIGHT = 300;
const LEFT = 76;
const RIGHT = 14;
const TOP = 28;
const BOTTOM = 30;

/** Rounds the axis top up to 1, 2, 2.5 or 5 × a power of ten. */
function niceMax(value: number) {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= value) || 10;
  return step * power;
}

export function PivotChart({ title, unit, precision, labels, series }: PivotChartProps) {
  const [type, setType] = useState<"line" | "bar">("line");
  const [active, setActive] = useState<number | null>(null);
  const [chartRef, WIDTH] = useElementWidth(900);
  const bars = type === "bar" || labels.length < 2;

  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const plotWidth = WIDTH - LEFT - RIGHT;
  const plotHeight = HEIGHT - TOP - BOTTOM;
  const band = plotWidth / Math.max(labels.length, 1);
  const x = (i: number) => LEFT + band * i + band / 2;
  const y = (v: number) => TOP + plotHeight - (v / max) * plotHeight;
  const barWidth = Math.min(24, (band * 0.8) / Math.max(series.length, 1) - 2);
  const tickDigits = max >= 100 ? 0 : max >= 1 ? 1 : 3;
  const color = (slot: number) => `var(--series-${slot + 1})`;

  return (
    <figure className="pivot-viz mt-4 rounded-xl border border-slate-200/70 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
      <style>{`.pivot-viz{--series-1:#257de0;--series-2:#f47230;--series-3:#00b894;--series-4:#f2a600;--series-5:#ee7fac}
.dark .pivot-viz{--series-1:#338ced;--series-2:#e76624;--series-3:#00a888;--series-4:#d28e05;--series-5:#e24d8b}`}</style>
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-extrabold text-slate-900 dark:text-white">
          {title} <span className="font-semibold text-slate-500 dark:text-slate-400">(หน่วย: {unit})</span>
        </span>
        {labels.length > 1 && (
          <span role="group" aria-label="ชนิดกราฟ" className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900">
            {([["line", "เส้น"], ["bar", "แท่ง"]] as const).map(([key, text]) => (
              <button
                key={key}
                type="button"
                aria-pressed={type === key}
                onClick={() => setType(key)}
                className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${type === key ? "bg-sky-700 text-white" : "text-slate-600 dark:text-slate-300"}`}
              >
                {text}
              </button>
            ))}
          </span>
        )}
      </figcaption>

      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ background: color(s.slot) }} />
            {s.label}
          </li>
        ))}
      </ul>

      <div ref={chartRef} className="relative mt-2" onMouseLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img" aria-label={`${title} หน่วย ${unit}`}>
          <text x={4} y={14} className="fill-slate-500 text-[11px] dark:fill-slate-400">{unit}</text>
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
            <g key={ratio}>
              <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(max * ratio)} y2={y(max * ratio)} className={ratio === 0 ? "stroke-slate-300 dark:stroke-slate-600" : "stroke-slate-200 dark:stroke-slate-800"} />
              <text x={LEFT - 8} y={y(max * ratio) + 4} textAnchor="end" className="fill-slate-500 font-mono text-[11px] dark:fill-slate-400">
                {ratio === 0 ? "0" : formatNumber(max * ratio, tickDigits)}
              </text>
            </g>
          ))}
          {labels.map((label, i) => (
            <text key={label} x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-slate-500 text-[11px] dark:fill-slate-400">{label}</text>
          ))}
          {!bars && active !== null && (
            <line x1={x(active)} x2={x(active)} y1={TOP} y2={TOP + plotHeight} className="stroke-slate-400" />
          )}
          {bars
            ? series.map((s, n) =>
                s.values.map((v, i) => {
                  const left = x(i) - ((barWidth + 2) * series.length) / 2 + n * (barWidth + 2);
                  const height = Math.max(0, TOP + plotHeight - y(v));
                  const r = Math.min(4, barWidth / 2, height);
                  const base = TOP + plotHeight;
                  return (
                    // Rounded data end, square at the baseline
                    <path key={`${s.key}-${i}`} fill={color(s.slot)} d={`M${left},${base}v${-(height - r)}q0,${-r} ${r},${-r}h${barWidth - 2 * r}q${r},0 ${r},${r}v${height - r}z`} />
                  );
                }),
              )
            : series.map((s) => (
                <g key={s.key}>
                  <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={color(s.slot)} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                  {s.values.map((v, i) => (
                    <circle key={i} cx={x(i)} cy={y(v)} r={active === i ? 5 : 4} fill={color(s.slot)} className="stroke-white stroke-2 dark:stroke-slate-950" />
                  ))}
                </g>
              ))}
          {labels.map((label, i) => (
            <rect
              key={label}
              x={LEFT + band * i}
              y={TOP}
              width={band}
              height={plotHeight}
              fill="transparent"
              tabIndex={0}
              aria-label={`${label}: ${series.map((s) => `${s.label} ${formatNumber(s.values[i], precision)} ${unit}`).join(", ")}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            />
          ))}
        </svg>
        {active !== null && (
          <div
            className="pointer-events-none absolute top-6 z-10 min-w-48 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900"
            style={active < labels.length / 2 ? { left: `${(x(active) / WIDTH) * 100 + 2}%` } : { right: `${100 - (x(active) / WIDTH) * 100 + 2}%` }}
          >
            <div className="font-bold text-slate-900 dark:text-white">{labels[active]} · {unit}</div>
            {series.map((s) => (
              <div key={s.key} className="mt-1 flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: color(s.slot) }} />
                <span className="mr-2">{s.label}</span>
                <span className="ml-auto font-mono font-semibold tabular-nums">{formatNumber(s.values[active], precision)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}
