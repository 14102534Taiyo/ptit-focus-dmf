"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { SalesRecord } from "@/types/hydrocarbon";
import { SummaryMonth } from "@/lib/sales-executive";
import { ANALYST_YEARS, FieldAnnualData, buildAnalystData } from "@/lib/sales-analyst-data";
import * as fieldPage from "@/components/sales-analyst/field";
import * as whyPage from "@/components/sales-analyst/why";
import * as ytdPage from "@/components/sales-analyst/ytd";

/**
 * Sales analysis tab: field data, why the value changed, and full year / royalty / concentration.
 * The three pages follow the approved mockups in reports/ (Sales_field_data_tab_mockup.html,
 * Sales_why_value_changed_mockup.html, Sales_ytd_royalty_concentration_mockup.html); their drawing
 * code lives in components/sales-analyst and is fed here with the site's own data (LPG left out).
 */

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

const PAGES = [
  ["field", "ข้อมูลรายแหล่ง", fieldPage],
  ["why", "ทำไมมูลค่าเปลี่ยน", whyPage],
  ["ytd", "ทั้งปี · ค่าภาคหลวง · การพึ่งพาแหล่งใหญ่", ytdPage],
] as const;
type PageKey = (typeof PAGES)[number][0];

interface Props {
  records: SalesRecord[];
  summary: SummaryMonth[];
  /** years_index.json → sales: months available per year */
  monthsIndex: Record<string, number[]>;
  ensureYears: (years: number[]) => Promise<void> | void;
}

export function SalesAnalystView({ records, summary, monthsIndex, ensureYears }: Props) {
  const [page, setPage] = useState<PageKey>("field");
  const [annual, setAnnual] = useState<FieldAnnualData | null>(null);
  const [annualError, setAnnualError] = useState(false);
  const host = useRef<HTMLDivElement>(null);

  const years = useMemo(
    () => Object.keys(monthsIndex).map(Number).filter(Number.isFinite).sort((a, b) => b - a).slice(0, ANALYST_YEARS),
    [monthsIndex],
  );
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
    () => (loaded ? buildAnalystData(records, summary, annualForPage, Math.min(...years)) : null),
    [loaded, records, summary, annualForPage, years],
  );

  useEffect(() => {
    const root = host.current;
    if (!root || !ready || !data) return;
    const view = PAGES.find(([k]) => k === page)![2];
    root.innerHTML = `<style>${view.css}</style>${view.html}`;
    view.run(data[page]);
    return () => {
      // The field card is a modal dialog; close it before the page is replaced
      root.querySelector<HTMLDialogElement>("dialog[open]")?.close();
      root.querySelectorAll<HTMLElement>(".tip").forEach((t) => (t.style.display = "none"));
    };
  }, [page, ready, data]);

  return (
    <div className="-mx-4 bg-[#F4F5F7] sm:-mx-6 lg:-mx-8">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-6 pt-6">
        <div role="group" aria-label="หน้าวิเคราะห์" className="inline-flex flex-wrap rounded-[10px] border border-[#D1D5DB] bg-white p-[3px]">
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
      </div>
      {!ready && (
        <div role="status" className="mx-auto flex max-w-[1440px] items-center gap-2 px-6 py-10 text-[15px] text-[#4B5563]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          กำลังโหลดข้อมูลยอดขายรายแหล่ง {years.length} ปีล่าสุด ({years[years.length - 1]}–{years[0]})…
        </div>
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
