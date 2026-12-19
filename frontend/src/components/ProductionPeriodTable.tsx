"use client";

import React, { useMemo, useState } from "react";
import { Download, Minus, Plus, Search } from "lucide-react";
import {
  ProductionMetricKey,
  ReportingPeriod,
  THAI_MONTHS,
  daysInMonth,
  productionMatricesForYear,
} from "@/lib/reporting";
import { combinedDays } from "@/lib/producing-days";
import { OperatorSegment, monthLabel, monthRange, summarizeOperators, withoutOperator } from "@/lib/operator-history";
import { ProductionMasterData, MatrixRow } from "@/types/hydrocarbon";
import { formatNumber } from "@/lib/utils";
import * as XLSX from "xlsx";

interface ProductionPeriodTableProps {
  data: ProductionMasterData;
  yearBE: number;
  period: ReportingPeriod;
  selectedMonth: string;
}

const METRICS: { key: ProductionMetricKey; label: string; short: string; volumeUnit: string }[] = [
  { key: "gas_mmscfd", label: "ก๊าซธรรมชาติ (MMSCFD)", short: "ก๊าซธรรมชาติ", volumeUnit: "BCF" },
  { key: "condensate_bpd", label: "คอนเดนเสท (BPD)", short: "คอนเดนเสท", volumeUnit: "MMbbl" },
  { key: "crude_bpd", label: "น้ำมันดิบ (BPD)", short: "น้ำมันดิบ", volumeUnit: "MMbbl" },
  { key: "total_boed", label: "รวม (BOED)", short: "รวมเทียบเท่าน้ำมันดิบ", volumeUnit: "MMBOE" },
];

type MetricChoice = ProductionMetricKey | "all";

/** One table column: which product matrix and which field of its row (a month, เฉลี่ยทั้งปี or สะสมทั้งปี). */
interface TableColumn {
  id: string;
  metric: ProductionMetricKey;
  field: string;
  label: string;
  /** Header group label (only in the all-products annual view) */
  group?: string;
  precision: number;
  tone?: "avg" | "cum";
}

const ratePrecision = (metric: ProductionMetricKey) => (metric === "gas_mmscfd" ? 2 : 0);

