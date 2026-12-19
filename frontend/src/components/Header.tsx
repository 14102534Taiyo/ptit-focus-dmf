"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ShieldCheck, Printer, RefreshCw, Layers, Database, LineChart, GitMerge, TableProperties, Landmark, Menu, X, PanelLeftOpen, PanelLeftClose } from "lucide-react";
import { SyncManifest } from "@/types/hydrocarbon";

interface HeaderProps {
  manifest?: SyncManifest | null;
  latestProductionYearBE: number;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  unitMode: "rate" | "boed";
  setUnitMode: (mode: "rate" | "boed") => void;
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
}

/** Tabs whose content reads the MMSCFD/BPD ↔ BOED unit switch */
const UNIT_TABS = ["production"];

export const NAV_TABS = [
  { id: "production", label: "สถิติการผลิตในประเทศ (Production)", icon: Layers },
  { id: "studio", label: "ห้องวิเคราะห์ (จัดกลุ่มเอง)", icon: TableProperties },
  { id: "tracker", label: "ติดตามรายแหล่ง (Field Tracker)", icon: LineChart },
  { id: "concessions", label: "สัมปทานและผู้ดำเนินการ", icon: Landmark },
  { id: "sales", label: "ยอดจำหน่ายและค่าภาคหลวง (Sales & Royalty)", icon: Database },
  { id: "converter", label: "แปลงหน่วยพลังงานมาตรฐาน PTIT", icon: RefreshCw },
  { id: "system", label: "ระบบ Auto-Sync (GitHub Actions ETL)", icon: ShieldCheck },
  { id: "admin", label: "ผู้ดูแลระบบ (ข้อมูลฝาง · Mapping)", icon: GitMerge },
];

interface DockProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  /** Phone drawer state (the dock itself is always visible from md up) */
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

