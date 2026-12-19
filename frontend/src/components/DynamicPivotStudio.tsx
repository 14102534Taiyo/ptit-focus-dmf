"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Download, Minus, Plus, Search, Sliders } from "lucide-react";
import { ProductionRecord } from "@/types/hydrocarbon";
import { formatNumber } from "@/lib/utils";
import { monthLabel } from "@/lib/operator-history";
import { ReportingPeriod, THAI_MONTHS, daysInMonth } from "@/lib/reporting";
import {
  PivotDimension,
  PivotRow,
  PivotValueMode,
  alignPtitGroups,
  buildPivot,
  combineRows,
  filterPivot,
  indexPivot,
  matchRates,
  pivotMath,
  subtractRateSets,
  sumPivotRows,
  type RateSet,
} from "@/lib/pivot";
import { ChartSeries, MAX_SERIES, PivotChart } from "@/components/PivotChart";
import * as XLSX from "xlsx";

const collator = new Intl.Collator("th", { numeric: true, sensitivity: "base" });

interface DynamicPivotStudioProps {
  /** "monthly": January to the selected month. "annual": one column per year */
  period: ReportingPeriod;
  yearBE: number;
  selectedMonth: string;
  /** Every loaded record */
  allRecords: ProductionRecord[];
  availableYears: number[];
  ensureYears?: (years: number[]) => void;
}

const METRIC_OPTIONS = [
  { key: "รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)", label: "รวมเทียบเท่าน้ำมันดิบ", rate: "BOED", volume: "MMBOE" },
  { key: "ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)", label: "ก๊าซธรรมชาติ", rate: "MMSCFD", volume: "BCF" },
  { key: "ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)", label: "คอนเดนเสท", rate: "BPD", volume: "MMbbl" },
  { key: "น้ำมันดิบ (บาร์เรล/วัน)", label: "น้ำมันดิบ", rate: "BPD", volume: "MMbbl" },
];

const DIMENSION_OPTIONS: { key: PivotDimension; label: string }[] = [
  { key: "ptit", label: "กลุ่ม PTIT" },
  { key: "แหล่ง_ไฟล์ดิบ", label: "ชื่อแหล่งผลิต (Field)" },
  // "ผู้ดำเนินการ" (operator) is left out until each field's operator is mapped for every year
  { key: "แอ่งปิโตรเลียม", label: "แอ่งปิโตรเลียม (Basin)" },
  { key: "ประเภทสัญญา", label: "ประเภทสัญญา (Contract Type)" },
  { key: "พื้นที่", label: "พื้นที่ (บนบก / ในทะเล)" },
  { key: "แปลง_ไฟล์ดิบ", label: "แปลงสัมปทาน (Block)" },
];

const MODE_OPTIONS: { key: PivotValueMode; label: string }[] = [
  { key: "rate", label: "อัตรา/วัน" },
  { key: "volume", label: "ปริมาณรายเดือน" },
];

interface PivotColumn {
  id: string;
  label: string;
  value: (row: PivotRow) => number;
  precision: number;
  tone?: "avg" | "cum";
  unit: string;
  /** Set on period columns (a month or a year) */
  period?: number;
  /** A signed percentage change */
  change?: boolean;
}

type Sort = { id: string; descending: boolean };

const selectClass =
  "min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200";

