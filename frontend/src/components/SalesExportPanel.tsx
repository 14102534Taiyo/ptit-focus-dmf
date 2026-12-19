"use client";

import React, { useMemo } from "react";
import { Ship } from "lucide-react";
import { SalesRecord } from "@/types/hydrocarbon";
import { formatNumber } from "@/lib/utils";
import { ReportingPeriod } from "@/lib/reporting";
import { ExportYearSummary, summarizeCrudeExport } from "@/lib/sales-export";

interface SalesExportPanelProps {
  /** All records of the selected year (every product, every month). */
  records: SalesRecord[];
  months: string[];
  selectedMonth: string;
  period: ReportingPeriod;
  yearBE: number;
  /** Crude export by year for the long-run trend. */
  years: ExportYearSummary[];
}

const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

export function SalesExportPanel({
  records,
  months,
  selectedMonth,
  period,
  yearBE,
  years,
}: SalesExportPanelProps) {
  const displayMonths = useMemo(
    () => (period === "monthly" ? [selectedMonth] : months),
    [period, selectedMonth, months],
  );
  const { total, fields } = useMemo(
    () => summarizeCrudeExport(records, displayMonths),
    [records, displayMonths],
  );
  const periodLabel =
    period === "monthly"
      ? `เดือน${selectedMonth} ${yearBE}`
      : months.includes("ธันวาคม")
        ? `ทั้งปี ${yearBE}`
        : `ม.ค.–${months[months.length - 1] || ""} ${yearBE} (YTD)`;
  const domestic = total.volume - total.exported;
  const maxExport = Math.max(...years.map((y) => y.ส่งออก_บาร์เรล), 1);

  if (total.volume <= 0 && years.length === 0) return null;

  const stats = [
    {
      label: "ขายน้ำมันดิบรวม",
      value: formatNumber(total.volume, 0),
      unit: "บาร์เรล · ในประเทศ + ส่งออก",
      tone: "text-slate-900 dark:text-white",
    },
    {
      label: "ส่งออก",
      value: formatNumber(total.exported, 0),
      unit: `บาร์เรล · ${pct(total.exported, total.volume).toFixed(1)}% ของยอดขาย`,
      tone: "text-indigo-700 dark:text-indigo-300",
    },
    {
      label: "ขายในประเทศ",
      value: formatNumber(domestic, 0),
      unit: `บาร์เรล · ${pct(domestic, total.volume).toFixed(1)}% ของยอดขาย`,
      tone: "text-sky-700 dark:text-sky-300",
    },
    {
      label: "มูลค่าส่งออก",
      value: formatNumber(total.exportValue / 1_000_000, 1),
      unit: `ล้านบาท · ค่าภาคหลวง ${formatNumber(total.exportRoyalty / 1_000_000, 1)} ล้านบาท`,
      tone: "text-slate-900 dark:text-white",
    },
  ];

  return (
    <section className="glass-panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-700 dark:text-indigo-300">
            CRUDE OIL EXPORT
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
            <Ship className="h-4 w-4 text-indigo-600" aria-hidden />
            การส่งออกน้ำมันดิบ
          </h2>
          <p className="mt-1 max-w-3xl text-xs text-slate-500 dark:text-slate-400">
            ยอดขายของแต่ละแหล่งในไฟล์ DMF รวมปริมาณส่งออกไว้แล้ว ส่วนนี้แยกออกเป็นส่งออก (จากตารางส่งออกท้ายไฟล์ DMF)
            และขายในประเทศ (= ยอดรวม − ส่งออก) · DMF แยกส่งออกเฉพาะน้ำมันดิบ
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {periodLabel}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="text-xs font-bold text-slate-500">{s.label}</div>
            <div className={`mt-1 text-xl font-black tabular-nums ${s.tone}`}>{s.value}</div>
            <div className="mt-0.5 text-xs text-slate-500">{s.unit}</div>
          </div>
        ))}
      </div>

      {total.volume > 0 && (
        <div className="mt-3" aria-hidden>
          <div className="flex h-2.5 overflow-hidden rounded-full bg-sky-200 dark:bg-sky-900">
            <div className="bg-indigo-500" style={{ width: `${pct(total.exported, total.volume)}%` }} />
          </div>
          <div className="mt-1.5 flex gap-4 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" />ส่งออก</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-sky-200 dark:bg-sky-900" />ในประเทศ</span>
          </div>
        </div>
      )}

      <h3 className="mt-6 text-sm font-bold text-slate-800 dark:text-slate-200">แหล่งที่ส่งออก · {periodLabel}</h3>
      <div role="region" tabIndex={0} aria-label="ตารางแหล่งที่ส่งออก" className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
        <table className="w-full border-collapse text-xs">
          <caption className="sr-only">ตารางแหล่งที่ส่งออก</caption>
          <thead className="bg-slate-900 text-white">
            <tr>
              <th scope="col" className="px-3 py-2.5 text-left">แหล่ง</th>
              <th scope="col" className="px-3 py-2.5 text-left">ผู้ดำเนินการ</th>
              <th scope="col" className="px-3 py-2.5 text-right">ขายรวม (บาร์เรล)</th>
              <th scope="col" className="px-3 py-2.5 text-right">ส่งออก (บาร์เรล)</th>
              <th scope="col" className="px-3 py-2.5 text-right">ในประเทศ (บาร์เรล)</th>
              <th scope="col" className="px-3 py-2.5 text-right">% ส่งออก</th>
              <th scope="col" className="px-3 py-2.5 text-right">มูลค่าส่งออก (ล้านบาท)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white/70 dark:divide-slate-800 dark:bg-slate-950/70">
            {fields.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                  ไม่มีการส่งออกน้ำมันดิบในช่วงที่เลือก
                </td>
              </tr>
            ) : (
              fields.map((row) => (
                <tr key={row.field}>
                  <th scope="row" className="px-3 py-2 text-left font-semibold">{row.field}</th>
                  <td className="px-3 py-2 text-slate-500 dark:text-slate-400">{row.operator || "-"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatNumber(row.total, 0)}</td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                    {formatNumber(row.exported, 0)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatNumber(row.domestic, 0)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{pct(row.exported, row.total).toFixed(1)}%</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatNumber(row.exportValue / 1_000_000, 1)}</td>
                </tr>
              ))
            )}
          </tbody>
          {fields.length > 0 && (
            <tfoot className="bg-slate-100 font-bold dark:bg-slate-900">
              <tr>
                <th scope="row" colSpan={2} className="px-3 py-2 text-left">
                  รวมน้ำมันดิบทั้งประเทศ
                </th>
                <td className="px-3 py-2 text-right tabular-nums">{formatNumber(total.volume, 0)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-indigo-700 dark:text-indigo-300">
                  {formatNumber(total.exported, 0)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{formatNumber(domestic, 0)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{pct(total.exported, total.volume).toFixed(1)}%</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatNumber(total.exportValue / 1_000_000, 1)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {years.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-bold text-slate-800 dark:text-slate-200">
            แนวโน้มการส่งออกน้ำมันดิบรายปี
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            ความสูงแท่ง = ปริมาณส่งออก (ล้านบาร์เรล) · ตัวเลขล่าง = สัดส่วนต่อยอดขายน้ำมันดิบ · * ปีที่ข้อมูลยังไม่ครบ 12 เดือน
          </p>
          <div role="region" tabIndex={0} aria-label="กราฟปริมาณส่งออกรายปี" className="mt-3 overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
            <div className="flex min-w-[720px] items-end gap-1.5">
              {years.map((y) => {
                const share = pct(y.ส่งออก_บาร์เรล, y.ปริมาณการขาย_บาร์เรล);
                const selected = y.year === yearBE;
                const partial = y.months.length < 12;
                return (
                  <div
                    key={y.year}
                    className="flex flex-1 flex-col items-center gap-1"
                    title={`ปี ${y.year}${partial ? ` (${y.months.length} เดือน)` : ""}: ส่งออก ${formatNumber(y.ส่งออก_บาร์เรล, 0)} บาร์เรล · ${share.toFixed(1)}% ของยอดขายน้ำมันดิบ ${formatNumber(y.ปริมาณการขาย_บาร์เรล, 0)} บาร์เรล · มูลค่า ${formatNumber(y.ส่งออก_มูลค่า_บาท / 1_000_000, 0)} ล้านบาท`}
                  >
                    <span className="text-[10px] font-semibold tabular-nums text-slate-500">
                      {formatNumber(y.ส่งออก_บาร์เรล / 1_000_000, 1)}
                    </span>
                    <span className="flex h-28 w-full items-end border-b border-slate-200 dark:border-slate-700">
                      <span
                        className={`w-full rounded-t-sm ${selected ? "bg-indigo-700" : "bg-indigo-300 dark:bg-indigo-500/60"}`}
                        style={{ height: `${Math.max((y.ส่งออก_บาร์เรล / maxExport) * 100, 1)}%` }}
                      />
                    </span>
                    <span className={`text-[10px] tabular-nums ${selected ? "font-bold text-indigo-700 dark:text-indigo-300" : "text-slate-500"}`}>
                      {share.toFixed(0)}%
                    </span>
                    <span className={`text-[10px] ${selected ? "font-bold text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-400"}`}>
                      {String(y.year).slice(2)}{partial ? "*" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
