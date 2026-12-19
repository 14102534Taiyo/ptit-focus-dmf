"use client";

import React, { useEffect, useState } from "react";
import { ProductionMasterData } from "@/types/hydrocarbon";
import { formatInteger } from "@/lib/utils";
import { ReportingPeriod, daysInMonth, productionSummary } from "@/lib/reporting";
import { useElementWidth } from "@/lib/use-element-width";

interface ProductionTrendChartsProps {
  data: ProductionMasterData;
  yearBE: number;
  selectedMonth: string;
  period: ReportingPeriod;
  /** Every year that can be plotted in the annual view */
  yearsBE: number[];
  ensureYears?: (years: number[]) => void;
  onYearSelect: (year: number) => void;
}

const THAI_MONTH_COLUMNS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน",
  "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม",
  "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

const THAI_SHORT_MONTHS: Record<string, string> = {
  มกราคม: "ม.ค.", กุมภาพันธ์: "ก.พ.", มีนาคม: "มี.ค.", เมษายน: "เม.ย.",
  พฤษภาคม: "พ.ค.", มิถุนายน: "มิ.ย.", กรกฎาคม: "ก.ค.", สิงหาคม: "ส.ค.",
  กันยายน: "ก.ย.", ตุลาคม: "ต.ค.", พฤศจิกายน: "พ.ย.", ธันวาคม: "ธ.ค.",
};

