import { ProductionRecord } from "@/types/hydrocarbon";
import { THAI_MONTHS, daysInMonth } from "@/lib/reporting";

/**
 * Admin upload of a DMF production month as CSV, laid out like the DMF web table:
 * พื้นที่, แปลง, แหล่ง, ก๊าซ (ล้านลบ.ฟุต/วัน), ก๊าซเทียบเท่า, ก๊าซธรรมชาติเหลว (บาร์เรล/วัน), เหลวเทียบเท่า,
 * น้ำมันดิบ, จำนวนวันที่ผลิต, หมายเหตุ. The ETL (sync_dmf.py apply_production_uploads) uses an upload for a month
 * DMF has not published, or instead of DMF when the admin ticks that month.
 */

export const UPLOAD_DIR = "data/uploads/production";
export const UPLOAD_SETTINGS = "data/uploads/production_settings.json";
export const UPLOAD_LOG = "data/uploads/upload_log.json";
export const UPLOAD_STATUS = "frontend/public/data/upload_status.json";

export const monthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;

export interface UploadRow {
  area: string;
  block: string;
  field: string;
  gas_mmscfd: number;
  gas_boed: number;
  cond_bpd: number;
  cond_boed: number;
  crude_bpd: number;
  days: number;
  notes: string;
}

export interface UploadPayload {
  year: number;
  month: number;
  source_file: string;
  uploaded_at: string;
  uploaded_by: string;
  note?: string;
  rows: UploadRow[];
}

export interface Totals {
  gas_mmscfd: number;
  condensate_bpd: number;
  crude_bpd: number;
  total_boed: number;
}

export interface FieldDifference {
  area: string;
  block: string;
  field: string;
  dmf_boed: number | null;
  upload_boed: number | null;
  issue: "value" | "days" | "only_upload" | "only_dmf";
}

/** One month in upload_status.json, written by the ETL on every run. */
export interface UploadStatusMonth {
  key: string;
  year: number;
  month: number;
  source_file?: string;
  uploaded_at?: string;
  uploaded_by?: string;
  preference: "dmf" | "upload";
  used: "dmf" | "upload";
  dmf_available: boolean;
  upload_rows: number;
  dmf_rows: number;
  upload_totals: Totals;
  dmf_totals: Totals | null;
  differences: FieldDifference[];
  difference_count: number;
  /** DMF changed this month after the upload (see dmf_revisions.json) */
  dmf_revised_after_upload?: { detected_at: string; change_count: number; dmf_updated?: string }[];
}

export const REVISIONS_PATH = "frontend/public/data/dmf_revisions.json";

/** One value DMF changed in a month it had already published. */
export interface RevisionChange {
  area: string;
  block: string;
  field: string;
  change: "value" | "added" | "removed" | "rows";
  column: string;
  days?: number;
  before: number | null;
  after: number | null;
}

/** A month DMF revised, found by the daily sync (latest two years are re-downloaded every run). */
export interface DmfRevision {
  detected_at: string;
  kind: "production";
  key: string;
  year: number;
  month: number;
  dmf_updated?: string;
  source_file?: string;
  change_count: number;
  changes: RevisionChange[];
  total_boed_before: number;
  total_boed_after: number;
}

export interface UploadStatus {
  checked_at: string;
  months: UploadStatusMonth[];
}

export interface UploadLogEntry {
  at: string;
  by: string;
  action: "upload" | "delete" | "use_upload" | "use_dmf";
  key: string;
  file?: string;
  rows?: number;
  total_boed?: number;
  note?: string;
}

/** Excel saves Thai CSV as UTF-8 (with or without BOM) or as Windows-874; try UTF-8 first. */
export function decodeCsv(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-874").decode(buffer);
  }
}

/** RFC 4180 CSV: quoted cells may hold commas, quotes ("") and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const clean = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();
const recordKey = (area: string, block: string, field: string) => `${clean(area)}_${clean(block)}_${clean(field)}`;

const NUMBER_COLUMNS = ["gas_mmscfd", "gas_boed", "cond_bpd", "cond_boed", "crude_bpd", "days"] as const;
const NUMBER_LABELS: Record<(typeof NUMBER_COLUMNS)[number], string> = {
  gas_mmscfd: "ก๊าซ (ล้านลบ.ฟุต/วัน)",
  gas_boed: "ก๊าซเทียบเท่าน้ำมันดิบ",
  cond_bpd: "ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)",
  cond_boed: "ก๊าซธรรมชาติเหลวเทียบเท่าน้ำมันดิบ",
  crude_bpd: "น้ำมันดิบ (บาร์เรล/วัน)",
  days: "จำนวนวันที่ผลิต",
};

export interface ParsedUpload {
  rows: UploadRow[];
  /** Problems that block saving */
  errors: string[];
  /** Things to check before saving */
  warnings: string[];
  /** Month and year written in the file's title line, when found */
  title?: { month: string; year: number };
}

