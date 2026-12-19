"use client";

import React, { useMemo, useRef, useState } from "react";
import { Download, Printer } from "lucide-react";
import { ProductionRecord } from "@/types/hydrocarbon";
import { THAI_MONTHS } from "@/lib/reporting";
import {
  buildPtitReport,
  formatReportValue,
  REPORT_NOTE,
  REPORT_SOURCE,
  REPORT_UNITS,
  REPORT_UNIT_LABELS,
  ReportValues,
} from "@/lib/ptit-report";
import { downloadPtitReportExcel } from "@/lib/ptit-report-excel";

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Inline styles: the same markup is copied into the print window, which has no app stylesheet
const FONT = "Lato, 'Segoe UI', Tahoma, sans-serif";
const cell: React.CSSProperties = { padding: "5px 12px", textAlign: "right", whiteSpace: "nowrap" };
const head: React.CSSProperties = { background: "#7F674F", color: "#fff", fontWeight: 700, textAlign: "center", padding: "6px 12px" };
const band = (background: string, color: string): React.CSSProperties => ({
  background,
  color,
  fontWeight: 700,
  borderTop: "1px solid #bfbfbf",
  borderBottom: "1px solid #bfbfbf",
});

interface PtitMonthlyReportProps {
  records: ProductionRecord[];
  yearBE: number;
  month: string;
}

export function PtitMonthlyReport({ records, yearBE, month }: PtitMonthlyReportProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const report = useMemo(
    () => buildPtitReport(records.filter((r) => Number(r.ปี) === yearBE && r.เดือน === month)),
    [records, yearBE, month],
  );
  const monthEn = MONTHS_EN[THAI_MONTHS.indexOf(month)] || "";
  const yearCE = yearBE - 543;
  const sheetName = `Production_${monthEn}${String(yearCE).slice(-2)}`;

  const exportExcel = async () => {
    setBusy(true);
    setError("");
    try {
      await downloadPtitReportExcel(report, sheetName, `PTIT_${sheetName}.xlsx`);
    } catch {
      setError("สร้างไฟล์ Excel ไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setBusy(false);
    }
  };

  const print = () => {
    const popup = window.open("", "_blank", "width=1100,height=800");
    if (!popup || !sheetRef.current) {
      setError("เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาต pop-up");
      return;
    }
    setError("");
    popup.document.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>PTIT_${sheetName}</title>` +
        `<link href="https://fonts.googleapis.com/css2?family=Lato:wght@400;700&display=swap" rel="stylesheet">` +
        `<style>@page{size:A4 landscape;margin:10mm}body{margin:0;zoom:.82;-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>` +
        `</head><body>${sheetRef.current.innerHTML}</body></html>`,
    );
    popup.document.close();
    popup.onload = () => {
      popup.focus();
      popup.print();
    };
  };

  const values = (items: ReportValues, key: string) =>
    items.map((value, i) => (
      <td key={`${key}-${i}`} style={cell}>
        {formatReportValue(value)}
      </td>
    ));

  const button =
    "inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60";

  return (
    <section className="glass-panel p-5">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">รายงานรูปแบบ PTIT · {month} {yearBE}</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{sheetName} · จัดแถวตามผู้ดำเนินการ / แหล่งผลิต</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportExcel} disabled={busy} className={`${button} bg-emerald-700 hover:bg-emerald-800`}>
            <Download aria-hidden="true" className="h-4 w-4" />
            {busy ? "กำลังสร้างไฟล์…" : "ดาวน์โหลด Excel"}
          </button>
          <button type="button" onClick={print} className={`${button} bg-slate-700 hover:bg-slate-800`}>
            <Printer aria-hidden="true" className="h-4 w-4" />
            พิมพ์ / บันทึก PDF
          </button>
        </div>
      </div>

      {!report.hasFang && (
        <p role="status" className="mt-3 rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/60 dark:text-amber-100">
          ยังไม่มีข้อมูลน้ำมันดิบแหล่งฝาง (DEDP) ของเดือนนี้ ยอดรวมจึงยังไม่รวมฝาง
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-700 dark:text-red-300">{error}</p>
      )}

      <div role="region" tabIndex={0} aria-label="ตัวอย่างรายงาน Production รายเดือน" className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
        <div ref={sheetRef}>
          <div style={{ fontFamily: FONT, color: "#404040", fontSize: 15, minWidth: 720 }}>
            <div style={{ fontFamily: "Tahoma, sans-serif", fontSize: 28, fontWeight: 700, color: "#000" }}>Production</div>
            <div style={{ fontSize: 15, margin: "2px 0 12px" }}>{monthEn} {yearCE}</div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums" }}>
              <thead>
                <tr>
                  <th scope="col" rowSpan={3} style={{ ...head, width: "55%" }}>Operator / Field</th>
                  <th scope="colgroup" colSpan={3} style={head}>Domestic Production</th>
                </tr>
                <tr>
                  {REPORT_UNITS.map((unit) => (
                    <th scope="col" key={unit} style={{ ...head, paddingBottom: 0 }}>{unit}</th>
                  ))}
                </tr>
                <tr>
                  {REPORT_UNIT_LABELS.map((label, i) => (
                    <th key={i} style={{ ...head, paddingTop: 0 }}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.sections.map((section) => (
                  <React.Fragment key={section.label}>
                    <tr style={band("#B18F6A", "#fff")}>
                      <th scope="rowgroup" style={{ ...cell, textAlign: "left" }}>{section.label}</th>
                      {values(section.subtotal, section.label)}
                    </tr>
                    {section.rows.map((row) => (
                      <tr key={row.label}>
                        <th scope="row" style={{ ...cell, textAlign: "left", fontWeight: 400, paddingLeft: 32 }}>{row.label}</th>
                        {values(row.values, row.label)}
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
                <tr style={band("#F0EEE9", "#404040")}>
                  <th scope="row" style={{ ...cell, textAlign: "center" }}>Total</th>
                  {values(report.total, "total")}
                </tr>
              </tbody>
            </table>
            <div style={{ fontSize: 13, marginTop: 8, whiteSpace: "pre-wrap" }}>{REPORT_NOTE}</div>
            <div style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{REPORT_SOURCE}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
