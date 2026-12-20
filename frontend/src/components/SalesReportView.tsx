"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { SalesRecord } from "@/types/hydrocarbon";
import { MONTHS_TH_FULL } from "@/lib/sales-executive";
import {
  KNOWN_SOURCE_ERRORS,
  annualReport,
  monthlyReport,
  nameIssues,
  sheetFor,
  type FieldLevel,
  type Report,
  type ReportBlock,
} from "@/lib/sales-report";
import { downloadBlob, workbook } from "@/lib/xlsx-lite";

interface Props {
  records: SalesRecord[];
  monthsIndex: Record<string, number[]>;
  ensureYears: (years: number[]) => Promise<void> | void;
}

const labF = (t: number) => `${MONTHS_TH_FULL[(t % 100) - 1]} ${Math.floor(t / 100)}`;
const fmt = (v: number | null | undefined) =>
  v == null ? "" : Math.abs(v) < 1e-9 ? "-" : v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function Block({ b }: { b: ReportBlock }) {
  const lead = b.twoLabelColumns ? 2 : 1;
  return (
    <section className="mt-5">
      <h3 className="text-[15px] font-bold text-slate-900 dark:text-slate-100">{b.title}</h3>
      <p className="mb-1.5 text-[13px] text-slate-600 dark:text-slate-300">{b.unit}</p>
      <div className="report-scroll overflow-x-auto" role="region" tabIndex={0} aria-label={`${b.title} ${b.unit}`}>
        <table className="w-full border-collapse text-[13px] tabular-nums">
          <thead>
            <tr>
              {b.head.map((h, i) => (
                <th
                  key={i}
                  scope="col"
                  className={`whitespace-nowrap border-b-2 border-slate-900 px-2 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-300 dark:text-slate-300 ${i >= lead ? "text-right" : "text-left"}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {b.rows.map((r, ri) => (
              <tr
                key={ri}
                className={
                  r.kind === "total"
                    ? "font-bold [&>td]:border-t-2 [&>td]:border-slate-900 dark:[&>td]:border-slate-300"
                    : r.kind === "sub"
                      ? "bg-slate-50 font-semibold dark:bg-slate-800/60"
                      : r.kind === "head"
                        ? "font-bold"
                        : r.kind === "detail"
                          ? "text-slate-600 [&>td]:text-[12px] [&>td]:!text-slate-600 dark:[&>td]:!text-slate-400"
                          : ""
                }
              >
                {b.twoLabelColumns ? (
                  <>
                    <td className="whitespace-nowrap px-2 py-1 text-slate-900 dark:text-slate-100">{r.label}</td>
                    <td className={`whitespace-nowrap px-2 py-1 ${r.flagged ? "text-amber-800 dark:text-amber-300" : "text-slate-900 dark:text-slate-100"}`}>
                      {r.field}
                      {r.flagged ? " ⚠" : ""}
                    </td>
                  </>
                ) : (
                  <td className={`whitespace-pre px-2 py-1 ${r.flagged ? "text-amber-800 dark:text-amber-300" : "text-slate-900 dark:text-slate-100"}`}>
                    {r.label}
                    {r.flagged ? " ⚠" : ""}
                  </td>
                )}
                {r.values ? (
                  r.values.map((v, i) => (
                    <td key={i} className="whitespace-nowrap border-b border-slate-200 px-2 py-1 text-right text-slate-900 dark:border-slate-700 dark:text-slate-100">
                      {fmt(v)}
                    </td>
                  ))
                ) : (
                  <td colSpan={b.head.length - lead} />
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{b.source}</p>
    </section>
  );
}

export function SalesReportView({ records, monthsIndex, ensureYears }: Props) {
  const months = useMemo(
    () =>
      Object.entries(monthsIndex)
        .flatMap(([y, ms]) => ms.map((m) => Number(y) * 100 + m))
        .filter(Number.isFinite)
        .sort((a, b) => b - a),
    [monthsIndex],
  );
  const years = useMemo(() => Array.from(new Set(months.map((t) => Math.floor(t / 100)))), [months]);
  const [kind, setKind] = useState<"month" | "year">("month");
  const [month, setMonth] = useState<number>(months[0] ?? 0);
  const [year, setYear] = useState<number>(years[0] ?? 0);
  const [level, setLevel] = useState<FieldLevel>("both");
  const selYear = kind === "month" ? Math.floor(month / 100) : year;

  useEffect(() => {
    if (selYear) ensureYears([selYear]);
  }, [selYear, ensureYears]);

  const yearMonths = useMemo(() => monthsIndex[String(selYear)] ?? [], [monthsIndex, selYear]);
  const periodMonths = useMemo(
    () => new Set(kind === "month" ? [month] : yearMonths.map((m) => selYear * 100 + m)),
    [kind, month, yearMonths, selYear],
  );
  const loaded = useMemo(() => {
    const have = new Set(records.map((r) => Number(r.ปี) * 100 + Number(r.ลำดับเดือน)));
    return Array.from(periodMonths).every((t) => have.has(t));
  }, [records, periodMonths]);

  const report: Report | null = useMemo(() => {
    if (!loaded || !selYear) return null;
    return kind === "month" ? monthlyReport(records, month, level) : annualReport(records, year, yearMonths, level);
  }, [loaded, kind, records, month, year, yearMonths, selYear, level]);

  const issues = useMemo(() => (loaded ? nameIssues(records, periodMonths) : { missing: [], proposed: [] }), [loaded, records, periodMonths]);
  const known = KNOWN_SOURCE_ERRORS.filter((k) => periodMonths.has(k.ym));
  const latest = months[0];

  const printReport = () => {
    const report = document.getElementById("sales-report");
    if (!report) return;
    const root = document.createElement("div");
    root.id = "print-root";
    root.className = "sales-exec";
    root.innerHTML = report.innerHTML;
    // Monthly (6 columns) fits one A4 portrait page; annual (14 columns) stays landscape
    const page = document.createElement("style");
    page.textContent = `@page { size: A4 ${kind === "month" ? "portrait" : "landscape"}; margin: 10mm; }`;
    document.head.appendChild(page);
    document.body.appendChild(root);
    document.body.classList.add("print-report");
    const done = () => {
      document.body.classList.remove("print-report");
      root.remove();
      page.remove();
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    window.print();
  };

  const selectCls =
    "min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100";
  const btnCls = "min-h-10 rounded-lg border px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className="sales-exec space-y-5">
      <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900" aria-label="ตั้งค่ารายงาน">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">ส่งออกรายงานปริมาณขาย</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          ตามแบบไฟล์ Sale_2026.xlsx (รายเดือน) และ 4.Sale&apos;25.xlsx (รายปี) · ข้อมูล DMF · ไม่รวม LPG · ชื่อแหล่งตาม PTIT
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-x-5 gap-y-3">
          <div>
            <div id="report-kind" className="mb-1 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
              ประเภทรายงาน
            </div>
            <div role="group" aria-labelledby="report-kind" className="inline-flex overflow-hidden rounded-lg border border-slate-300 dark:border-slate-600">
              {([
                ["month", "รายเดือน"],
                ["year", "รายปี"],
              ] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  onClick={() => setKind(k)}
                  className={`min-h-10 px-4 text-sm font-semibold ${kind === k ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-200"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {kind === "month" ? (
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
              เดือน
              <select className={selectCls} value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                {months.map((t) => (
                  <option key={t} value={t}>
                    {labF(t)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
              ปี
              <select className={selectCls} value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {years.map((y) => {
                  const ms = monthsIndex[String(y)] ?? [];
                  const last = Math.max(...ms, 0);
                  return (
                    <option key={y} value={y}>
                      {y} ({y - 543}){last && last < 12 ? ` · ถึง${MONTHS_TH_FULL[last - 1]}` : ""}
                    </option>
                  );
                })}
              </select>
            </label>
          )}
          <div>
            <div id="report-level" className="mb-1 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
              ระดับแหล่ง
            </div>
            <div role="group" aria-labelledby="report-level" className="inline-flex overflow-hidden rounded-lg border border-slate-300 dark:border-slate-600">
              {([
                ["both", "รวม + แหล่งย่อย"],
                ["group", "รวมตาม PTIT"],
                ["sub", "แหล่งย่อย DMF"],
              ] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={level === k}
                  onClick={() => setLevel(k)}
                  className={`min-h-10 px-3 text-sm font-semibold ${level === k ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-200"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!report}
              onClick={() => report && downloadBlob(workbook(sheetFor(report)), report.fileName)}
              className={`${btnCls} border-sky-700 bg-sky-700 text-white`}
            >
              ⬇ ดาวน์โหลด Excel
            </button>
            <button
              type="button"
              disabled={!report}
              onClick={printReport}
              className={`${btnCls} border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100`}
            >
              ⬇ บันทึกเป็น PDF
            </button>
          </div>
        </div>

        <p className="mt-2 text-[13px] text-slate-600 dark:text-slate-300">
          {level === "both"
            ? "แถว ↳ คือแหล่งย่อยตามชื่อ DMF ในกลุ่มนั้น แสดงเพื่อดูรายละเอียด ไม่นับซ้ำในยอดรวม"
            : level === "sub"
              ? "แสดงทุกแหล่งย่อยตามชื่อ DMF เรียงตามตำแหน่งของกลุ่ม PTIT"
              : "รวมแหล่งย่อยตามชื่อ PTIT เหมือนไฟล์ที่ส่งอยู่"}
        </p>
        <h3 className="mt-5 text-base font-bold text-slate-900 dark:text-slate-100">ตรวจก่อนส่ง</h3>
        <ul className="mt-2 space-y-1.5 text-sm" aria-live="polite">
          {issues.missing.length ? (
            <Check ok={false}>
              ยังไม่มีชื่อ PTIT {issues.missing.length} แหล่ง (แสดงชื่อไทยและ ⚠ ในตาราง): {issues.missing.join(", ")} · ต้องเพิ่มใน data/sale_field_names.json ก่อนส่ง
            </Check>
          ) : null}
          {issues.proposed.length ? (
            <Check ok={false}>
              ชื่อ PTIT ที่เสนอไว้แต่ทีมยังไม่ยืนยัน {issues.proposed.length} แหล่ง (มี ⚠ ในตาราง): {issues.proposed.join(", ")}
            </Check>
          ) : null}
          {!issues.missing.length && !issues.proposed.length && loaded ? <Check ok>ทุกแหล่งมีชื่อ PTIT ที่ยืนยันแล้ว</Check> : null}
          {known.map((k) => (
            <Check key={k.ym + k.field} ok={false}>
              {labF(k.ym)} · {k.field}: {k.text}
            </Check>
          ))}
          {latest ? (
            <Check ok>
              ข้อมูล DMF ล่าสุดถึง{labF(latest)} · ตัวเลขต่อวัน = ปริมาณของเดือน ÷ จำนวนวันตามปฏิทิน เหมือนไฟล์ Sale_2026.xlsx
            </Check>
          ) : null}
        </ul>
      </section>

      <section
        id="sales-report"
        className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
        aria-label="ตัวอย่างรายงาน"
        aria-busy={!report}
      >
        {report ? (
          <>
            <p className="hidden text-xs print:block">PTIT Focus Statistics</p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {report.title}
              <span className="ml-2 text-base font-normal text-slate-600 dark:text-slate-300">
                ({kind === "month" ? labF(month) : `ปี ${year}`})
              </span>
            </h2>
            {report.sheets.flatMap((s) => s.blocks).map((b, i) => (
              <Block key={i} b={b} />
            ))}
          </>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-300">กำลังโหลดข้อมูลปี {selYear}…</p>
        )}
      </section>
    </div>
  );
}

function Check({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <span
        aria-hidden="true"
        className={`grid h-[22px] w-[22px] flex-none place-items-center rounded-full text-[13px] font-bold text-white ${ok ? "bg-green-800" : "bg-amber-800"}`}
      >
        {ok ? "✓" : "!"}
      </span>
      <span className="text-slate-800 dark:text-slate-200">
        <span className="sr-only">{ok ? "ผ่าน: " : "ควรตรวจ: "}</span>
        {children}
      </span>
    </li>
  );
}