export function DynamicPivotStudio({
  period,
  yearBE,
  selectedMonth,
  allRecords,
  availableYears,
  ensureYears,
}: DynamicPivotStudioProps) {
  const annual = period === "annual";
  const [range, setRange] = useState<10 | 0>(10); // years shown in the annual view; 0 = every year
  const [dimension, setDimension] = useState<PivotDimension>("ptit");
  const [metricKey, setMetricKey] = useState(METRIC_OPTIONS[0].key);
  const [mode, setMode] = useState<PivotValueMode>("rate");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>({ id: "auto", descending: true });
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [topN, setTopN] = useState(0); // 0 = every row
  const [showMoM, setShowMoM] = useState(false);
  const [heatmap, setHeatmap] = useState(false);
  const [compareYear, setCompareYear] = useState(false);
  const [showChart, setShowChart] = useState(false);
  // Chosen chart rows by colour slot, so a row keeps its colour while others change
  const [picked, setPicked] = useState<(string | null)[] | null>(null);

  const metric = METRIC_OPTIONS.find((m) => m.key === metricKey) || METRIC_OPTIONS[0];
  const dimensionLabel = DIMENSION_OPTIONS.find((d) => d.key === dimension)?.label || "";
  const modeText = (key: PivotValueMode) =>
    key === "volume" && annual ? "ปริมาณรายปี" : MODE_OPTIONS.find((m) => m.key === key)?.label || "";
  const modeLabel = modeText(mode);
  const step = annual ? "ปี" : "เดือน";
  const unit = mode === "rate" ? metric.rate : metric.volume;

  const previousYear = yearBE - 1;
  const hasPreviousYear = availableYears.includes(previousYear);
  // Annual columns end at the selected year
  const upToSelected = availableYears.filter((y) => y <= yearBE).sort((a, b) => a - b);
  const rangeYears = range ? upToSelected.slice(-range) : upToSelected;
  const compareActive = compareYear && !annual;
  const needsHistory = showMoM || compareActive;
  const wanted = annual
    ? [...(showMoM && rangeYears.length && availableYears.includes(rangeYears[0] - 1) ? [rangeYears[0] - 1] : []), ...rangeYears]
    : needsHistory && hasPreviousYear
      ? [previousYear]
      : [];
  const wantedKey = wanted.join(",");
  useEffect(() => {
    if (wantedKey) ensureYears?.(wantedKey.split(",").map(Number));
  }, [wantedKey, ensureYears]);

  const selectedYearRecords = useMemo(
    () => allRecords.filter((r) => Number(r.ปี) === yearBE),
    [allRecords, yearBE],
  );
  const monthNumber = THAI_MONTHS.indexOf(selectedMonth) + 1;
  const rangeKey = rangeYears.join(",");
  const shownRecords = useMemo(() => {
    if (!annual) return selectedYearRecords.filter((r) => Number(r.ลำดับเดือน) <= monthNumber);
    const years = new Set(rangeKey.split(",").map(Number));
    const inRange = allRecords.filter((r) => years.has(Number(r.ปี)));
    // Older years follow the selected year's PTIT groups so one field stays on one row
    return dimension === "ptit" ? alignPtitGroups(inRange, selectedYearRecords) : inRange;
  }, [annual, allRecords, selectedYearRecords, monthNumber, rangeKey, dimension]);

  const pivot = useMemo(
    () => buildPivot(shownRecords, dimension, metricKey, annual ? "year" : "month"),
    [shownRecords, dimension, metricKey, annual],
  );
  const { periods } = pivot;
  const math = pivotMath(periods, metricKey);
  const country = sumPivotRows(pivot.rows);
  const loadingYears = annual ? rangeYears.length - periods.length : 0;
  const partial = annual ? periods.filter((p) => p.monthCount < 12) : [];

  const ratePrecision = metric.rate === "MMSCFD" ? 2 : 0;
  const percent = (part: number, whole: number) => (whole ? (part / whole) * 100 : 0);

  // The same grouping over whole years, for comparisons
  const history = useMemo(() => {
    const of = (list: ProductionRecord[], by: "month" | "year" = "month") => {
      const rows = buildPivot(list, dimension, metricKey, by).rows;
      return { index: indexPivot(rows), all: sumPivotRows(rows) as RateSet };
    };
    const align = (list: ProductionRecord[]) =>
      dimension === "ptit" ? alignPtitGroups(list, selectedYearRecords) : list;
    return {
      current: of(selectedYearRecords),
      previous: of(align(allRecords.filter((r) => Number(r.ปี) === yearBE - 1))),
      annual: of(annual ? align(allRecords) : [], "year"),
    };
  }, [allRecords, selectedYearRecords, dimension, metricKey, yearBE, annual]);
  const previousLoaded = history.previous.index.size > 0;
  // The same months of the previous year
  const previousMath = pivotMath(
    annual ? [] : periods.map((p) => ({ ...p, days: daysInMonth(p.key, previousYear) })),
    metricKey,
  );

  /** A row's rates in the full data of the selected year, the year before, or every year. */
  const ratesIn = (row: PivotRow, side: "current" | "previous" | "annual"): RateSet | undefined => {
    const { index, all } = history[side];
    if (!index.size) return undefined;
    // Unfiltered totals cover the whole country, including groups that no longer produce
    if (!query.trim()) {
      if (row.key === "__total") return all;
      if (row.key === "__others") {
        const shown = rows.filter((r) => r.key !== "__others").map((r) => matchRates(r, index) || { rates: {} });
        return subtractRateSets(all, shown);
      }
    }
    return matchRates(row, index);
  };
  const previousAverage = (row: PivotRow) => {
    const set = ratesIn(row, "previous");
    return set ? previousMath.average({ ...row, ...set }) : NaN;
  };
  const yearChange = (row: PivotRow) => {
    const before = previousAverage(row);
    return before > 0 ? ((math.average(row) - before) / before) * 100 : NaN;
  };
  /** Change of the daily rate against the year before, or the month before (December for January). */
  const periodChange = (row: PivotRow, key: number) => {
    const set = ratesIn(row, annual ? "annual" : key > 1 ? "current" : "previous");
    const before = set?.rates[annual || key > 1 ? key - 1 : 12] || 0;
    return before > 0 ? (((row.rates[key] || 0) - before) / before) * 100 : NaN;
  };

  const columns: PivotColumn[] = [
    ...periods.map((p) => ({
      id: `p${p.key}`,
      label: p.label,
      unit,
      period: p.key,
      precision: mode === "rate" ? ratePrecision : annual ? 2 : 3,
      value: (row: PivotRow) => (mode === "rate" ? row.rates[p.key] || 0 : math.periodVolume(row, p)),
    })),
    { id: mode === "rate" ? "main" : "avg", label: "เฉลี่ย/วัน", unit: metric.rate, precision: ratePrecision, tone: "avg" as const, value: math.average },
    { id: mode === "volume" ? "main" : "cum", label: "สะสม", unit: metric.volume, precision: 2, tone: "cum" as const, value: math.cumulative },
    ...(compareActive
      ? [
          { id: "prev", label: `เฉลี่ย/วัน ปี ${previousYear}`, unit: metric.rate, precision: ratePrecision, value: previousAverage },
          { id: "yoy", label: "เปลี่ยนจากปีก่อน", unit: "%", precision: 1, change: true, value: yearChange },
        ]
      : []),
    // Share of the whole country over the shown periods, even when rows are filtered
    { id: "share", label: "สัดส่วน", unit: "%", precision: 1, value: (row: PivotRow) => percent(math.volume(row), math.volume(country)) },
  ];

  // Until a header is clicked: the latest year in the annual view, the average in the monthly view
  const preferred = sort.id === "auto" ? (annual ? `p${yearBE}` : "main") : sort.id;
  const sortId = preferred === "name" || columns.some((c) => c.id === preferred) ? preferred : "main";
  const sortRows = (rows: PivotRow[]) => {
    const column = columns.find((c) => c.id === sortId) || columns.find((c) => c.id === "main")!;
    return rows.toSorted((a, b) => {
      // Rows without a comparison value sort below every number
      const rank = (row: PivotRow) => {
        const value = column.value(row);
        return Number.isFinite(value) ? value : -Number.MAX_VALUE;
      };
      const order = sortId === "name" ? collator.compare(a.label, b.label) : rank(a) - rank(b);
      return sort.descending ? -order : order;
    });
  };
  const matched = filterPivot(pivot.rows, query);
  // Top N by volume over the shown periods; everything else folds into one row
  const byVolume = matched.toSorted((a, b) => math.volume(b) - math.volume(a));
  const folded = topN > 0 && byVolume.length > topN ? byVolume.slice(topN) : [];
  const rows = [
    ...sortRows(folded.length ? byVolume.slice(0, topN) : matched),
    ...(folded.length ? [combineRows("__others", `อื่น ๆ (${folded.length} รายการ)`, folded)] : []),
  ];
  // Totals always match the rows on screen
  const total = combineRows("__total", "ยอดรวม", matched);

  const searching = query.trim() !== "";
  const isOpen = (row: PivotRow) => row.children.length > 0 && (searching || expanded.has(row.key));
  const expandableKeys = rows.filter((row) => row.children.length > 0).map((row) => row.key);
  const toggle = (key: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const sortBy = (id: string) =>
    setSort((current) => ({ id, descending: sortId === id ? !current.descending : id !== "name" }));

  // Rounded to 6 places so binary float drift does not change the displayed digit
  const clean = (value: number) => Math.round(value * 1e6) / 1e6;
  const show = (value: number, precision: number) =>
    value && Number.isFinite(value) ? formatNumber(clean(value), precision) : "-";
  const showChange = (value: number) => {
    if (!Number.isFinite(value)) return <span className="text-slate-400">-</span>;
    const rounded = Math.round(value * 10) / 10;
    const tone = rounded > 0 ? "text-green-700 dark:text-green-400" : rounded < 0 ? "text-red-700 dark:text-red-400" : "text-slate-500";
    return (
      <span className={`whitespace-nowrap font-semibold ${tone}`}>
        {rounded > 0 ? "▲ +" : rounded < 0 ? "▼ " : ""}
        {formatNumber(rounded, 1)}%
      </span>
    );
  };
  /** Blue wash relative to the row's own lowest and highest period. */
  const heat = (row: PivotRow, column: PivotColumn): React.CSSProperties | undefined => {
    if (!heatmap || !column.period || periods.length < 2) return undefined;
    const values = columns.filter((c) => c.period).map((c) => c.value(row));
    const low = Math.min(...values);
    const high = Math.max(...values);
    if (high <= 0) return undefined;
    const level = high > low ? (column.value(row) - low) / (high - low) : 0.5;
    return { backgroundColor: `rgba(37, 125, 224, ${(0.05 + level * 0.4).toFixed(3)})` };
  };
  const first = periods[0];
  const last = periods[periods.length - 1];
  const span = !first ? "" : first.key === last.key ? first.label : `${first.label}–${last.label}`;
  const spanText = annual ? `ปี ${span}` : `${span} ${yearBE}`;

  const handleExport = () => {
    // The workbook carries every column, plus month-on-month change columns when shown
    const line = (label: string, row: PivotRow) => [
      label,
      ...columns.flatMap((c) => {
        const value = Number.isFinite(c.value(row)) ? clean(c.value(row)) : "-";
        if (!showMoM || !c.period) return [value];
        const change = periodChange(row, c.period);
        return [value, Number.isFinite(change) ? Math.round(change * 10) / 10 : "-"];
      }),
    ];
    const sheet: (string | number)[][] = [
      [`PTIT PIVOT · ${metric.label} · ${modeLabel} (${unit})`],
      [`จัดกลุ่มตาม ${dimensionLabel} · ${spanText}`],
      [],
      [
        dimensionLabel,
        ...columns.flatMap((c) => {
          const header = `${c.label} (${c.unit})`;
          return showMoM && c.period ? [header, `${c.label} เปลี่ยนจาก${step}ก่อน (%)`] : [header];
        }),
      ],
    ];
    rows.forEach((row) => {
      sheet.push(line(row.label, row));
      if (isOpen(row)) sortRows(row.children).forEach((child) => sheet.push(line(`    ${child.label}`, child)));
    });
    sheet.push(line("ยอดรวม", total));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(sheet), "Pivot_Summary");
    XLSX.writeFile(workbook, `PTIT_Pivot_${dimension}_${mode}_${annual ? "annual" : "monthly"}_${yearBE}.xlsx`);
  };

  const toneClass = (column: PivotColumn) =>
    column.tone === "avg"
      ? "bg-sky-50/50 font-bold dark:bg-sky-950/20"
      : column.tone === "cum"
        ? "bg-amber-50/50 font-bold dark:bg-amber-950/20"
        : "";

  // Chart rows: the user's picks, or the five largest rows until they choose
  const chartable = matched.toSorted((a, b) => math.volume(b) - math.volume(a));
  const defaultPicks = chartable.slice(0, MAX_SERIES).map((row) => row.key);
  const slots: (string | null)[] = picked ?? Array.from({ length: MAX_SERIES }, (_, i) => defaultPicks[i] ?? null);
  const candidates = pivot.rows.flatMap((row) => [row, ...row.children]);
  const series: ChartSeries[] = slots.flatMap((key, slot) => {
    const row = key ? candidates.find((c) => c.key === key) : undefined;
    if (!row) return [];
    return [{ key: row.key, label: row.label, slot, values: columns.filter((c) => c.period).map((c) => c.value(row)) }];
  });
  const togglePick = (key: string) => {
    const next = [...slots];
    const at = next.indexOf(key);
    if (at >= 0) next[at] = null;
    else {
      const free = next.findIndex((slot) => slot === null || !candidates.some((c) => c.key === slot));
      if (free < 0) return;
      next[free] = key;
    }
    setPicked(next);
  };
  const pickBox = (row: PivotRow) => {
    if (!showChart || row.members) return null;
    const checked = series.some((s) => s.key === row.key);
    return (
      <input
        type="checkbox"
        aria-label={`แสดง ${row.label} ในกราฟ`}
        checked={checked}
        disabled={!checked && series.length >= MAX_SERIES}
        onClick={(event) => event.stopPropagation()}
        onChange={() => togglePick(row.key)}
        className="mr-2 h-4 w-4 shrink-0 accent-sky-700"
      />
    );
  };

  const sortHeader = (id: string, label: React.ReactNode, className: string, align: "left" | "right") => {
    const active = sortId === id;
    const Arrow = sort.descending ? ArrowDown : ArrowUp;
    return (
      <th key={id} scope="col" aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined} className={className}>
        <button
          type="button"
          onClick={() => sortBy(id)}
          aria-description="เรียงลำดับได้"
          className={`flex min-h-11 w-full items-center gap-1 px-2.5 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${align === "right" ? "justify-end text-right" : "text-left"}`}
        >
          {label}
          {active && <Arrow aria-hidden="true" className="h-3 w-3 shrink-0" />}
        </button>
      </th>
    );
  };

  const valueCells = (row: PivotRow) =>
    columns.map((column) => (
      <td
        key={column.id}
        style={row.members?.length && row.key === "__total" ? undefined : heat(row, column)}
        className={`px-2.5 py-2.5 text-right tabular-nums ${toneClass(column)}`}
      >
        {column.change ? showChange(column.value(row)) : show(column.value(row), column.precision)}
        {showMoM && column.period && <span className="mt-0.5 block text-[10px]">{showChange(periodChange(row, column.period))}</span>}
      </td>
    ));

  return (
    <div className="glass-panel mb-8 p-5">
      <div className="border-b border-slate-200/80 pb-4 dark:border-slate-800">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
          <Sliders aria-hidden="true" className="h-4 w-4 text-sky-600" />
          Dynamic Pivot Studio (วิเคราะห์และจัดกลุ่มข้อมูลตามมิติ)
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {metric.label} · {modeLabel} ({unit}) · {spanText}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            จัดกลุ่มตาม
            <select
              value={dimension}
              onChange={(e) => {
                setDimension(e.target.value as PivotDimension);
                setExpanded(new Set());
                setPicked(null);
              }}
              className={selectClass}
            >
              {DIMENSION_OPTIONS.map((d) => (
                <option key={d.key} value={d.key}>{d.label}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            ตัวชี้วัด
            <select value={metricKey} onChange={(e) => setMetricKey(e.target.value)} className={selectClass}>
              {METRIC_OPTIONS.map((m) => (
                <option key={m.key} value={m.key}>{m.label}</option>
              ))}
            </select>
          </label>
          <div role="group" aria-label="รูปแบบค่า" className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900">
            {MODE_OPTIONS.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={mode === option.key}
                onClick={() => setMode(option.key)}
                className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${
                  mode === option.key ? "bg-sky-700 text-white shadow-sm" : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                }`}
              >
                {modeText(option.key)}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
              aria-label="กรองรายการ"
              placeholder="กรองรายการ..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-h-11 w-44 rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          {pivot.rows.some((row) => row.children.length > 0) && (
            <>
              <button type="button" disabled={searching} onClick={() => setExpanded(new Set(expandableKeys))} className={`${selectClass} disabled:opacity-50`}>
                ขยายทั้งหมด
              </button>
              <button type="button" disabled={searching} onClick={() => setExpanded(new Set())} className={`${selectClass} disabled:opacity-50`}>
                ยุบทั้งหมด
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            ส่งออก Pivot
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
          แสดง
          <select value={topN} onChange={(e) => setTopN(Number(e.target.value))} className={selectClass}>
            <option value={0}>ทุกรายการ</option>
            <option value={5}>Top 5 + อื่น ๆ</option>
            <option value={10}>Top 10 + อื่น ๆ</option>
          </select>
        </label>
        {annual && (
          <div role="group" aria-label="ช่วงปีใน Pivot" className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900">
            {([[10, "10 ปี"], [0, "ทุกปี"]] as const).map(([value, text]) => (
              <button
                key={value}
                type="button"
                aria-pressed={range === value}
                onClick={() => setRange(value)}
                className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${range === value ? "bg-sky-700 text-white shadow-sm" : "text-slate-600 dark:text-slate-300"}`}
              >
                {text}
              </button>
            ))}
          </div>
        )}
        {[
          { label: `เปลี่ยนจาก${step}ก่อน`, checked: showMoM, set: setShowMoM, disabled: false },
          { label: "ระบายสีตามค่า", checked: heatmap, set: setHeatmap, disabled: periods.length < 2 },
          // The annual columns already compare years
          ...(annual ? [] : [{ label: "เทียบปีก่อน", checked: compareYear, set: setCompareYear, disabled: !hasPreviousYear }]),
          { label: "แสดงกราฟ", checked: showChart, set: setShowChart, disabled: false },
        ].map((option) => (
          <label key={option.label} className={`flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200 ${option.disabled ? "opacity-50" : ""}`}>
            <input type="checkbox" checked={option.checked && !option.disabled} disabled={option.disabled} onChange={(e) => option.set(e.target.checked)} className="h-4 w-4 accent-sky-700" />
            {option.label}
          </label>
        ))}
      </div>

      {showChart && series.length > 0 && (
        <PivotChart
          title={`${metric.label} · ${modeLabel} · ${spanText}`}
          unit={unit}
          precision={mode === "rate" ? ratePrecision : annual ? 2 : 3}
          labels={periods.map((p) => p.label)}
          series={series}
        />
      )}
      {showChart && series.length === 0 && (
        <p className="mt-4 text-sm text-slate-500">ยังไม่ได้เลือกแถวสำหรับกราฟ</p>
      )}

      {/* One announcement per sort change; the table itself is not a live region */}
      <p role="status" className="sr-only">
        {sort.id !== "auto" &&
          `เรียงตาม${sortId === "name" ? dimensionLabel : columns.find((c) => c.id === sortId)?.label ?? ""} ${sort.descending ? "จากมากไปน้อย" : "จากน้อยไปมาก"}`}
      </p>
      <div className="mt-4 rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-300">
        <strong>หน่วย:</strong> คอลัมน์{step} = {unit}
        {mode === "volume" && ` (ปริมาณของ${step}นั้น)`} · เฉลี่ย/วัน = {metric.rate} Σ(อัตรา × วันผลิต) ÷ Σ วันผลิตจริงตาม DMF (เดือนที่ไม่ผลิตไม่นับวัน) · สะสม = {metric.volume}
        {annual ? " (รวมทุกปีที่แสดง)" : ""} · สัดส่วน = % ของทั้งประเทศ
        {partial.map((p) => ` · * ปี ${p.key} มีข้อมูล ${p.monthCount} เดือน`)}
        {showMoM && ` · ▲▼ = % เปลี่ยนจาก${step}ก่อน คิดจากอัตราต่อวัน`}
        {heatmap && periods.length > 1 && ` · สีเข้ม = ${step}ที่ค่าสูงในแถวเดียวกัน`}
        {compareActive && ` · เทียบปีก่อนใช้เดือนเดียวกันของปี ${previousYear}`}
        {!annual && needsHistory && hasPreviousYear && !previousLoaded && ` · กำลังโหลดข้อมูลปี ${previousYear}…`}
        {loadingYears > 0 && ` · ยังโหลดข้อมูลไม่ครบ ${loadingYears} ปี`}
        {showChart && ` · ติ๊กเลือกแถวเพื่อแสดงในกราฟ ได้สูงสุด ${MAX_SERIES} แถว`}
      </div>

      <div role="region" tabIndex={0} aria-label="ตาราง Pivot" className="mt-4 max-h-[560px] overflow-auto rounded-xl border border-slate-200/70 shadow-sm dark:border-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
        <table className="w-full border-collapse text-left text-xs">
          <caption className="sr-only">ตาราง Pivot</caption>
          <thead className="sticky top-0 z-20 bg-slate-900 font-semibold text-white shadow-sm">
            <tr>
              {sortHeader("name", dimensionLabel, "sticky left-0 z-30 min-w-[220px] bg-slate-900", "left")}
              {columns.map((column) =>
                sortHeader(
                  column.id,
                  column.label,
                  `min-w-[80px] ${column.tone === "avg" ? "bg-sky-950" : column.tone === "cum" ? "bg-amber-950" : ""}`,
                  "right",
                ),
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {rows.map((row) => {
              const expandable = row.children.length > 0;
              const open = isOpen(row);
              const Toggle = open ? Minus : Plus;
              const clickable = expandable && !searching;
              return (
                <React.Fragment key={row.key}>
                  <tr
                    onClick={clickable ? () => toggle(row.key) : undefined}
                    className={`${open ? "bg-sky-100 dark:bg-sky-950" : "bg-white hover:bg-sky-50 dark:bg-slate-950 dark:hover:bg-slate-900"} ${clickable ? "cursor-pointer" : ""}`}
                  >
                    <th scope="row" className={`sticky left-0 z-10 border-l-4 bg-inherit py-1.5 pl-2 pr-3 font-semibold text-slate-800 dark:text-slate-200 ${open ? "border-l-sky-600" : "border-l-transparent"}`}>
                      <div className="flex items-center">
                      {pickBox(row)}
                      {expandable ? (
                        <button type="button" disabled={searching} aria-expanded={open} className="flex min-h-9 w-full items-center gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
                          <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-sky-700 dark:border-sky-400 ${open ? "bg-sky-700 text-white" : "bg-white text-sky-700 dark:bg-slate-900 dark:text-sky-300"}`}>
                            <Toggle className="h-3.5 w-3.5" strokeWidth={3} />
                          </span>
                          <span>
                            {row.label}
                            <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">{row.children.length} แหล่ง</span>
                          </span>
                        </button>
                      ) : (
                        <span className={`block py-2 ${dimension === "ptit" ? "pl-8" : ""}`}>{row.label}</span>
                      )}
                      </div>
                    </th>
                    {valueCells(row)}
                  </tr>
                  {open &&
                    sortRows(row.children).map((child) => (
                      <tr key={child.key} className="bg-sky-50 dark:bg-slate-900">
                        <th scope="row" className="sticky left-0 z-10 border-l-4 border-l-sky-600 bg-inherit py-2.5 pl-12 pr-3 font-normal text-slate-700 dark:text-slate-300">
                          <span className="flex items-center">
                            {pickBox(child)}
                            <span aria-hidden="true" className="mr-2 text-sky-600">└</span>
                            {child.label}
                          </span>
                        </th>
                        {valueCells(child)}
                      </tr>
                    ))}
                </React.Fragment>
              );
            })}

            {rows.length > 0 ? (
              <tr className="border-t-2 border-slate-300 bg-slate-100 font-extrabold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                <th scope="row" className="sticky left-0 z-10 bg-inherit px-3.5 py-2.5">
                  {searching ? "ยอดรวมที่แสดง" : "ยอดรวมทั้งสิ้น"}
                </th>
                {valueCells(total)}
              </tr>
            ) : (
              <tr>
                <td colSpan={columns.length + 1} className="px-4 py-10 text-center text-slate-500">ไม่พบรายการตามคำค้น</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