export function ProductionPeriodTable({
  data,
  yearBE,
  period,
  selectedMonth,
}: ProductionPeriodTableProps) {
  const [selectedMetric, setSelectedMetric] = useState<MetricChoice>("all");
  const [regionFilter, setRegionFilter] = useState<"all" | "Onshore" | "Offshore">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [grouped, setGrouped] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const matrices = useMemo(
    () => productionMatricesForYear(data.flat_records, yearBE),
    [data.flat_records, yearBE],
  );
  // Every product matrix has the same rows in the same order, so a row index identifies a field in all of them
  const baseMatrix = matrices[selectedMetric === "all" ? "total_boed" : selectedMetric];
  const displayMonths = useMemo(() => {
    if (period === "monthly") return [selectedMonth];
    return THAI_MONTHS.filter((month) =>
      data.flat_records.some(
        (record) => Number(record.ปี) === yearBE && record.เดือน === month,
      ),
    );
  }, [data.flat_records, period, selectedMonth, yearBE]);
  const showYearSummary = period === "annual";
  const isCompleteYear = displayMonths.includes("ธันวาคม");
  const cumLabel = isCompleteYear ? "สะสมทั้งปี" : "สะสม YTD";
  const allProducts = selectedMetric === "all";

  const columns: TableColumn[] = useMemo(() => {
    if (!allProducts) {
      const metric = selectedMetric as ProductionMetricKey;
      const cols: TableColumn[] = displayMonths.map((month) => ({
        id: month, metric, field: month, label: month, precision: ratePrecision(metric),
      }));
      if (showYearSummary) {
        cols.push(
          { id: "avg", metric, field: "เฉลี่ยทั้งปี", label: "เฉลี่ย/วัน", precision: ratePrecision(metric), tone: "avg" },
          { id: "cum", metric, field: "สะสมทั้งปี", label: cumLabel, precision: 2, tone: "cum" },
        );
      }
      return cols;
    }
    if (!showYearSummary) {
      return METRICS.map((m) => ({
        id: m.key, metric: m.key, field: selectedMonth, label: `${m.short} (${matrices[m.key].unit})`, precision: ratePrecision(m.key),
      }));
    }
    return METRICS.flatMap((m) => [
      { id: `${m.key}-avg`, metric: m.key, field: "เฉลี่ยทั้งปี", label: `เฉลี่ย/วัน (${matrices[m.key].unit})`, group: m.short, precision: ratePrecision(m.key), tone: "avg" as const },
      { id: `${m.key}-cum`, metric: m.key, field: "สะสมทั้งปี", label: `${cumLabel} (${m.volumeUnit})`, group: m.short, precision: 2, tone: "cum" as const },
    ]);
  }, [allProducts, selectedMetric, displayMonths, showYearSummary, cumLabel, selectedMonth, matrices]);

  const indexedRows = baseMatrix.rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => {
      if (regionFilter !== "all" && row.PTIT_Region !== regionFilter) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        return `${row.PTIT_Field_Name} ${row.PTIT_Operator} ${row.PTIT_Concession} ${row.PTIT_Region} ${row.PTIT_Group}`
          .toLowerCase()
          .includes(query);
      }
      return true;
    });
  const onshoreRows = indexedRows.filter(({ row }) => row.PTIT_Region === "Onshore");
  const offshoreRows = indexedRows.filter(({ row }) => row.PTIT_Region !== "Onshore");

  const cellValue = (index: number, column: TableColumn) =>
    Number(matrices[column.metric].rows[index]?.[column.field]) || 0;

  const volumeIn = (row: MatrixRow | undefined, month: number) =>
    ((row?.PTIT_Volume_By_Month || {}) as Record<number, number>)[month] || 0;
  const activeIn = (row: MatrixRow | undefined, month: number) =>
    ((row?.PTIT_Active_By_Month || {}) as Record<number, number>)[month] || 0;
  /** Volume and producing days of several rows in one month; rows that ran the same days count once. */
  const monthTotals = (members: (MatrixRow | undefined)[], month: number) => ({
    volume: members.reduce((sum, row) => sum + volumeIn(row, month), 0),
    days: combinedDays(members.map((row) => activeIn(row, month)), daysInMonth(month, yearBE)),
  });
  // Rounded to 6 places so binary float drift does not change the displayed digit
  const tidy = (value: number) => Math.round(value * 1e6) / 1e6;

  const sumRows = (items: { index: number }[]) =>
    columns.map((column) => {
      const members = items.map(({ index }) => matrices[column.metric].rows[index]);
      const month = THAI_MONTHS.indexOf(column.field) + 1;
      if (month > 0) {
        // Σ volume ÷ producing days; G2N + G2S (24 days each) = 108,731 + 80,480
        const { volume, days } = monthTotals(members, month);
        return days ? tidy(volume / days) : 0;
      }
      if (column.field === "เฉลี่ยทั้งปี") {
        let volume = 0;
        let days = 0;
        THAI_MONTHS.forEach((_, i) => {
          const totals = monthTotals(members, i + 1);
          volume += totals.volume;
          days += totals.days;
        });
        return days ? tidy(volume / days) : 0;
      }
      return tidy(items.reduce((sum, { index }) => sum + cellValue(index, column), 0));
    });

  const onshoreTotals = sumRows(onshoreRows);
  const offshoreTotals = sumRows(offshoreRows);
  const grandTotals = sumRows(indexedRows);
  const hasGroups = columns.some((c) => c.group);

  // PTIT grouping: DMF fields roll up into one PTIT row. Monthly keeps "Operator / Field";
  // annual drops the operator from the name (it has its own column), so a change of operator
  // during the year does not split the row.
  const annual = period === "annual";
  const useGrouping = grouped;
  const searching = searchQuery.trim() !== "";
  // A monthly view names the operator and PTIT group of that month, not the latest ones
  const monthNumber = THAI_MONTHS.indexOf(selectedMonth) + 1;
  const groupNameOf = (row: MatrixRow) =>
    String((!annual && row.PTIT_Group_By_Month?.[monthNumber]) || row.PTIT_Group || row.PTIT_Field_Name);
  const operatorOfRow = (row: MatrixRow) =>
    (!annual && row.PTIT_Operator_By_Month?.[monthNumber]?.join(", ")) || row.PTIT_Operator;
  const summaryOf = (items: typeof indexedRows) =>
    summarizeOperators(items.map(({ row }) => row.PTIT_Operator_By_Month || {}));
  const groupRows = (items: typeof indexedRows) => {
    const groups = new Map<string, { key: string; name: string; items: typeof indexedRows }>();
    items.forEach((item) => {
      const fullName = groupNameOf(item.row);
      const name = annual ? withoutOperator(fullName) : fullName;
      const key = `${item.row.PTIT_Region}|${name}`;
      const group = groups.get(key) || { key, name, items: [] };
      group.items.push(item);
      groups.set(key, group);
    });
    return Array.from(groups.values());
  };
  // A group opens to its fields, or (annual, single field) to the periods of each operator
  const canExpand = (items: typeof indexedRows) => items.length > 1 || (annual && summaryOf(items).changed);
  const expandableKeys = groupRows(indexedRows)
    .filter((group) => canExpand(group.items))
    .map((group) => group.key);
  // A search opens every group so the matching field is visible
  const isOpen = (key: string) => searching || expanded.has(key);
  const toggleGroup = (key: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const colCount = 1 + columns.length + (annual ? 1 : 0);

  /** Value of one column counting only the months of an operator's period. */
  const periodValue = (index: number, column: TableColumn, months: number[]) => {
    const row = matrices[column.metric].rows[index];
    const rateOf = (month: number) => Number(row?.[THAI_MONTHS[month - 1]]) || 0;
    if (column.tone !== "avg" && column.tone !== "cum") {
      const month = THAI_MONTHS.indexOf(column.field) + 1;
      return months.includes(month) ? rateOf(month) : 0;
    }
    const volume = months.reduce((sum, month) => sum + volumeIn(row, month), 0);
    if (column.tone === "cum") return volume / (column.metric === "gas_mmscfd" ? 1000 : 1_000_000);
    const days = months.reduce((sum, month) => sum + activeIn(row, month), 0);
    return days > 0 ? volume / days : 0;
  };

  const operatorText = (items: typeof indexedRows) => {
    const summary = summaryOf(items);
    return summary.changed
      ? summary.segments.map((s) => `${s.operator} (${monthRange(s.months)})`).join(" → ")
      : summary.current;
  };

  const subtitle = allProducts
    ? "ทุกผลิตภัณฑ์ · ก๊าซ MMSCFD · ของเหลว BPD · รวม BOED"
    : `${baseMatrix.column_name} · ${baseMatrix.unit}`;

  const exportExcel = () => {
    const header1 = ["ชื่อแหล่งผลิต", "ผู้ดำเนินการ", "แปลงสัมปทาน", ...columns.map((c) => c.group || "")];
    const header2 = ["", "", "", ...columns.map((c) => c.label)];
    const matrixRows: (string | number)[][] = [
      ["PETROLEUM INSTITUTE OF THAILAND"],
      [
        period === "annual"
          ? `DOMESTIC PETROLEUM PRODUCTION ${isCompleteYear ? "ANNUAL" : "YTD"} ${yearBE} (${yearBE - 543})`
          : `DOMESTIC PETROLEUM PRODUCTION ${selectedMonth} ${yearBE} (${yearBE - 543})`,
      ],
      [subtitle],
      [],
      ...(hasGroups
        ? [header1, header2]
        : [["ชื่อแหล่งผลิต", "ผู้ดำเนินการ", "แปลงสัมปทาน", ...columns.map((c) => c.label)]]),
    ];
    const pushRow = (label: string, operator: string, concession: string, values: number[]) =>
      matrixRows.push([label, operator, concession, ...values]);
    // Grouped export mirrors the screen: group rows, plus the fields of any expanded group
    const pushRows = (items: typeof indexedRows) => {
      const pushField = (item: (typeof indexedRows)[number], indent = "") =>
        pushRow(
          indent + item.row.PTIT_Field_Name,
          annual ? operatorText([item]) : operatorOfRow(item.row),
          item.row.PTIT_Concession,
          columns.map((c) => cellValue(item.index, c)),
        );
      if (!useGrouping) {
        items.forEach((item) => pushField(item));
        return;
      }
      groupRows(items).forEach((group) => {
        const summary = summaryOf(group.items);
        pushRow(group.name, annual ? summary.current : "", "", sumRows(group.items));
        if (!canExpand(group.items) || !isOpen(group.key)) return;
        if (group.items.length > 1) {
          group.items.forEach((item) => pushField(item, "    "));
          return;
        }
        const { index, row } = group.items[0];
        summary.segments.forEach((s) =>
          pushRow(`    ${monthRange(s.months)}`, s.operator, row.PTIT_Concession, columns.map((c) => periodValue(index, c, s.months))),
        );
      });
    };
    if (regionFilter !== "Offshore" && onshoreRows.length) {
      pushRows(onshoreRows);
      pushRow("รวมบนบก", "", "", onshoreTotals);
    }
    if (regionFilter !== "Onshore" && offshoreRows.length) {
      pushRows(offshoreRows);
      pushRow("รวมในทะเล", "", "", offshoreTotals);
    }
    pushRow("รวมประเทศ", "", "", grandTotals);

    const worksheet = XLSX.utils.aoa_to_sheet(matrixRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Production");
    const monthSuffix = period === "monthly" ? `_${selectedMonth}` : "_YTD";
    XLSX.writeFile(workbook, `PTIT_Production_${yearBE}${monthSuffix}_${selectedMetric}.xlsx`);
  };

  const toneClass = (column: TableColumn) =>
    column.tone === "avg"
      ? "bg-sky-50/50 font-semibold dark:bg-sky-950/20"
      : column.tone === "cum"
        ? "bg-amber-50/50 font-semibold dark:bg-amber-950/20"
        : "";
  // A thin divider before each product in the all-products view
  const groupStart = (i: number) =>
    allProducts && i > 0 && (hasGroups ? columns[i].group !== columns[i - 1].group : true);
  const divider = (i: number) => (groupStart(i) ? "border-l border-slate-200 dark:border-slate-700" : "");

  const renderDataRow = ({ row, index }: { row: MatrixRow; index: number }, position: number, child = false) => (
    <tr
      key={`${row.PTIT_Region}-${row.PTIT_Concession}-${row.PTIT_Field_Name}-${index}`}
      className={`border-b border-slate-100 dark:border-slate-800 ${
        child ? "bg-sky-50 dark:bg-slate-900" : position % 2 ? "bg-slate-50/60 dark:bg-slate-900/30" : ""
      }`}
    >
      <th scope="row" className={`sticky left-0 min-w-56 bg-inherit py-3 pr-3 text-left text-slate-800 dark:text-slate-200 ${child ? "border-l-4 border-l-sky-600 pl-14" : "pl-3"}`}>
        <span className={`block ${child ? "font-normal" : "font-semibold"}`}>
          {child && <span aria-hidden="true" className="mr-2 text-sky-600">└</span>}
          {row.PTIT_Field_Name}
        </span>
        <span className="mt-0.5 block text-[11px] font-normal text-slate-500 dark:text-slate-400">
          {[annual ? "" : operatorOfRow(row), row.PTIT_Concession].filter(Boolean).join(" · ")}
        </span>
      </th>
      {annual && <td className="px-3 py-3 text-left text-xs">{operatorText([{ row, index }])}</td>}
      {columns.map((column, i) => {
        const value = cellValue(index, column);
        return (
          <td key={column.id} className={`px-3 py-3 text-right tabular-nums ${toneClass(column)} ${divider(i)}`}>
            {value > 0 ? formatNumber(value, column.precision) : "-"}
          </td>
        );
      })}
    </tr>
  );

  const renderPeriodRow = (index: number, segment: OperatorSegment) => (
    <tr key={`${index}-${segment.months[0]}`} className="border-b border-slate-100 bg-sky-50 dark:border-slate-800 dark:bg-slate-900">
      <th scope="row" className="sticky left-0 min-w-56 border-l-4 border-l-sky-600 bg-inherit py-3 pl-14 pr-3 text-left font-normal">
        <span aria-hidden="true" className="mr-2 text-sky-600">└</span>
        {monthRange(segment.months)}
      </th>
      <td className="px-3 py-3 text-left text-xs">{segment.operator}</td>
      {columns.map((column, i) => {
        const value = periodValue(index, column, segment.months);
        return (
          <td key={column.id} className={`px-3 py-3 text-right tabular-nums ${toneClass(column)} ${divider(i)}`}>
            {value > 0 ? formatNumber(value, column.precision) : "-"}
          </td>
        );
      })}
    </tr>
  );

  const renderRows = (items: typeof indexedRows) => {
    if (!useGrouping) return items.map((item, position) => renderDataRow(item, position));
    return groupRows(items).map((group) => {
      const summary = summaryOf(group.items);
      const expandable = canExpand(group.items);
      const childLabel = group.items.length > 1 ? `${group.items.length} แหล่งย่อย` : "ช่วงผู้ดำเนินการ";
      const changedFrom = summary.changed
        ? summary.segments.filter((s) => s.operator === summary.current).pop()?.months[0]
        : undefined;
      const open = expandable && isOpen(group.key);
      const totals = sumRows(group.items);
      const only = group.items[0].row;
      const Toggle = open ? Minus : Plus;
      const rowTone = !expandable
        ? "bg-white dark:bg-slate-950"
        : open
          ? "bg-sky-100 dark:bg-sky-950"
          : "bg-white hover:bg-sky-50 dark:bg-slate-950 dark:hover:bg-slate-900";
      return (
        <React.Fragment key={group.key}>
          {/* The whole row is clickable; the button inside carries keyboard and screen-reader access */}
          <tr
            onClick={expandable && !searching ? () => toggleGroup(group.key) : undefined}
            className={`border-b border-slate-100 dark:border-slate-800 ${rowTone} ${expandable && !searching ? "cursor-pointer" : ""}`}
          >
            <th
              scope="row"
              className={`sticky left-0 min-w-56 border-l-4 bg-inherit py-2 pl-2 pr-3 text-left text-slate-800 dark:text-slate-200 ${
                open ? "border-l-sky-600" : "border-l-transparent"
              }`}
            >
              {expandable ? (
                <button
                  type="button"
                  disabled={searching}
                  aria-expanded={open}
                  className="group flex min-h-11 w-full items-center gap-3 rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600"
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 border-sky-700 dark:border-sky-400 ${
                      open ? "bg-sky-700 text-white dark:bg-sky-400 dark:text-slate-950" : "bg-white text-sky-700 dark:bg-slate-900 dark:text-sky-300"
                    }`}
                  >
                    <Toggle className="h-4 w-4" strokeWidth={3} />
                  </span>
                  <span>
                    <span className="block font-semibold">{group.name}</span>
                    <span className="mt-1 inline-block rounded-full bg-sky-700 px-2 py-0.5 text-[11px] font-semibold text-white dark:bg-sky-300 dark:text-slate-950">
                      {open ? `ซ่อน ${childLabel}` : `กดดู ${childLabel}`}
                    </span>
                  </span>
                </button>
              ) : (
                <span className="block py-1 pl-10">
                  <span className="block font-semibold">{group.name}</span>
                  <span className="mt-0.5 block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                    {[only.PTIT_Field_Name, only.PTIT_Concession].filter(Boolean).join(" · ")}
                  </span>
                </span>
              )}
            </th>
            {annual && (
              <td className="px-3 py-2 text-left text-xs">
                <span className="block font-semibold">{summary.current}</span>
                {changedFrom && (
                  <span className="mt-1 inline-block rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
                    เปลี่ยน {monthLabel(changedFrom)}
                  </span>
                )}
              </td>
            )}
            {columns.map((column, i) => (
              <td key={column.id} className={`px-3 py-2 text-right font-semibold tabular-nums ${toneClass(column)} ${divider(i)}`}>
                {totals[i] > 0 ? formatNumber(totals[i], column.precision) : "-"}
              </td>
            ))}
          </tr>
          {open &&
            (group.items.length > 1
              ? group.items.map((item) => renderDataRow(item, 1, true))
              : summary.segments.map((segment) => renderPeriodRow(group.items[0].index, segment)))}
        </React.Fragment>
      );
    });
  };

  const renderSubtotal = (label: string, totals: number[], className: string) => (
    <tr className={`border-y border-slate-200 font-bold dark:border-slate-700 ${className}`}>
      <th scope="row" className="sticky left-0 bg-inherit px-3 py-3 text-left">{label}</th>
      {annual && <td />}
      {columns.map((column, i) => (
        <td key={column.id} className={`px-3 py-3 text-right tabular-nums ${divider(i)}`}>
          {formatNumber(totals[i], column.precision)}
        </td>
      ))}
    </tr>
  );

  return (
    <section className="glass-panel p-5">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 dark:border-slate-800 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            {period === "annual" ? "ตารางสรุปการผลิตสะสมรายปี" : `รายละเอียดการผลิต · ${selectedMonth}`}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {subtitle} · ปี {yearBE} ({yearBE - 543})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="production-metric">เลือกตัวชี้วัด</label>
          <select
            id="production-metric"
            value={selectedMetric}
            onChange={(event) => setSelectedMetric(event.target.value as MetricChoice)}
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">ทุกผลิตภัณฑ์ (แยกคอลัมน์)</option>
            {METRICS.map((metric) => (
              <option key={metric.key} value={metric.key}>{metric.label}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="production-region">เลือกพื้นที่</label>
          <select
            id="production-region"
            value={regionFilter}
            onChange={(event) => setRegionFilter(event.target.value as typeof regionFilter)}
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">ทุกพื้นที่</option>
            <option value="Onshore">บนบก (Onshore)</option>
            <option value="Offshore">ในทะเล (Offshore)</option>
          </select>
          <div className="relative">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <label className="sr-only" htmlFor="production-search">ค้นหาแหล่งผลิต</label>
            <input
              id="production-search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="ค้นหาแหล่ง / บริษัท"
              className="min-h-11 w-48 rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <button
            type="button"
            onClick={exportExcel}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            ส่งออก Excel
          </button>
        </div>
      </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <input type="checkbox" checked={grouped} onChange={(event) => setGrouped(event.target.checked)} className="h-4 w-4 accent-sky-700" />
            จัดกลุ่มแบบ PTIT
          </label>
          {useGrouping && (
            <div className="flex gap-2">
              {[
                { label: "ขยายทั้งหมด", keys: expandableKeys },
                { label: "ยุบทั้งหมด", keys: [] as string[] },
              ].map((action) => (
                <button
                  key={action.label}
                  type="button"
                  disabled={searching}
                  onClick={() => setExpanded(new Set(action.keys))}
                  className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                >
                  {action.label}
                </button>
              ))}
            </div>
          )}
        </div>

      <div role="region" tabIndex={0} aria-label="ตารางการผลิตรายแหล่ง" className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">ตารางการผลิตรายแหล่ง</caption>
          <thead className="bg-slate-900 text-xs font-bold text-white">
            {hasGroups && (
              <tr>
                <th scope="col" rowSpan={2} className="sticky left-0 min-w-56 bg-slate-900 px-3 py-3 text-left align-bottom">ชื่อแหล่งผลิต</th>
                {annual && (
                  <th scope="col" rowSpan={2} className="min-w-40 px-3 py-3 text-left align-bottom">ผู้ดำเนินการ</th>
                )}
                {columns
                  .filter((c, i) => i === 0 || c.group !== columns[i - 1].group)
                  .map((c) => (
                    <th
                      key={c.group}
                      scope="colgroup"
                      colSpan={columns.filter((x) => x.group === c.group).length}
                      className="border-l border-slate-700 px-3 pt-3 text-center"
                    >
                      {c.group}
                    </th>
                  ))}
              </tr>
            )}
            <tr>
              {!hasGroups && (
                <th scope="col" className="sticky left-0 min-w-56 bg-slate-900 px-3 py-3 text-left">ชื่อแหล่งผลิต</th>
              )}
              {!hasGroups && annual && (
                <th scope="col" className="min-w-40 px-3 py-3 text-left">ผู้ดำเนินการ</th>
              )}
              {columns.map((column, i) => (
                <th
                  key={column.id}
                  scope="col"
                  className={`min-w-28 px-3 py-3 text-right ${
                    column.tone === "avg" ? "bg-sky-950" : column.tone === "cum" ? "bg-amber-950" : ""
                  } ${groupStart(i) ? "border-l border-slate-700" : ""}`}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {regionFilter !== "Offshore" && onshoreRows.length > 0 && (
              <>
                <tr className="bg-slate-100 font-bold text-sky-900 dark:bg-slate-800 dark:text-sky-200">
                  <th scope="rowgroup" colSpan={colCount} className="px-3 py-2 text-left">
                    บนบก · Onshore
                  </th>
                </tr>
                {renderRows(onshoreRows)}
                {renderSubtotal("รวมบนบก", onshoreTotals, "bg-sky-50 text-sky-950 dark:bg-sky-950/50 dark:text-sky-100")}
              </>
            )}
            {regionFilter !== "Onshore" && offshoreRows.length > 0 && (
              <>
                <tr className="bg-slate-100 font-bold text-sky-900 dark:bg-slate-800 dark:text-sky-200">
                  <th scope="rowgroup" colSpan={colCount} className="px-3 py-2 text-left">
                    ในทะเล · Offshore
                  </th>
                </tr>
                {renderRows(offshoreRows)}
                {renderSubtotal("รวมในทะเล", offshoreTotals, "bg-sky-50 text-sky-950 dark:bg-sky-950/50 dark:text-sky-100")}
              </>
            )}
            {indexedRows.length > 0 ? (
              renderSubtotal("รวมประเทศ · Thailand", grandTotals, "bg-amber-100 text-amber-950 dark:bg-amber-950/80 dark:text-amber-100")
            ) : (
              <tr>
                <td colSpan={colCount} className="px-4 py-10 text-center text-slate-500">
                  ไม่พบข้อมูลตามตัวกรองที่เลือก
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        {isCompleteYear ? "ยอดรวมทั้งปี" : "ยอดสะสม YTD"} คำนวณจากอัตรารายวัน × จำนวนวันในเดือนที่มีข้อมูล · ค่ารายเดือนและเฉลี่ย/วัน = Σ(อัตรา × วันผลิต) ÷ Σ วันผลิตจริงตาม DMF (เดือนที่ไม่ผลิตไม่นับวัน) · แถวกลุ่มรวมค่าแหล่งย่อยที่ผลิตวันเดียวกัน ส่วนช่วงที่ผลิตต่อกันจะบวกวันกัน · ก๊าซเป็น BCF, ของเหลวเป็น MMbbl และ BOED เป็น MMBOE · ที่มา: DMF / DEDP · PTIT
      </p>
    </section>
  );
}
