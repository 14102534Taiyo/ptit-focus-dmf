"use client";

import React, { useEffect, useMemo, useState } from "react";
import { History, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { THAI_MONTHS } from "@/lib/reporting";
import { formatNumber } from "@/lib/utils";
import { RAW_URL } from "@/lib/github";
import { DmfRevision, REVISIONS_PATH, RevisionChange, UPLOAD_STATUS, UploadStatus } from "@/lib/production-upload";

const COLUMN_LABELS: Record<string, string> = {
  "ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)": "ก๊าซ (MMSCFD)",
  "ก๊าซธรรมชาติ_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)": "ก๊าซเทียบเท่าน้ำมันดิบ",
  "ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)": "คอนเดนเสท (BPD)",
  "ก๊าซธรรมชาติเหลว_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)": "คอนเดนเสทเทียบเท่าน้ำมันดิบ",
  "น้ำมันดิบ (บาร์เรล/วัน)": "น้ำมันดิบ (BPD)",
  "จำนวนวันที่ผลิต": "จำนวนวันที่ผลิต",
  "รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)": "รวม (BOED)",
};

const CHANGE_TEXT: Record<RevisionChange["change"], string> = {
  value: "แก้ตัวเลข",
  added: "เพิ่มแหล่ง",
  removed: "ลบแหล่ง",
  rows: "จำนวนแถวเปลี่ยน",
};

const num = (value: number | null, column: string) =>
  value === null ? "-" : formatNumber(value, column === "จำนวนวันที่ผลิต" ? 0 : 2);

/**
 * Admin tab: months DMF changed after publishing them. The daily sync re-downloads the latest two years and
 * logs every value that differs from the stored copy; older years are not re-checked.
 */
export function DmfRevisionsView() {
  const [entries, setEntries] = useState<DmfRevision[] | null>(null);
  const [status, setStatus] = useState<UploadStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [year, setYear] = useState<number | "all">("all");

  const load = async () => {
    setLoading(true);
    try {
      const [log, uploads] = await Promise.all([
        fetch(`${RAW_URL}/${REVISIONS_PATH}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : { entries: [] })),
        fetch(`${RAW_URL}/${UPLOAD_STATUS}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      ]);
      setEntries((log.entries || []) as DmfRevision[]);
      setStatus(uploads as UploadStatus | null);
      setError(null);
    } catch (e) {
      setError(`โหลดประวัติไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const years = useMemo(() => Array.from(new Set((entries || []).map((e) => e.year))).sort((a, b) => b - a), [entries]);
  const shown = useMemo(
    () => [...(entries || [])].filter((e) => year === "all" || e.year === year).reverse(),
    [entries, year],
  );
  const uploadUsed = (key: string) => status?.months.find((m) => m.key === key && m.used === "upload");

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-700 dark:text-sky-300">PTIT FOCUS STATISTICS · ADMIN</p>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950 dark:text-white sm:text-3xl">DMF แก้ไขข้อมูลย้อนหลัง</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          ระบบซิงก์ดาวน์โหลดข้อมูล 2 ปีล่าสุดจาก DMF ใหม่ทุกวัน แล้วเทียบกับข้อมูลที่เก็บไว้ ถ้า DMF แก้ตัวเลข เพิ่มหรือลบแหล่ง จะบันทึกไว้ที่นี่
          และเว็บจะใช้ตัวเลขฉบับใหม่ของ DMF ทันที · ปีที่เก่ากว่านั้นไม่ได้ตรวจซ้ำ · เริ่มเก็บตั้งแต่ ธ.ค. 2569
        </p>
      </div>

      <section className="glass-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
            <History aria-hidden="true" className="h-4 w-4 text-sky-600" />
            เดือนที่ DMF แก้ไข
          </h3>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
              ปี
              <select
                value={year}
                onChange={(e) => setYear(e.target.value === "all" ? "all" : Number(e.target.value))}
                className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">ทุกปี</option>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
            <button type="button" onClick={load} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900">
              <RefreshCw aria-hidden="true" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              โหลดใหม่
            </button>
          </div>
        </div>

        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900 dark:bg-red-950/50 dark:text-red-200">{error}</p>}
        {entries === null ? (
          <p className="mt-4 text-sm text-slate-500"><Loader2 aria-hidden="true" className="mr-1 inline h-4 w-4 animate-spin" />กำลังโหลด…</p>
        ) : shown.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">ยังไม่พบการแก้ไขย้อนหลังจาก DMF</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {shown.map((e) => {
              const delta = e.total_boed_after - e.total_boed_before;
              const upload = uploadUsed(e.key);
              return (
                <li key={`${e.detected_at}-${e.key}`} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="w-36 font-semibold text-slate-900 dark:text-white">{THAI_MONTHS[e.month - 1]} {e.year}</span>
                    <span className="text-slate-600 dark:text-slate-300">พบเมื่อ {new Date(e.detected_at).toLocaleString("th-TH")}</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">{e.change_count} ค่า</span>
                    <span className="tabular-nums text-slate-600 dark:text-slate-300">
                      รวมประเทศ {formatNumber(e.total_boed_before, 0)} → <b>{formatNumber(e.total_boed_after, 0)}</b> BOED
                      <span className={delta >= 0 ? " text-emerald-700 dark:text-emerald-300" : " text-red-700 dark:text-red-300"}>
                        {" "}({delta >= 0 ? "+" : ""}{formatNumber(delta, 0)})
                      </span>
                    </span>
                    {e.dmf_updated && <span className="text-xs text-slate-500 dark:text-slate-400">DMF: {e.dmf_updated}</span>}
                  </div>
                  {upload && (
                    <p role="alert" className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                      <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                      เดือนนี้เว็บใช้ไฟล์อัปโหลดแทน DMF อยู่ ตัวเลขฉบับแก้ของ DMF จึงยังไม่แสดงบนเว็บ · ตรวจในแท็บอัปโหลดว่ายังควรใช้ไฟล์อัปโหลดหรือไม่
                    </p>
                  )}
                  <details className="text-sm">
                    <summary className="min-h-11 cursor-pointer py-2 font-semibold text-sky-700 dark:text-sky-300">ดูค่าที่เปลี่ยน</summary>
                    <div role="region" tabIndex={0} aria-label="ค่าที่เปลี่ยนในฉบับแก้ไข" className="max-h-80 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
                      <table className="w-full text-sm">
                        <caption className="sr-only">ค่าที่เปลี่ยนในฉบับแก้ไข</caption>
                        <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                          <tr>
                            {["แหล่ง", "เรื่อง", "คอลัมน์", "เดิม", "ใหม่"].map((h, i) => (
                              <th key={h} scope="col" className={`px-2 py-1.5 font-semibold ${i >= 3 ? "text-right" : "text-left"}`}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {e.changes.map((c, i) => (
                            <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                              <td className="px-2 py-1.5">{c.field} <span className="text-xs text-slate-500">· {c.block}{c.days !== undefined ? ` · ${c.days} วัน` : ""}</span></td>
                              <td className="px-2 py-1.5">{CHANGE_TEXT[c.change]}</td>
                              <td className="px-2 py-1.5">{COLUMN_LABELS[c.column] || c.column}</td>
                              <td className="px-2 py-1.5 text-right tabular-nums">{num(c.before, c.column)}</td>
                              <td className="px-2 py-1.5 text-right tabular-nums font-semibold">{num(c.after, c.column)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {e.change_count > e.changes.length && <p className="px-2 py-1.5 text-xs text-slate-500">แสดง {e.changes.length} จาก {e.change_count} ค่า</p>}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
