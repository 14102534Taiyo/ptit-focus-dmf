"use client";

import React, { useState } from "react";
import { ProductionRecord } from "@/types/hydrocarbon";
import { FieldGroupRow } from "@/lib/field-tracker";
import { FangAdminView } from "@/components/FangAdminView";
import { MappingEditorView } from "@/components/MappingEditorView";
import { OperatorsAdminView } from "@/components/OperatorsAdminView";
import { ProductionUploadAdminView } from "@/components/ProductionUploadAdminView";
import { DmfRevisionsView } from "@/components/DmfRevisionsView";

interface AdminViewProps {
  mappingRows: FieldGroupRow[];
  records: ProductionRecord[];
  latestYear: number;
  /** Production records before any operator history is applied, all loaded years */
  rawRecords: ProductionRecord[];
  availableYears: number[];
  loadedYears: Set<number>;
  ensureYears?: (years: number[]) => void;
}

const SECTIONS = [
  { id: "fang", label: "ข้อมูลฝาง" },
  { id: "upload", label: "อัปโหลดข้อมูลการผลิต (CSV)" },
  { id: "revisions", label: "DMF แก้ไขย้อนหลัง" },
  { id: "operators", label: "ผู้ดำเนินการ (ตามแหล่ง/ช่วงเวลา)" },
  { id: "mapping", label: "กลุ่มแหล่งผลิต (Mapping)" },
] as const;

/** One place for everything an administrator maintains. */
export function AdminView({ mappingRows, records, latestYear, rawRecords, availableYears, loadedYears, ensureYears }: AdminViewProps) {
  const [section, setSection] = useState<(typeof SECTIONS)[number]["id"]>("fang");
  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="เมนูผู้ดูแลระบบ" className="inline-flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={section === s.id}
            onClick={() => setSection(s.id)}
            className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${section === s.id ? "bg-white text-sky-800 shadow-sm dark:bg-slate-800 dark:text-sky-200" : "text-slate-600 hover:text-slate-900 dark:text-slate-300"}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      {section === "fang" && <FangAdminView records={records} latestYear={latestYear} />}
      {section === "upload" && (
        <ProductionUploadAdminView rawRecords={rawRecords} availableYears={availableYears} loadedYears={loadedYears} ensureYears={ensureYears} />
      )}
      {section === "revisions" && <DmfRevisionsView />}
      {section === "operators" && (
        <OperatorsAdminView rawRecords={rawRecords} availableYears={availableYears} loadedYears={loadedYears} ensureYears={ensureYears} />
      )}
      {section === "mapping" && <MappingEditorView rows={mappingRows} />}
    </div>
  );
}