export function parseProductionCsv(text: string, year: number, month: number): ParsedUpload {
  const table = parseCsv(text);
  const errors: string[] = [];
  const warnings: string[] = [];
  const headerIndex = table.findIndex(
    (r) => r.some((c) => clean(c).includes("พื้นที่")) && r.some((c) => clean(c).includes("แปลง")),
  );
  if (headerIndex < 0) {
    return { rows: [], errors: ['ไม่พบหัวตาราง (แถวที่มีคำว่า "พื้นที่" และ "แปลง")'], warnings };
  }
  const header = table[headerIndex].map(clean);
  const areaCol = header.findIndex((c) => c.includes("พื้นที่"));
  const blockCol = header.findIndex((c) => c.includes("แปลง"));
  const fieldCol = header.findIndex((c) => c.includes("แหล่ง"));
  if (fieldCol < 0) errors.push('ไม่พบคอลัมน์ "แหล่ง"');
  if (!clean(header[fieldCol + 6]).includes("วัน")) {
    errors.push('ลำดับคอลัมน์ไม่ตรงรูปแบบ: คอลัมน์ที่ 6 ถัดจาก "แหล่ง" ต้องเป็น "จำนวนวันที่ผลิต"');
  }
  const notesCol = header.findIndex((c) => c.includes("หมายเหตุ"));

  let title: ParsedUpload["title"];
  table.slice(0, headerIndex).forEach((r) => {
    const match = r.join(" ").match(/เดือน\s*(\S+)\s*ปี\s*(\d{4})/);
    if (match && !title) title = { month: match[1], year: Number(match[2]) };
  });
  if (title && (title.month !== THAI_MONTHS[month - 1] || title.year !== year)) {
    warnings.push(`หัวไฟล์ระบุ "เดือน ${title.month} ปี ${title.year}" แต่เลือกไว้ ${THAI_MONTHS[month - 1]} ${year}`);
  }

  const monthDays = daysInMonth(month, year);
  const rows: UploadRow[] = [];
  if (errors.length) return { rows, errors, warnings, title };
  table.slice(headerIndex + 1).forEach((r, offset) => {
    const line = headerIndex + offset + 2;
    if (r.every((c) => !clean(c))) return;
    const area = clean(r[areaCol]);
    // Total and footnote lines of the DMF table
    if (!area || /รวม|หมายเหตุ|รายงาน|^\*/.test(area)) return;
    if (area !== "บนบก" && area !== "ในทะเล") {
      errors.push(`แถว ${line}: พื้นที่ต้องเป็น "บนบก" หรือ "ในทะเล" (พบ "${area}")`);
      return;
    }
    const row: UploadRow = {
      area,
      block: clean(r[blockCol]),
      field: clean(r[fieldCol]),
      gas_mmscfd: 0,
      gas_boed: 0,
      cond_bpd: 0,
      cond_boed: 0,
      crude_bpd: 0,
      days: 0,
      notes: notesCol >= 0 ? clean(r[notesCol]) : "",
    };
    if (!row.field) errors.push(`แถว ${line}: ไม่มีชื่อแหล่ง`);
    NUMBER_COLUMNS.forEach((column, i) => {
      const raw = String(r[fieldCol + 1 + i] ?? "").replace(/[,\s]/g, "");
      const value = raw === "" || raw === "-" ? 0 : Number(raw);
      if (!Number.isFinite(value) || value < 0) {
        errors.push(`แถว ${line} (${row.field}): ${NUMBER_LABELS[column]} "${r[fieldCol + 1 + i]}" ไม่ใช่ตัวเลขที่ใช้ได้`);
        return;
      }
      row[column] = value;
    });
    if (row.days > monthDays) errors.push(`แถว ${line} (${row.field}): จำนวนวันที่ผลิต ${row.days} มากกว่าวันในเดือน (${monthDays})`);
    else if (!Number.isInteger(row.days)) errors.push(`แถว ${line} (${row.field}): จำนวนวันที่ผลิตต้องเป็นจำนวนเต็ม`);
    const output = row.gas_boed + row.cond_boed + row.crude_bpd;
    if (row.days === 0 && output > 0) warnings.push(`แถว ${line} (${row.field}): ไม่ระบุจำนวนวันที่ผลิต ระบบจะถือว่าผลิตทั้งเดือน`);
    rows.push(row);
  });
  if (!rows.length && !errors.length) errors.push("ไม่พบแถวข้อมูลใต้หัวตาราง");
  const seen = new Map<string, number[]>();
  rows.forEach((row) => {
    const key = recordKey(row.area, row.block, row.field);
    seen.set(key, [...(seen.get(key) || []), row.days]);
  });
  seen.forEach((days, key) => {
    if (days.length > 1 && new Set(days).size < days.length) {
      warnings.push(`${key.split("_").slice(1).join(" · ")} มีหลายแถวที่จำนวนวันผลิตเท่ากัน ตรวจว่าไม่ได้ซ้ำ`);
    }
  });
  return { rows, errors, warnings, title };
}

