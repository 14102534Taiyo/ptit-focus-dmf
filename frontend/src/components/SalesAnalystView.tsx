"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { SalesRecord } from "@/types/hydrocarbon";
import { SummaryMonth } from "@/lib/sales-executive";
import {
  ANALYST_YEARS,
  AnalystFilters,
  FieldAnnualData,
  ExportSummaryData,
  NO_FILTERS,
  PRODUCT_NAMES,
  SalesVsProductionData,
  buildAnalystData,
  buildExportData,
  buildSalesVsProductionData,
} from "@/lib/sales-analyst-data";
import * as fieldPage from "@/components/sales-analyst/field";
import * as whyPage from "@/components/sales-analyst/why";
import * as ytdPage from "@/components/sales-analyst/ytd";
import * as svpPage from "@/components/sales-analyst/svp";
import * as expPage from "@/components/sales-analyst/exp";

/**
 * Sales analysis tab: field data, why the value changed, full year / royalty / concentration,
 * sales vs production, and crude domestic vs export. Each page follows its approved mockup in
 * reports/ (Sales_*_mockup.html); the drawing code lives in components/sales-analyst and is fed here
 * with the site's own data (LPG left out).
 *
 * One slicer bar drives every page (agreed with the Gemini review, reports/AI_HANDOFF.md 2a):
 * month, compare span, product, area and contract. A control that does not apply to the page is
 * disabled with a note rather than hidden, so the bar stays put. Operator stays in each table's search box.
 */

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

const PAGES = [
  ["field", "ข้อมูลรายแหล่ง", fieldPage],
  ["why", "ทำไมมูลค่าเปลี่ยน", whyPage],
  ["ytd", "ทั้งปี · ค่าภาคหลวง · การพึ่งพาแหล่งใหญ่", ytdPage],
  ["svp", "ขายเทียบผลิต", svpPage],
  ["exp", "น้ำมันดิบ ในประเทศ · ส่งออก", expPage],
] as const;
type PageKey = (typeof PAGES)[number][0];

/** Slicer controls a page does not use, with the note shown beside them */
const OFF: Partial<Record<PageKey, { compare?: string; product?: string; contract?: string }>> = {
  field: { compare: "หน้านี้แสดงตัวเลขจริง ไม่มีการเปรียบเทียบ" },
  svp: {
    compare: "หน้านี้เทียบขายกับผลิต",
    product: "หน้านี้แสดงทุกผลิตภัณฑ์",
    contract: "ไฟล์การผลิตระบุประเภทสัญญาต่างจากไฟล์ขาย",
  },
  exp: { compare: "หน้านี้เทียบในประเทศกับส่งออก", product: "น้ำมันดิบเท่านั้น" },
};
/** Index of the month in each page's rows, for pages that describe the selected month itself */
const MONTH_COL: Partial<Record<PageKey, number>> = { field: 2, why: 2, exp: 1 };

