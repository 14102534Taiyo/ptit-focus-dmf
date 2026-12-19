"use client";

import React, { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { Header, SideDock } from "@/components/Header";
import { ProductionReportView } from "@/components/ProductionReportView";
import type { SalesViewMode } from "@/components/SalesTab";

// Production is the first tab; every other tab (and the sales data) is split into
// its own chunk so the first load only carries what the first screen shows
// (Modern Web Guidance "performance": code-splitting with dynamic imports).
const TabLoading = () => (
  <p role="status" className="min-h-[60vh] pt-10 text-sm text-slate-500 dark:text-slate-400">
    กำลังโหลด…
  </p>
);
const loadSales = () => import("@/components/SalesTab");
const loadStudio = () => import("@/components/AnalystStudioView");
const loadTracker = () => import("@/components/FieldTrackerView");
const loadAdmin = () => import("@/components/AdminView");
const loadConcessions = () => import("@/components/ConcessionsView");
const loadConverter = () => import("@/components/PetroleumUnitConverter");
const loadSystem = () => import("@/components/SystemStatusView");
const SalesTab = dynamic(loadSales, { loading: TabLoading });
const AnalystStudioView = dynamic(() => loadStudio().then((m) => m.AnalystStudioView), { loading: TabLoading });
const FieldTrackerView = dynamic(() => loadTracker().then((m) => m.FieldTrackerView), { loading: TabLoading });
const AdminView = dynamic(() => loadAdmin().then((m) => m.AdminView), { loading: TabLoading });
const ConcessionsView = dynamic(() => loadConcessions().then((m) => m.ConcessionsView), { loading: TabLoading });
const PetroleumUnitConverter = dynamic(() => loadConverter().then((m) => m.PetroleumUnitConverter), { loading: TabLoading });
const SystemStatusView = dynamic(() => loadSystem().then((m) => m.SystemStatusView), { loading: TabLoading });

// Import pre-aggregated JSON datasets
import prodDataRaw from "../../public/data/production_master.json";
import manifestRaw from "../../public/data/sync_manifest.json";
import yearsIndexRaw from "../../public/data/years_index.json";
import fieldGroupsRaw from "../../public/data/field_groups.json";
import { FieldGroupRow } from "@/lib/field-tracker";
import {
  ProductionMasterData,
  ProductionRecord,
  SyncManifest,
} from "@/types/hydrocarbon";
import { YearsIndex, useYearRecords, yearsFromIndex } from "@/lib/year-data";
import { toCalendarDayRates } from "@/lib/producing-days";
import { applyOperatorChanges } from "@/lib/operator-changes";

const prodBase = prodDataRaw as unknown as ProductionMasterData;
const manifest = manifestRaw as unknown as SyncManifest;
const yearsIndex = yearsIndexRaw as unknown as YearsIndex;
const fieldGroups = fieldGroupsRaw as unknown as { generated?: string; rows: FieldGroupRow[] };
const productionYears = yearsFromIndex(yearsIndex, "production");

export default function Home() {
  const [activeTab, setActiveTab] = useState<string>("production");
  const [unitMode, setUnitMode] = useState<"rate" | "boed">("rate");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [salesView, setSalesView] = useState<SalesViewMode>("executive");
  const [menuOpen, setMenuOpen] = useState(false);

  // A shared "my groups" link lands straight on the field tracker
  useEffect(() => {
    if (window.location.hash.includes("groups=")) setActiveTab("tracker");
    // A shared analysis link lands on the analyst studio
    if (window.location.hash.includes("studio=")) setActiveTab("studio");
  }, []);

  // Once the first screen is up and the browser is idle, fetch the other tabs'
  // chunks in the background so switching tabs stays instant
  useEffect(() => {
    const prefetch = () => {
      for (const load of [loadSales, loadStudio, loadTracker, loadConcessions, loadConverter, loadSystem, loadAdmin]) {
        load().catch(() => {});
      }
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(prefetch, 2000);
    return () => clearTimeout(id);
  }, []);

  // Latest year ships in the bundle; older years are fetched when selected
  const prodYears = useYearRecords<ProductionRecord>("production", prodBase.flat_records);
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
          <SalesTab yearsIndex={yearsIndex} salesView={salesView} setSalesView={setSalesView} />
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
