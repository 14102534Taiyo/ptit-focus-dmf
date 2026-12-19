"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { SalesRecord } from "@/types/hydrocarbon";
import { SummaryMonth } from "@/lib/sales-executive";
import {
  ANALYST_YEARS,
  AnalystFilters,
  FieldAnnualData,
  NO_FILTERS,
  PRODUCT_NAMES,
  buildAnalystData,
} from "@/lib/sales-analyst-data";
import * as fieldPage from "@/components/sales-analyst/field";
import * as whyPage from "@/components/sales-analyst/why";
import * as ytdPage from "@/components/sales-analyst/ytd";

/**
 * Sales analysis tab: field data, why the value changed, and full year / royalty / concentration.
 * The three pages follow the approved mockups in reports/ (Sales_field_data_tab_mockup.html,
 * Sales_why_value_changed_mockup.html, Sales_ytd_royalty_concentration_mockup.html); their drawing
 * code lives in components/sales-analyst and is fed here with the site's own data (LPG left out).
 *
 * One slicer bar drives all three pages (agreed with the Gemini review, reports/AI_HANDOFF.md 2a):
 * month, compare span, product, area and contract. Operator stays in each table's search box.
 */

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

const PAGES = [
  ["field", "ข้อมูลรายแหล่ง", fieldPage],
  ["why", "ทำไมมูลค่าเปลี่ยน", whyPage],
  ["ytd", "ทั้งปี · ค่าภาคหลวง · การพึ่งพาแหล่งใหญ่", ytdPage],
] as const;
type PageKey = (typeof PAGES)[number][0];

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

const selectCls = "min-h-10 rounded-[10px] border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827]";

export function SalesAnalystView({ records, summary, monthsIndex, ensureYears }: Props) {
  const [page, setPage] = useState<PageKey>("field");
  const [annual, setAnnual] = useState<FieldAnnualData | null>(null);
  const [annualError, setAnnualError] = useState(false);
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
  useEffect(() => {
    let live = true;
    fetch(`${BASE_PATH}/data/sales_field_annual.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: FieldAnnualData) => live && setAnnual(d))
      .catch(() => live && setAnnualError(true));
    return () => {
      live = false;
    };
  }, []);

  const loaded = useMemo(() => {
    const have = new Set(records.map((r) => Number(r.ปี)));
    return years.length > 0 && years.every((y) => have.has(y));
  }, [records, years]);
  // The concentration page needs the annual file; the other two can draw without it
  const ready = loaded && (page !== "ytd" || annual !== null || annualError);
  // Only the concentration page uses the annual file, so its arrival doesn't redraw the other pages
  const annualForPage = page === "ytd" ? annual : null;
  const data = useMemo(
    () => (loaded ? buildAnalystData(records, summary, annualForPage, Math.min(...years), filters) : null),
    [loaded, records, summary, annualForPage, years, filters],
  );

  // The field and why pages describe the selected month itself; the full-year page handles its own empty sections
  const monthEmpty = !!data && !data.empty && page !== "ytd" && !data[page].rows.some((r) => r[2] === selected);

  useEffect(() => {
    const root = host.current;
    if (!root) return;
    if (!ready || !data || data.empty || monthEmpty) {
      root.innerHTML = "";
      return;
    }
    const view = PAGES.find(([k]) => k === page)![2];
    const listeners = new AbortController();
    root.innerHTML = `<style>${view.css}</style>${view.html}`;
    view.run({ ...data[page], month: selected, compare, signal: listeners.signal });
    return () => {
      listeners.abort();
      // The field card is a modal dialog; close it before the page is replaced
      root.querySelector<HTMLDialogElement>("dialog[open]")?.close();
      root.querySelectorAll<HTMLElement>(".tip").forEach((t) => (t.style.display = "none"));
    };
  }, [page, ready, data, monthEmpty, selected, compare]);

  const filtered = filters.product !== "all" || filters.area !== "" || filters.contract !== "";
  const changed = filtered || compare !== "yoy" || (month !== null && month !== latest);
  const compareOff = page === "field";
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
              {compareOff && <span className="font-normal"> · หน้านี้แสดงตัวเลขจริง ไม่มีการเปรียบเทียบ</span>}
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
            ผลิตภัณฑ์
            <select
              className={selectCls}
              value={String(filters.product)}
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
            ประเภทสัญญา
            <select className={selectCls} value={filters.contract} onChange={(e) => set({ contract: e.target.value })}>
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
          กำลังโหลดข้อมูลยอดขายรายแหล่ง {years.length} ปีล่าสุด ({years[years.length - 1]}–{years[0]})…
        </div>
      )}
      {ready && data?.empty && (
        <p role="status" className="mx-auto max-w-[1440px] px-6 py-10 text-[15px] text-[#4B5563]">
          ไม่มียอดขายตามตัวกรองนี้ ลองเปลี่ยนผลิตภัณฑ์ พื้นที่ หรือประเภทสัญญา
        </p>
      )}
      {ready && monthEmpty && selected !== null && (
        <p role="status" className="mx-auto max-w-[1440px] px-6 py-10 text-[15px] text-[#4B5563]">
          ไม่มียอดขายตามตัวกรองนี้ในเดือน{TH_MONTHS[(selected % 100) - 1]} {Math.floor(selected / 100)} ลองเลือกเดือนอื่นหรือเปลี่ยนตัวกรอง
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
