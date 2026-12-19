"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Header, SideDock } from "@/components/Header";
import { ProductionReportView } from "@/components/ProductionReportView";
import { SalesRoyaltyView } from "@/components/SalesRoyaltyView";
import { SalesVisualView } from "@/components/SalesVisualView";
import { PetroleumUnitConverter } from "@/components/PetroleumUnitConverter";
import { SystemStatusView } from "@/components/SystemStatusView";
import { FieldTrackerView } from "@/components/FieldTrackerView";
import { AdminView } from "@/components/AdminView";
import { AnalystStudioView } from "@/components/AnalystStudioView";
import { ConcessionsView } from "@/components/ConcessionsView";

// Import pre-aggregated JSON datasets
import prodDataRaw from "../../public/data/production_master.json";
import salesDataRaw from "../../public/data/sales_master.json";
import manifestRaw from "../../public/data/sync_manifest.json";
import yearsIndexRaw from "../../public/data/years_index.json";
import fieldGroupsRaw from "../../public/data/field_groups.json";
import exportSummaryRaw from "../../public/data/sales_export_summary.json";
import salesSummaryRaw from "../../public/data/sales_summary.json";
import { SalesSummaryData } from "@/lib/sales-executive";
import { ExportSummaryData } from "@/lib/sales-export";
import { FieldGroupRow } from "@/lib/field-tracker";
import {
  ProductionMasterData,
  ProductionRecord,
  SalesMasterData,
  SalesRecord,
  SyncManifest,
} from "@/types/hydrocarbon";
import { YearsIndex, useYearRecords, yearsFromIndex } from "@/lib/year-data";
import { toCalendarDayRates } from "@/lib/producing-days";
import { applyOperatorChanges, applySalesOperatorChanges } from "@/lib/operator-changes";

const prodBase = prodDataRaw as unknown as ProductionMasterData;
const salesBase = salesDataRaw as unknown as SalesMasterData;
const exportSummary = exportSummaryRaw as unknown as ExportSummaryData;
const salesSummary = salesSummaryRaw as unknown as SalesSummaryData;
const manifest = manifestRaw as unknown as SyncManifest;
const yearsIndex = yearsIndexRaw as unknown as YearsIndex;
const fieldGroups = fieldGroupsRaw as unknown as { generated?: string; rows: FieldGroupRow[] };
const productionYears = yearsFromIndex(yearsIndex, "production");
const salesYears = yearsFromIndex(yearsIndex, "sales");