function MenuButtons({ activeTab, onPick, wide }: { activeTab: string; onPick: (id: string) => void; wide: boolean }) {
  return (
    <ul className="flex flex-col gap-1">
      {NAV_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <li key={tab.id}>
            <button
              type="button"
              title={wide ? undefined : tab.label}
              aria-label={wide ? undefined : tab.label}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onPick(tab.id)}
              className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-semibold leading-tight transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500 motion-reduce:transition-none ${
                isActive ? "bg-sky-600 text-white shadow-sm shadow-sky-600/30" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900"
              }`}
            >
              <Icon className={`h-5 w-5 shrink-0 ${isActive ? "text-white" : "text-slate-500"}`} aria-hidden />
              {wide && <span>{tab.label}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const Logo = () => (
  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-indigo-900 text-[11px] font-black tracking-wider text-white shadow-md shadow-sky-600/25" aria-hidden>
    PTIT
  </div>
);

/**
 * Phone menu: a modal <dialog> drawer, following Modern Web Guidance "navigation-drawer".
 * The sheet sits in a horizontal scroll-snap container (open stop / closed stop), so it can be swiped
 * away natively; an IntersectionObserver is the single source of truth for "closed"; the backdrop fades
 * with a scroll-driven animation (JS fallback). showModal() makes the page inert, traps focus,
 * and returns focus to the menu button on close.
 */
function MobileDrawer({ activeTab, setActiveTab, mobileOpen, setMobileOpen }: DockProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLElement>(null);

  const closeDrawer = useCallback(() => {
    const sc = scroller.current;
    // Slide out; the observer closes the dialog once the sheet has left the viewport
    if (sc) sc.scrollTo({ left: sc.offsetWidth, behavior: "auto" });
  }, []);

  useEffect(() => {
    const d = dialog.current;
    const sc = scroller.current;
    if (!d || !sc || !mobileOpen || d.open) return;
    let cancelled = false;
    (async () => {
      d.showModal();
      if (!CSS.supports("scroll-initial-target", "nearest")) {
        sc.scrollTo({ left: sc.offsetWidth, behavior: "instant" as ScrollBehavior });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
      if (!cancelled) sc.scrollTo({ left: 0, behavior: "auto" });
    })();
    return () => {
      cancelled = true;
    };
  }, [mobileOpen]);

  useEffect(() => {
    const d = dialog.current;
    const sc = scroller.current;
    const sh = sheet.current;
    if (!d || !sc || !sh) return;
    const visible = 1 / window.innerWidth;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry.intersectionRatio < visible && d.open) {
          d.close();
          setMobileOpen(false);
        }
      },
      { root: d, threshold: [visible, 1] },
    );
    observer.observe(sh);
    const onClick = (event: MouseEvent) => {
      if (!sh.contains(event.target as Node)) closeDrawer();
    };
    const onCancel = (event: Event) => {
      if (event.cancelable) {
        event.preventDefault();
        closeDrawer();
      } else setMobileOpen(false);
    };
    d.addEventListener("click", onClick);
    d.addEventListener("cancel", onCancel);
    // Backdrop fade fallback for browsers without scroll-driven animations
    const onScroll = () => d.style.setProperty("--drawer-backdrop", String(Math.max(0, 1 - sc.scrollLeft / (sh.offsetWidth || 1))));
    const fallback = !CSS.supports("animation-timeline: scroll()");
    if (fallback) sc.addEventListener("scroll", onScroll);
    return () => {
      observer.disconnect();
      d.removeEventListener("click", onClick);
      d.removeEventListener("cancel", onCancel);
      if (fallback) sc.removeEventListener("scroll", onScroll);
    };
  }, [closeDrawer, setMobileOpen]);

  return (
    <dialog ref={dialog} id="nav-drawer" className="Drawer no-print md:hidden" aria-label="เมนูหลัก">
      <div ref={scroller} className="Drawer-scroller">
        <nav ref={sheet} className="Drawer-sheet" aria-label="เมนูหลัก">
          <div className="flex h-16 items-center justify-between px-3">
            <Logo />
            <button type="button" autoFocus onClick={closeDrawer} aria-label="ปิดเมนู" className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500 dark:text-slate-300 dark:hover:bg-slate-900">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="overflow-y-auto px-2 py-2">
            <MenuButtons
              activeTab={activeTab}
              wide
              onPick={(id) => {
                setActiveTab(id);
                closeDrawer();
              }}
            />
          </div>
        </nav>
      </div>
    </dialog>
  );
}

/**
 * Main menu as a left dock from md up: icons only by default, labels when expanded (remembered per browser).
 * Below md the dock is hidden and the same menu opens as the phone drawer above.
 */
export function SideDock(props: DockProps) {
  const { activeTab, setActiveTab } = props;
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    try {
      setExpanded(window.localStorage.getItem("ptit-dock-expanded") === "1");
    } catch {}
  }, []);
  const toggle = () => {
    setExpanded((value) => {
      try {
        window.localStorage.setItem("ptit-dock-expanded", value ? "0" : "1");
      } catch {}
      return !value;
    });
  };
  return (
    <>
      <MobileDrawer {...props} />
      <nav
        aria-label="เมนูหลัก"
        className={`no-print fixed inset-y-0 left-0 z-[60] hidden flex-col border-r border-slate-200/80 bg-white/95 backdrop-blur-xl transition-[width] duration-200 motion-reduce:transition-none md:flex dark:border-slate-800/80 dark:bg-slate-950/95 ${
          expanded ? "w-64 shadow-xl" : "w-16"
        }`}
      >
        <div className="flex h-16 items-center px-3">
          <Logo />
        </div>
        <div className="flex-1 overflow-y-auto px-2 py-2">
          <MenuButtons activeTab={activeTab} wide={expanded} onPick={setActiveTab} />
        </div>
        <div className="border-t border-slate-200/80 p-2 dark:border-slate-800/80">
          <button
            type="button"
            onClick={toggle}
            aria-expanded={expanded}
            aria-label={expanded ? "พับเมนู" : "กางเมนู"}
            title={expanded ? "พับเมนู" : "กางเมนู"}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[13px] font-semibold text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500 dark:text-slate-300 dark:hover:bg-slate-900"
          >
            {expanded ? <PanelLeftClose className="h-5 w-5 shrink-0" aria-hidden /> : <PanelLeftOpen className="h-5 w-5 shrink-0" aria-hidden />}
            {expanded && <span>พับเมนู</span>}
          </button>
        </div>
      </nav>
    </>
  );
}

export function Header({
  manifest,
  latestProductionYearBE,
  activeTab,
  unitMode,
  setUnitMode,
  theme,
  setTheme,
  onOpenMenu,
  menuOpen,
}: HeaderProps & { onOpenMenu: () => void; menuOpen: boolean }) {
  const current = NAV_TABS.find((tab) => tab.id === activeTab);
  return (
    <header className="sticky top-0 z-50 glass-panel border-b border-slate-200/80 dark:border-slate-800/80 backdrop-blur-xl bg-white/85 dark:bg-slate-950/85 mb-6 shadow-sm no-print">
      <div className="w-full px-4 sm:px-6 lg:px-8 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand & Masthead */}
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={onOpenMenu} aria-label="เปิดเมนู" aria-expanded={menuOpen} aria-controls="nav-drawer" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 md:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <h1 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Siam Hydrocarbon Intelligence
                </h1>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300/60 dark:border-amber-700/60">
                  PTIT FOCUS 2026
                </span>
              </div>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400 font-medium">
                {current ? current.label : "สถาบันปิโตรเลียมแห่งประเทศไทย • Petroleum Institute of Thailand"}
              </p>
            </div>
          </div>

          {/* Controls & Status Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Live Sync Status Badge */}
            <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-live-pulse shadow-sm shadow-emerald-500/50" />
              <span className="text-slate-700 dark:text-slate-300 font-medium hidden sm:inline">
                DMF Portal:
              </span>
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                {manifest?.latest_production_month
                  ? `${manifest.latest_production_month} ${latestProductionYearBE} (ซิงค์แล้ว)`
                  : "ยังไม่มีข้อมูล"}
              </span>
            </div>

            {/* Unit switcher: only the Production page reads it, so it is shown there only */}
            {UNIT_TABS.includes(activeTab) && (
            <div role="group" aria-label="หน่วยแสดงผล" className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs">
              <button
                type="button"
                aria-pressed={unitMode === "rate"}
                onClick={() => setUnitMode("rate")}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  unitMode === "rate"
                    ? "bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                MMSCFD / BPD
              </button>
              <button
                type="button"
                aria-pressed={unitMode === "boed"}
                onClick={() => setUnitMode("boed")}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  unitMode === "boed"
                    ? "bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                BOED (เทียบเท่าน้ำมัน)
              </button>
            </div>
            )}

            {/* Print A4 Executive Button */}
            <button
              onClick={() => window.print()}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors shadow-sm"
              title="พิมพ์รายงาน A4 Executive Landscape"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">พิมพ์รายงาน (A4)</span>
            </button>

            {/* Dark/Light Toggle */}
            <button
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 text-xs shadow-sm"
              title="สลับโหมด Dark / Light"
            >
              {theme === "light" ? "🌙" : "☀️"}
            </button>
          </div>
        </div>

      </div>
    </header>
  );
}