/** National daily rates: Σ(rate × producing days) ÷ calendar days, as DMF totals a month. */
export function uploadTotals(rows: UploadRow[], year: number, month: number): Totals {
  const calendar = daysInMonth(month, year);
  const sum = (pick: (row: UploadRow) => number) =>
    rows.reduce((total, row) => total + pick(row) * (row.days > 0 && row.days <= calendar ? row.days : calendar), 0) / calendar;
  return {
    gas_mmscfd: sum((r) => r.gas_mmscfd),
    condensate_bpd: sum((r) => r.cond_bpd),
    crude_bpd: sum((r) => r.crude_bpd),
    total_boed: sum((r) => r.gas_boed + r.cond_boed + r.crude_bpd),
  };
}

/** DMF's own rows of a month (not Fang, not an earlier upload) in the same shape as an upload. */
export function dmfRowsOf(records: ProductionRecord[], year: number, month: number): UploadRow[] {
  return records
    .filter((r) => Number(r.ปี) === year && Number(r.ลำดับเดือน) === month && String(r.ไฟล์ที่มา || "").startsWith("DMF_"))
    .map((r) => ({
      area: clean(r.พื้นที่),
      block: clean(r.แปลง_ไฟล์ดิบ),
      field: clean(r.แหล่ง_ไฟล์ดิบ),
      gas_mmscfd: Number(r["ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)"]) || 0,
      gas_boed: Number(r["ก๊าซธรรมชาติ_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)"]) || 0,
      cond_bpd: Number(r["ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)"]) || 0,
      cond_boed: Number(r["ก๊าซธรรมชาติเหลว_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)"]) || 0,
      crude_bpd: Number(r["น้ำมันดิบ (บาร์เรล/วัน)"]) || 0,
      days: Number(r.จำนวนวันที่ผลิต) || 0,
      notes: clean(r.หมายเหตุ),
    }));
}

/** Same check as the ETL's compare_upload: fields whose rate or producing days differ, or that one side lacks. */
export function compareWithDmf(dmf: UploadRow[], upload: UploadRow[]): FieldDifference[] {
  const perField = (rows: UploadRow[]) => {
    const out = new Map<string, { area: string; block: string; field: string; boed: number; gas: number; days: number[] }>();
    rows.forEach((row) => {
      const key = recordKey(row.area, row.block, row.field);
      const entry = out.get(key) || { area: row.area, block: row.block, field: row.field, boed: 0, gas: 0, days: [] };
      entry.boed += row.gas_boed + row.cond_boed + row.crude_bpd;
      entry.gas += row.gas_mmscfd;
      entry.days.push(row.days);
      out.set(key, entry);
    });
    return out;
  };
  const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.011, Math.abs(b) * 0.0005);
  const d = perField(dmf);
  const u = perField(upload);
  const keys = Array.from(new Set([...Array.from(d.keys()), ...Array.from(u.keys())])).sort();
  const out: FieldDifference[] = [];
  keys.forEach((key) => {
    const a = d.get(key);
    const b = u.get(key);
    const base = (a || b)!;
    const item = { area: base.area, block: base.block, field: base.field, dmf_boed: a ? a.boed : null, upload_boed: b ? b.boed : null };
    if (!a || !b) out.push({ ...item, issue: b ? "only_upload" : "only_dmf" });
    else if (!close(b.boed, a.boed) || !close(b.gas, a.gas)) out.push({ ...item, issue: "value" });
    else if ([...a.days].sort().join() !== [...b.days].sort().join()) out.push({ ...item, issue: "days" });
  });
  return out;
}

export const ISSUE_TEXT: Record<FieldDifference["issue"], string> = {
  value: "ตัวเลขต่างกัน",
  days: "จำนวนวันผลิตต่างกัน",
  only_upload: "มีเฉพาะในไฟล์อัปโหลด",
  only_dmf: "มีเฉพาะใน DMF",
};