export function ProductionTrendCharts({
  data,
  yearBE,
  selectedMonth,
  period,
  yearsBE,
  ensureYears,
  onYearSelect,
}: ProductionTrendChartsProps) {
  const annual = period === "annual";
  const [chartRef, chartWidth] = useElementWidth(600);
  const [range, setRange] = useState<10 | 0>(10); // 0 = every year
  const [selectedChartMetric, setSelectedChartMetric] = useState<"gas" | "cond" | "crude" | "boed">("boed");

  const yearRecords = data.flat_records.filter((record) => Number(record.ปี) === yearBE);
  const availableMonths = THAI_MONTH_COLUMNS.filter((month) =>
    yearRecords.some((record) => record.เดือน === month),
  );

  const monthlyData = availableMonths.map((month) => {
    let gas = 0;
    let cond = 0;
    let crude = 0;
    let boed = 0;

    yearRecords.filter((record) => record.เดือน === month).forEach((r) => {
      gas += Number(r["ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)"]) || 0;
      cond += Number(r["ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)"]) || 0;
      crude += Number(r["น้ำมันดิบ (บาร์เรล/วัน)"]) || 0;
      boed += Number(r["รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)"]) || 0;
    });

    return {
      month,
      shortMonth: THAI_SHORT_MONTHS[month] || month,
      gas,
      cond,
      crude,
      boed,
    };
  });

  // Annual view: one point per year (average daily rate), ending at the latest year
  const ascending = yearsBE.toSorted((a, b) => a - b);
  const rangeYears = range ? ascending.slice(-range) : ascending;
  const rangeKey = rangeYears.join(",");
  useEffect(() => {
    if (annual && rangeKey) ensureYears?.(rangeKey.split(",").map(Number));
  }, [annual, rangeKey, ensureYears]);

  const annualData = annual
    ? rangeYears
        .map((year) => ({ year, summary: productionSummary(data.flat_records, year, "annual", "") }))
        .filter(({ summary }) => summary.records.length > 0)
        .map(({ year, summary }) => ({
          year,
          label: String(year),
          partial: summary.monthCount < 12,
          monthCount: summary.monthCount,
          gas: summary.gasRate,
          cond: summary.condensateRate,
          crude: summary.crudeRate,
          boed: summary.boedRate,
        }))
    : [];
  const loadingYears = annual ? rangeYears.length - annualData.length : 0;
  const series = annual
    ? annualData
    : monthlyData.map((d) => ({ ...d, year: yearBE, label: d.shortMonth, partial: false, monthCount: 1 }));

  // Calculate field shares for the selected month, or the whole year in the annual view
  const latestMonth = selectedMonth || availableMonths[availableMonths.length - 1] || "";
  const fieldMap: Record<string, number> = {};
  let totalFieldBoed = 0;

  const yearDays = availableMonths.reduce(
    (sum, month) => sum + daysInMonth(THAI_MONTH_COLUMNS.indexOf(month) + 1, yearBE),
    0,
  );
  yearRecords
    .filter((r) => annual || r.เดือน === latestMonth)
    .forEach((r) => {
      const field = r.แหล่ง_ไฟล์ดิบ || r.PTIT_Operator_Field || "ไม่ระบุแหล่ง";
      const rate = Number(r["รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)"]) || 0;
      const val = annual ? (rate * daysInMonth(Number(r.ลำดับเดือน), yearBE)) / (yearDays || 1) : rate;
      fieldMap[field] = (fieldMap[field] || 0) + val;
      totalFieldBoed += val;
    });

  const sortedFields = Object.entries(fieldMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, val]) => ({
      name,
      val,
      pct: totalFieldBoed > 0 ? (val / totalFieldBoed) * 100 : 0,
    }));

  // Selected series for chart
  const seriesValues = series.map((d) => d[selectedChartMetric]);
  const maxVal = seriesValues.length ? Math.max(...seriesValues) * 1.15 || 100 : 100;
  const minVal = seriesValues.length ? Math.min(...seriesValues) * 0.85 || 0 : 0;
  const valRange = maxVal - minVal || 1;

  // Chart configuration
  const metricConfigs = {
    gas: { title: "ก๊าซธรรมชาติ (Natural Gas)", unit: "MMSCFD", color: "#06B6D4", bgGradient: "rgba(6, 182, 212, 0.2)" },
    cond: { title: "คอนเดนเสท (Condensate)", unit: "BPD", color: "#8B5CF6", bgGradient: "rgba(139, 92, 246, 0.2)" },
    crude: { title: "น้ำมันดิบ (Crude Oil)", unit: "BPD", color: "#F59E0B", bgGradient: "rgba(245, 158, 11, 0.2)" },
    boed: { title: "รวมเทียบเท่าน้ำมันดิบ (Total BOED)", unit: "BOED", color: "#10B981", bgGradient: "rgba(16, 185, 129, 0.2)" },
  };

  const activeCfg = metricConfigs[selectedChartMetric];

  // SVG dimensions
  const svgWidth = chartWidth;
  const svgHeight = 220;
  const paddingX = 64; // room for six-digit axis labels
  const paddingY = 25;
  const plotWidth = svgWidth - paddingX * 2;
  const plotHeight = svgHeight - paddingY * 2;

  // Compute SVG Points
  const points = series.map((d, idx) => {
    const x = series.length > 1
      ? paddingX + (idx / (series.length - 1)) * plotWidth
      : paddingX + plotWidth / 2;
    const y = svgHeight - paddingY - ((d[selectedChartMetric] - minVal) / valRange) * plotHeight;
    return { x, y, val: d[selectedChartMetric], label: d.label, year: d.year, partial: d.partial, monthCount: d.monthCount };
  });
  // Long series label only the ends, the peak and the selected year so numbers never overlap
  const crowded = points.length > 12;
  const peak = seriesValues.length ? Math.max(...seriesValues) : 0;
  const showValue = (i: number) =>
    !crowded || i === 0 || i === points.length - 1 || points[i].val === peak || points[i].year === yearBE;
  const showLabel = (i: number) => !crowded || (points.length - 1 - i) % 2 === 0;
  // The incomplete latest year is joined with a dashed line
  const dashedTail = points.length > 1 && points[points.length - 1].partial;
  const solidPoints = dashedTail ? points.slice(0, -1) : points;
  const partialPoint = points.find((p) => p.partial);

  const toPath = (list: typeof points) => list.map((p) => `${p.x},${p.y}`).join(" ");
  const polygonStr = points.length
    ? `${points[0].x},${svgHeight - paddingY} ${toPath(points)} ${points[points.length - 1].x},${svgHeight - paddingY}`
    : "";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
      {/* 1. Time-Series Area Chart (2 Cols) */}
      <div className="lg:col-span-2 glass-panel p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800 gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {annual
                ? `แนวโน้มการผลิตรายปี${annualData.length ? ` ${annualData[0].year}–${annualData[annualData.length - 1].year}` : ""}`
                : `แนวโน้มการผลิตรายเดือน ปี ${yearBE} (${yearBE - 543})`}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeCfg.title} • หน่วย {activeCfg.unit}
              {annual && " (เฉลี่ยต่อวัน)"}
            </p>
          </div>

          {annual && (
            <div role="group" aria-label="ช่วงปีที่แสดง" className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs self-start sm:self-auto">
              {([[10, "10 ปี"], [0, "ทุกปี"]] as const).map(([value, text]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={range === value}
                  onClick={() => setRange(value)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                    range === value
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-semibold"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
          )}

          {/* Metric Selector Pills */}
          <div role="group" aria-label="ผลิตภัณฑ์ในกราฟ" className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs self-start sm:self-auto">
            {(["boed", "gas", "cond", "crude"] as const).map((mKey) => (
              <button
                key={mKey}
                type="button"
                aria-pressed={selectedChartMetric === mKey}
                onClick={() => setSelectedChartMetric(mKey)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                  selectedChartMetric === mKey
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-semibold"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                {mKey.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* SVG Area Chart */}
        <div ref={chartRef} className="mt-4 relative overflow-hidden">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-56 select-none"
            preserveAspectRatio="none"
            role="img"
            aria-label={`กราฟ${annual ? "รายปี" : `รายเดือน ปี ${yearBE}`} ${activeCfg.title} หน่วย ${activeCfg.unit}`}
          >
            <defs>
              <linearGradient id={`grad-${selectedChartMetric}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={activeCfg.color} stopOpacity="0.45" />
                <stop offset="100%" stopColor={activeCfg.color} stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = svgHeight - paddingY - ratio * plotHeight;
              const v = minVal + ratio * valRange;
              return (
                <g key={ratio}>
                  <line
                    x1={paddingX}
                    y1={y}
                    x2={svgWidth - paddingX}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800 stroke-[1]"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={paddingX - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="text-[10px] fill-slate-400 font-mono"
                  >
                    {formatInteger(v)}
                  </text>
                </g>
              );
            })}

            {/* Area Fill */}
            <polygon points={polygonStr} fill={`url(#grad-${selectedChartMetric})`} />

            {/* Trend Line */}
            <polyline
              points={toPath(solidPoints)}
              fill="none"
              stroke={activeCfg.color}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {dashedTail && (
              <polyline
                points={toPath(points.slice(-2))}
                fill="none"
                stroke={activeCfg.color}
                strokeWidth="2.5"
                strokeDasharray="6 5"
              />
            )}

            {/* Data Points */}
            {points.map((p, i) => (
              <g
                key={p.year + p.label}
                onClick={annual ? () => onYearSelect(p.year) : undefined}
                className={annual ? "cursor-pointer" : undefined}
              >
                <title>{`${annual ? "ปี " : ""}${p.label}: ${formatInteger(p.val)} ${activeCfg.unit}${p.partial ? ` (${p.monthCount} เดือน)` : ""}`}</title>
                {/* Wider invisible target than the visible dot */}
                {annual && <circle cx={p.x} cy={p.y} r="10" fill="transparent" />}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={annual && p.year === yearBE ? 6 : 4}
                  fill={annual && p.year === yearBE ? activeCfg.color : "#FFFFFF"}
                  stroke={activeCfg.color}
                  strokeWidth="2.5"
                  className="transition-transform hover:scale-150"
                />
                <text
                  x={p.x}
                  y={i === 0 && crowded ? p.y + 18 : p.y - 10}
                  // The first value starts at its point so it does not run into the axis labels
                  textAnchor={i === 0 && crowded ? "start" : "middle"}
                  className="text-[10px] font-bold fill-slate-700 dark:fill-slate-200 font-mono"
                >
                  {showValue(i) ? formatInteger(p.val) : ""}
                </text>
                {/* Month label on X-axis */}
                <text
                  x={p.x}
                  y={svgHeight - 6}
                  textAnchor="middle"
                  className="text-[10px] font-medium fill-slate-500 dark:fill-slate-400"
                >
                  {showLabel(i) ? `${p.label}${p.partial ? "*" : ""}` : ""}
                </text>
              </g>
            ))}
          </svg>
        </div>
        {annual && (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400" role="status">
            {loadingYears > 0 && `ยังโหลดข้อมูลไม่ครบ ${loadingYears} ปี · `}
            {partialPoint && `* ปี ${partialPoint.year} มีข้อมูล ${partialPoint.monthCount} เดือน · `}
            กดที่จุดเพื่อเลือกปี
          </p>
        )}
      </div>

      {/* 2. Field Share Ranking (1 Col) */}
      <div className="glass-panel p-5">
        <div className="pb-3 border-b border-slate-200/80 dark:border-slate-800">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            สัดส่วนแหล่งผลิตรายใหญ่ (Top Fields)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {annual ? `เฉลี่ยทั้งปี ${yearBE}` : `เดือน ${latestMonth} · ปี ${yearBE}`} · วัดจากปริมาณเทียบเท่าน้ำมันรวม (BOED)
          </p>
        </div>

        <div className="mt-4 space-y-3.5">
          {sortedFields.map((field, idx) => (
            <div key={field.name} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[170px]">
                  {idx + 1}. {field.name}
                </span>
                <span className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                  {formatInteger(field.val)} BOED ({field.pct.toFixed(1)}%)
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-sky-500 to-indigo-600"
                  style={{ width: `${Math.min(field.pct, 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