export default function Home() {
  const [activeTab, setActiveTab] = useState<string>("production");
  const [unitMode, setUnitMode] = useState<"rate" | "boed">("rate");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [salesView, setSalesView] = useState<"executive" | "detail">("executive");
  const [menuOpen, setMenuOpen] = useState(false);

  // A shared "my groups" link lands straight on the field tracker
  useEffect(() => {
    if (window.location.hash.includes("groups=")) setActiveTab("tracker");
    // A shared analysis link lands on the analyst studio
    if (window.location.hash.includes("studio=")) setActiveTab("studio");
  }, []);

  // Latest year ships in the bundle; older years are fetched when selected
  const prodYears = useYearRecords<ProductionRecord>("production", prodBase.flat_records);
  const saleYears = useYearRecords<SalesRecord>("sales", salesBase.flat_records);
  // Every production view reads these: partial-month rows are weighted by their producing days
  // Past months also carry the operator of that time (see operator_changes.json)
  const prodRecords = useMemo(
    () => applyOperatorChanges(toCalendarDayRates(prodYears.records)),
    [prodYears.records],
  );
  const prodData = useMemo(
    () => ({ ...prodBase, flat_records: prodRecords }),
    [prodRecords],
  );
  const salesData = useMemo(
    () => ({ ...salesBase, flat_records: applySalesOperatorChanges(saleYears.records) }),
    [saleYears.records],
  );

  // Sync theme with HTML document class
  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100 pb-16 md:pl-16 print:pl-0">
      {/* Skip link: first Tab stop, jumps past the dock and header */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-3 focus:text-sm focus:font-bold focus:text-white focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-sky-500"
      >
        ข้ามไปเนื้อหาหลัก
      </a>
      {/* Main menu: left dock (icons; expands to labels) */}
      <SideDock activeTab={activeTab} setActiveTab={setActiveTab} mobileOpen={menuOpen} setMobileOpen={setMenuOpen} />
      {/* Global Executive Navigation Header */}
      <Header
        onOpenMenu={() => setMenuOpen(true)}
        menuOpen={menuOpen}
        manifest={manifest}
        latestProductionYearBE={prodData.kpis.reporting_year_be}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        unitMode={unitMode}
        setUnitMode={setUnitMode}
        theme={theme}
        setTheme={setTheme}
      />

      <main id="main-content" tabIndex={-1} className="w-full px-4 sm:px-6 lg:px-8 focus:outline-none">
        {/* Tab 1: Production Intelligence */}
        {activeTab === "production" && (
          <ProductionReportView
            data={prodData}
            unitMode={unitMode}
            availableYears={productionYears}
            onYearSelected={prodYears.ensureYear}
            ensureYears={prodYears.ensureYears}
            loadingYear={prodYears.loadingYear}
            errorYear={prodYears.errorYear}
          />
        )}

        {/* Analyst studio: pick fields, group them, monthly / annual pivots */}
        {activeTab === "studio" && (
          <AnalystStudioView
            records={prodRecords}
            monthsIndex={yearsIndex.production}
            ensureYears={prodYears.ensureYears}
            loadedYears={prodYears.loadedYears}
            pendingCount={prodYears.pendingCount}
            theme={theme}
            mappingRows={fieldGroups.rows}
          />
        )}

        {/* Multi-year field tracker */}
        {activeTab === "tracker" && (
          <FieldTrackerView
            records={prodRecords}
            monthsIndex={yearsIndex.production}
            ensureYears={prodYears.ensureYears}
            loadedYears={prodYears.loadedYears}
            pendingCount={prodYears.pendingCount}
            theme={theme}
            mappingRows={fieldGroups.rows}
            mappingGenerated={fieldGroups.generated}
          />
        )}

        {/* Official field mapping editor (admins, commits to GitHub) */}
        {activeTab === "admin" && (
          <AdminView
            mappingRows={fieldGroups.rows}
            records={prodRecords}
            latestYear={prodData.kpis.reporting_year_be}
            rawRecords={prodYears.records}
            availableYears={productionYears}
            loadedYears={prodYears.loadedYears}
            ensureYears={prodYears.ensureYears}
          />
        )}

        {/* Concession holders and operators (DMF rights-holder list) */}
        {activeTab === "concessions" && <ConcessionsView records={prodBase.flat_records} />}

        {/* Tab 2: Sales & Royalty Intelligence */}
        {activeTab === "sales" && (
          <div className="space-y-5 pt-6">
            <div role="tablist" aria-label="รูปแบบหน้า Sales" className="flex flex-wrap gap-2">
              {([
                ["executive", "สรุปสำหรับผู้บริหาร (หน่วย PTIT)"],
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
        )}

        {/* Tab 3: Petroleum Unit Converter Hub */}
        {activeTab === "converter" && (
          <PetroleumUnitConverter />
        )}

        {/* Tab 4: System Health & GitHub Actions ETL */}
        {activeTab === "system" && (
          <SystemStatusView manifest={manifest} />
        )}
      </main>

      {/* Sovereign Executive Footer */}
      <footer className="mx-4 lg:mx-8 px-0 sm:px-6 lg:px-8 mt-16 pt-8 border-t border-slate-200/80 dark:border-slate-800/80 text-center text-xs text-slate-500 dark:text-slate-400 no-print">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <div className="w-5 h-5 rounded-md bg-sky-600 text-white font-extrabold flex items-center justify-center text-[10px]">
              P
            </div>
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              สถาบันปิโตรเลียมแห่งประเทศไทย (Petroleum Institute of Thailand)
            </span>
          </div>
          <div>
            PTIT Focus Statistics • Sovereign Hydrocarbon Intelligence Platform v2.0
          </div>
        </div>
      </footer>
    </div>
  );
}