/** Fetch a data file once, the first time a page needs it */
function useDataFile<T>(name: string, needed: boolean) {
  const [state, setState] = useState<{ data: T | null; error: boolean; asked: boolean }>({ data: null, error: false, asked: false });
  useEffect(() => {
    if (!needed || state.asked) return;
    setState((s) => ({ ...s, asked: true }));
    fetch(`${BASE_PATH}/data/${name}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: T) => setState({ data: d, error: false, asked: true }))
      .catch(() => setState({ data: null, error: true, asked: true }));
  }, [name, needed, state.asked]);
  return { data: state.data, error: state.error, done: state.data !== null || state.error };
}

const COMPARES = [
  ["yoy", "ปีก่อน", "เดือนเดียวกันของปีก่อน (YoY)"],
  ["mom", "เดือนก่อน", "เดือนก่อนหน้า (MoM)"],
  ["ytd", "ตั้งแต่ต้นปี", "ม.ค. ถึงเดือนที่เลือก เทียบช่วงเดียวกันปีก่อน (YTD)"],
  ["ltm", "12 เดือนล่าสุด", "12 เดือนถึงเดือนที่เลือก เทียบ 12 เดือนก่อนหน้านั้น (LTM)"],
] as const;
type Compare = (typeof COMPARES)[number][0];

const AREAS = ["ในทะเล", "บนบก"];
const CONTRACTS = ["สัมปทาน", "PSC"];
const TH_MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];

interface Props {
  records: SalesRecord[];
  summary: SummaryMonth[];
  /** years_index.json → sales: months available per year */
  monthsIndex: Record<string, number[]>;
  ensureYears: (years: number[]) => Promise<void> | void;
}

const selectCls =
  "min-h-10 rounded-[10px] border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] disabled:cursor-not-allowed disabled:bg-[#F3F4F6] disabled:text-[#6B7280]";

export function SalesAnalystView({ records, summary, monthsIndex, ensureYears }: Props) {
  const [page, setPage] = useState<PageKey>("field");
  const [filters, setFilters] = useState<AnalystFilters>(NO_FILTERS);
  const [compare, setCompare] = useState<Compare>("yoy");
  const [month, setMonth] = useState<number | null>(null);
  const host = useRef<HTMLDivElement>(null);

  const years = useMemo(
    () => Object.keys(monthsIndex).map(Number).filter(Number.isFinite).sort((a, b) => b - a).slice(0, ANALYST_YEARS),
    [monthsIndex],
  );
  // Months every page can show: the full-year page needs the two years before the selected one
  const months = useMemo(() => {
    const first = Math.min(...years) + 2;
    return years
      .filter((y) => y >= first)
      .flatMap((y) => (monthsIndex[String(y)] ?? []).map((m) => y * 100 + m))
      .toSorted((a, b) => b - a);
  }, [years, monthsIndex]);
  const latest = months[0] ?? null;
  const selected = month ?? latest;

  useEffect(() => {
    ensureYears(years);
  }, [years, ensureYears]);
  const annualFile = useDataFile<FieldAnnualData>("sales_field_annual.json", page === "ytd");
  const svpFile = useDataFile<SalesVsProductionData>("sales_vs_production_summary.json", page === "svp");
  const expFile = useDataFile<ExportSummaryData>("sales_export_summary.json", page === "exp");
  const annual = annualFile.data;
  const annualError = annualFile.error;

  const loaded = useMemo(() => {
    const have = new Set(records.map((r) => Number(r.ปี)));
    return years.length > 0 && years.every((y) => have.has(y));
  }, [records, years]);
  // Pages wait for the data file they draw from; the concentration page can fall back to the loaded years
  const ready =
    page === "svp" ? svpFile.done : loaded && (page !== "ytd" || annualFile.done) && (page !== "exp" || expFile.done);
  // Only the concentration page uses the annual file, so its arrival doesn't redraw the other pages
  const annualForPage = page === "ytd" ? annual : null;
  const data = useMemo(
    () => (loaded ? buildAnalystData(records, summary, annualForPage, Math.min(...years), filters) : null),
    [loaded, records, summary, annualForPage, years, filters],
  );

  const payload = useMemo(() => {
    if (page === "svp") return svpFile.data ? buildSalesVsProductionData(svpFile.data, filters) : null;
    if (page === "exp") return loaded ? buildExportData(records, Math.min(...years), filters, expFile.data) : null;
    return data ? data[page] : null;
  }, [page, svpFile.data, expFile.data, loaded, records, years, filters, data]);
  const rows = payload && "rows" in payload ? (payload.rows as number[][]) : [];
  const pageEmpty = page === "svp" ? false : page === "exp" ? !!payload && rows.length === 0 : !!data?.empty;
  // Pages that describe the selected month itself say so when it has no sales; the others handle their own empty sections
  const col = MONTH_COL[page];
  const monthEmpty =
    !!payload && !pageEmpty && col !== undefined && !rows.some((r) => r[col] === selected);

  useEffect(() => {
    const root = host.current;
    if (!root) return;
    if (!ready || !payload || pageEmpty || monthEmpty) {
      root.innerHTML = "";
      return;
    }
    const view = PAGES.find(([k]) => k === page)![2];
    const listeners = new AbortController();
    root.innerHTML = `<style>${view.css}</style>${view.html}`;
    view.run({ ...payload, month: selected, compare, signal: listeners.signal });
    return () => {
      listeners.abort();
      // The field card is a modal dialog; close it before the page is replaced
      root.querySelector<HTMLDialogElement>("dialog[open]")?.close();
      root.querySelectorAll<HTMLElement>(".tip").forEach((t) => (t.style.display = "none"));
    };
  }, [page, ready, payload, pageEmpty, monthEmpty, selected, compare]);

  const filtered = filters.product !== "all" || filters.area !== "" || filters.contract !== "";
  const changed = filtered || compare !== "yoy" || (month !== null && month !== latest);
  const off = OFF[page] ?? {};
  const compareOff = !!off.compare;
  const set = (patch: Partial<AnalystFilters>) => setFilters((f) => ({ ...f, ...patch }));

  return (
    <div className="-mx-4 bg-[#F4F5F7] sm:-mx-6 lg:-mx-8">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-6 pt-6">
        <div role="group" aria-label="หน้าวิเคราะห์" className="inline-flex w-fit flex-wrap rounded-[10px] border border-[#D1D5DB] bg-white p-[3px]">
          {PAGES.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={page === key}
              onClick={() => setPage(key)}
              className={`min-h-10 rounded-lg px-4 font-semibold ${page === key ? "bg-[#111827] text-white" : "text-[#374151]"}`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Global slicer: one row on wide screens, wraps on narrow ones */}
        <div role="group" aria-label="ตัวกรองข้อมูล" className="flex flex-wrap items-end gap-x-4 gap-y-2 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 print:hidden">
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#4B5563]">
            เดือน
            <select className={selectCls} value={selected ?? ""} onChange={(e) => setMonth(Number(e.target.value))}>
              {months.map((t) => (
                <option key={t} value={t}>
                  {TH_MONTHS[(t % 100) - 1]} {Math.floor(t / 100)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-col gap-1">
            <span id="sa-compare" className="text-xs font-semibold text-[#4B5563]">
              เทียบกับ
              {off.compare && <span className="font-normal"> · {off.compare}</span>}
              {page === "ytd" && <span className="font-normal"> · ใช้กับส่วนค่าภาคหลวง (ส่วนทั้งปีใช้ ม.ค. ถึงเดือนที่เลือก)</span>}
            </span>
            <div role="group" aria-labelledby="sa-compare" className="inline-flex flex-wrap rounded-[10px] border border-[#D1D5DB] bg-white p-[3px]">
              {COMPARES.map(([key, label, hint]) => (
                <button
                  key={key}
                  type="button"
                  title={hint}
                  aria-pressed={!compareOff && compare === key}
                  aria-disabled={compareOff || undefined}
                  onClick={() => !compareOff && setCompare(key)}
                  className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${
                    compareOff ? "cursor-not-allowed text-[#9CA3AF]" : compare === key ? "bg-[#111827] text-white" : "text-[#374151]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#4B5563]">
            <span>
              ผลิตภัณฑ์{off.product && <span className="font-normal"> · {off.product}</span>}
            </span>
            <select
              className={selectCls}
              disabled={!!off.product}
              // A disabled select shows what the page actually uses, not the filter kept for the other pages
              value={page === "exp" ? "2" : off.product ? "all" : String(filters.product)}
              onChange={(e) => set({ product: e.target.value === "all" ? "all" : (Number(e.target.value) as 0 | 1 | 2) })}
            >
              <option value="all">ทุกผลิตภัณฑ์ (ไม่รวม LPG)</option>
              {PRODUCT_NAMES.map((n, i) => (
                <option key={n} value={i}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#4B5563]">
            พื้นที่
            <select className={selectCls} value={filters.area} onChange={(e) => set({ area: e.target.value })}>
              <option value="">ทุกพื้นที่</option>
              {AREAS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#4B5563]">
            <span>
              ประเภทสัญญา{off.contract && <span className="font-normal"> · {off.contract}</span>}
            </span>
            <select className={selectCls} disabled={!!off.contract} value={off.contract ? "" : filters.contract} onChange={(e) => set({ contract: e.target.value })}>
              <option value="">ทุกประเภทสัญญา</option>
              {CONTRACTS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          {changed && (
            <button
              type="button"
              onClick={() => {
                setFilters(NO_FILTERS);
                setCompare("yoy");
                setMonth(null);
              }}
              className="min-h-10 rounded-[10px] border border-[#D1D5DB] bg-white px-4 text-sm font-semibold text-[#111827]"
            >
              ล้างตัวกรอง
            </button>
          )}
          {(filters.area || filters.contract) && (
            <p className="basis-full text-xs text-[#4B5563]">
              ตัวกรองพื้นที่และสัญญาใช้ค่าที่ DMF ระบุในแต่ละเดือน · ก่อนปี 2565 แหล่งส่วนใหญ่ไม่ได้ระบุ จึงไม่อยู่ในผลกรอง
            </p>
          )}
        </div>
      </div>
      {!ready && (
        <div role="status" className="mx-auto flex max-w-[1440px] items-center gap-2 px-6 py-10 text-[15px] text-[#4B5563]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {page === "svp" ? "กำลังโหลดข้อมูลขายเทียบผลิต…" : `กำลังโหลดข้อมูลยอดขายรายแหล่ง ${years.length} ปีล่าสุด (${years[years.length - 1]}–${years[0]})…`}
        </div>
      )}
      {ready && pageEmpty && (
        <p role="status" className="mx-auto max-w-[1440px] px-6 py-10 text-[15px] text-[#4B5563]">
          ไม่มียอดขายตามตัวกรองนี้ ลองเปลี่ยนผลิตภัณฑ์ พื้นที่ หรือประเภทสัญญา
        </p>
      )}
      {ready && monthEmpty && selected !== null && (
        <p role="status" className="mx-auto max-w-[1440px] px-6 py-10 text-[15px] text-[#4B5563]">
          ไม่มียอดขายตามตัวกรองนี้ในเดือน{TH_MONTHS[(selected % 100) - 1]} {Math.floor(selected / 100)} ลองเลือกเดือนอื่นหรือเปลี่ยนตัวกรอง
        </p>
      )}
      {page === "svp" && svpFile.error && (
        <p role="status" className="mx-auto max-w-[1440px] px-6 py-10 text-[15px] text-[#92400E]">
          โหลดไฟล์ขายเทียบผลิตไม่ได้ ลองโหลดหน้านี้ใหม่อีกครั้ง
        </p>
      )}
      {page === "exp" && expFile.error && (
        <p role="status" className="mx-auto max-w-[1440px] px-6 pt-4 text-sm text-[#92400E]">
          โหลดไฟล์สรุปการส่งออกรายปีไม่ได้ ส่วน &quot;ส่งออกเป็นสัดส่วนเท่าไรรายปี&quot; จึงว่าง
        </p>
      )}
      {page === "ytd" && annualError && (
        <p role="status" className="mx-auto max-w-[1440px] px-6 pt-4 text-sm text-[#92400E]">
          โหลดไฟล์มูลค่ารายแหล่งรายปีไม่ได้ ส่วน &quot;การพึ่งพาแหล่งใหญ่&quot; จึงแสดงเฉพาะ {years.length} ปีล่าสุด
        </p>
      )}
      <div ref={host} className="sa-root" />
    </div>
  );
}
