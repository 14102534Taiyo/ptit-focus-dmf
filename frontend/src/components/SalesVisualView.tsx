"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { SalesRecord } from "@/types/hydrocarbon";
import { MONTHS_EN, SummaryMonth, fieldMonthRows, fieldYearRows, longMonth } from "@/lib/sales-executive";
import { downloadAnnualSalesExcel, downloadMonthlySalesExcel } from "@/lib/sales-executive-excel";
import { buildVisualFields } from "@/lib/sales-visual-data";
import * as monthly from "@/components/sales-visual/monthly";
import * as annual from "@/components/sales-visual/annual";

/**
 * Executive Sales page, visual edition. The monthly and annual views follow the approved mockups
 * (reports/mockup_v1/Sales_monthly_visual_sample.html and Sales_annual_visual_sample.html); their drawing
 * code lives in components/sales-visual and is fed here with the site's own data (LPG left out).
 */

interface Props {
  records: SalesRecord[];
  summary: SummaryMonth[];
  /** years_index.json → sales: months available per year */
  monthsIndex: Record<string, number[]>;
  ensureYears: (years: number[]) => Promise<void> | void;
}

/** Years of field-level data the page loads: enough for the 24-month charts and the field trend list. */
const FIELD_YEARS = 5;

export function SalesVisualView({ records, summary, monthsIndex, ensureYears }: Props) {
  const [mode, setMode] = useState<"month" | "year">("month");
  const [busy, setBusy] = useState(false);
  const selection = useRef<{ month?: number; year?: number }>({});
  const host = useRef<HTMLDivElement>(null);

  const years = useMemo(
    () => Object.keys(monthsIndex).map(Number).filter(Number.isFinite).sort((a, b) => b - a).slice(0, FIELD_YEARS),
    [monthsIndex],
  );
  useEffect(() => {
    ensureYears(years);
  }, [years, ensureYears]);
  const loaded = useMemo(() => {
    const have = new Set(records.map((r) => Number(r.ปี)));
    return years.every((y) => have.has(y));
  }, [records, years]);
  const fields = useMemo(() => (loaded ? buildVisualFields(records.filter((r) => years.includes(Number(r.ปี)))) : []), [loaded, records, years]);

  useEffect(() => {
    const root = host.current;
    if (!root || !loaded) return;
    const view = mode === "month" ? monthly : annual;
    root.innerHTML = `<style>${view.css}</style>${view.html}`;
    const data: Record<string, unknown> = {
      summary,
      fields,
      initial: mode === "month" ? selection.current.month : selection.current.year,
      onSelect: (v: number) => {
        if (mode === "month") selection.current.month = v;
        else selection.current.year = v;
      },
    };
    view.run(data);
    const redraw = data.redraw as (() => void) | undefined;
    let timer = 0;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => redraw?.(), 150);
    };
    window.addEventListener("resize", onResize);

    // The mockup's own "Download Excel" button gets the existing PTIT-format export
    const button = root.querySelector<HTMLButtonElement>("#svExcel");
    if (button) {
      button.onclick = async () => {
        setBusy(true);
        try {
          if (mode === "month") {
            const stamp = Number((root.querySelector("#mo") as HTMLSelectElement)?.value);
            const y = Math.floor(stamp / 100);
            const m = stamp % 100;
            const tag = `${MONTHS_EN[m - 1]}${String(y - 543).slice(2)}`;
            await downloadMonthlySalesExcel(fieldMonthRows(records, y, m), `Sale_${tag}`, `Sale ${MONTHS_EN[m - 1]} ${y - 543} (${longMonth(y, m)})`, `PTIT_Sale_${tag}.xlsx`);
          } else {
            const y = Number((root.querySelector("#yr") as HTMLSelectElement)?.value);
            await downloadAnnualSalesExcel(fieldYearRows(records, y), y, `PTIT_Sale_Volume_${y - 543}.xlsx`);
          }
        } finally {
          setBusy(false);
        }
      };
    }
    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(timer);
    };
  }, [mode, loaded, fields, summary, records]);

  return (
    <div className="-mx-4 bg-[#F4F5F7] sm:-mx-6 lg:-mx-8">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-3 px-6 pt-6">
        <div role="group" aria-label="มุมมอง" className="inline-flex rounded-[10px] border border-[#D1D5DB] bg-white p-[3px]">
          {(["month", "year"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`min-h-10 rounded-lg px-4 font-semibold ${mode === m ? "bg-[#111827] text-white" : "text-[#374151]"}`}
            >
              {m === "month" ? "รายเดือน" : "รายปี"}
            </button>
          ))}
        </div>
        {busy && (
          <span className="flex items-center gap-2 text-sm text-[#4B5563]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> กำลังสร้างไฟล์ Excel…
          </span>
        )}
      </div>
      {!loaded && (
        <div role="status" className="mx-auto flex max-w-[1280px] items-center gap-2 px-6 py-10 text-[15px] text-[#4B5563]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          กำลังโหลดข้อมูลยอดขายรายแหล่ง {years.length} ปีล่าสุด ({years[years.length - 1]}–{years[0]})…
        </div>
      )}
      <div ref={host} className="sv-root" />
    </div>
  );
}
