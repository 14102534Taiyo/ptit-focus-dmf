"use client";

import React, { useMemo } from "react";
import { SalesRoyaltyView } from "@/components/SalesRoyaltyView";
import { SalesVisualView } from "@/components/SalesVisualView";
import { SalesAnalystView } from "@/components/SalesAnalystView";
import { SalesReportView } from "@/components/SalesReportView";
// Sales data lives in this chunk, not in the first-load bundle: page.tsx loads
// this component with next/dynamic (Modern Web Guidance "performance": code-splitting)
import salesDataRaw from "../../public/data/sales_master.json";
import exportSummaryRaw from "../../public/data/sales_export_summary.json";
import salesSummaryRaw from "../../public/data/sales_summary.json";
import { SalesSummaryData } from "@/lib/sales-executive";
import { ExportSummaryData } from "@/lib/sales-export";
import { SalesMasterData, SalesRecord } from "@/types/hydrocarbon";
import { YearsIndex, useYearRecords, yearsFromIndex } from "@/lib/year-data";
import { applySalesOperatorChanges } from "@/lib/operator-changes";

const salesBase = salesDataRaw as unknown as SalesMasterData;
const exportSummary = exportSummaryRaw as unknown as ExportSummaryData;
const salesSummary = salesSummaryRaw as unknown as SalesSummaryData;

export type SalesViewMode = "executive" | "analyst" | "report" | "detail";

export default function SalesTab({
  yearsIndex,
  salesView,
  setSalesView,
}: {
  yearsIndex: YearsIndex;
  salesView: SalesViewMode;
  setSalesView: (view: SalesViewMode) => void;
}) {
  const salesYears = useMemo(() => yearsFromIndex(yearsIndex, "sales"), [yearsIndex]);
  // Latest year ships in this chunk; older years are fetched when selected
  const saleYears = useYearRecords<SalesRecord>("sales", salesBase.flat_records);
  const salesData = useMemo(
    () => ({ ...salesBase, flat_records: applySalesOperatorChanges(saleYears.records) }),
    [saleYears.records],
  );

  return (
    <div className="space-y-5 pt-6">
      <div role="tablist" aria-label="รูปแบบหน้า Sales" className="flex flex-wrap gap-2">
        {([
          ["executive", "สรุปสำหรับผู้บริหาร (หน่วย PTIT)"],
          ["analyst", "ข้อมูลรายแหล่งและการวิเคราะห์"],
          ["report", "ส่งออกรายงาน"],
          ["detail", "ตารางข้อมูลละเอียด"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={salesView === key}
            onClick={() => setSalesView(key)}
            className={`min-h-11 rounded-lg px-4 text-sm font-bold ${
              salesView === key
                ? "bg-sky-700 text-white"
                : "border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {salesView === "executive" ? (
        <SalesVisualView
          records={salesData.flat_records}
          summary={salesSummary.months}
          monthsIndex={yearsIndex.sales}
          ensureYears={saleYears.ensureYears}
        />
      ) : salesView === "analyst" ? (
        <SalesAnalystView
          records={salesData.flat_records}
          summary={salesSummary.months}
          monthsIndex={yearsIndex.sales}
          ensureYears={saleYears.ensureYears}
        />
      ) : salesView === "report" ? (
        <SalesReportView
          records={salesData.flat_records}
          monthsIndex={yearsIndex.sales}
          ensureYears={saleYears.ensureYears}
        />
      ) : (
        <SalesRoyaltyView
          salesData={salesData}
          availableYears={salesYears}
          onYearSelected={saleYears.ensureYear}
          loadingYear={saleYears.loadingYear}
          errorYear={saleYears.errorYear}
          exportYears={exportSummary.years}
        />
      )}
    </div>
  );
}
