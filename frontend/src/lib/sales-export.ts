import { SalesRecord } from "@/types/hydrocarbon";

/**
 * DMF sales files list each crude field's total sales (domestic + export) and repeat the exported part in a
 * separate table. The ETL folds that table into the field row as ส่งออก_* columns and adds ในประเทศ_* = total − export.
 * DMF reports export only for crude oil, so the export/domestic split applies to crude rows only.
 */
export type SalesMarket = "all" | "domestic" | "export";

export const CRUDE = "น้ำมันดิบ";

export const MARKET_LABELS: Record<SalesMarket, string> = {
  all: "ทั้งหมด",
  domestic: "ในประเทศ",
  export: "ส่งออก",
};

export interface ExportYearSummary {
  year: number;
  months: number[];
  export_fields: number;
  ปริมาณการขาย_บาร์เรล: number;
  มูลค่าการขาย_บาท: number;
  ค่าภาคหลวง_บาท: number;
  ส่งออก_บาร์เรล: number;
  ส่งออก_มูลค่า_บาท: number;
  ส่งออก_ค่าภาคหลวง_บาท: number;
  ในประเทศ_บาร์เรล: number;
  ในประเทศ_มูลค่า_บาท: number;
  ในประเทศ_ค่าภาคหลวง_บาท: number;
}

export interface ExportSummaryData {
  generated: string;
  note: string;
  years: ExportYearSummary[];
}

export interface MarketSplit {
  volume: number;
  value: number;
  royalty: number;
}

const num = (v: unknown) => Number(v) || 0;

export const isCrude = (record: SalesRecord) => record.ประเภทปิโตรเลียม === CRUDE;

export function exportPart(record: SalesRecord): MarketSplit {
  if (!isCrude(record)) return { volume: 0, value: 0, royalty: 0 };
  return {
    volume: num(record.ส่งออก_บาร์เรล),
    value: num(record.ส่งออก_มูลค่า_บาท),
    royalty: num(record.ส่งออก_ค่าภาคหลวง_บาท),
  };
}

export function domesticPart(record: SalesRecord): MarketSplit {
  const exported = exportPart(record);
  return {
    volume: num(record.ปริมาณการขาย_บาร์เรล) - exported.volume,
    value: num(record.มูลค่าการขาย_บาท) - exported.value,
    royalty: num(record.ค่าภาคหลวง_บาท) - exported.royalty,
  };
}

/**
 * The record as seen from one market: crude rows keep only their export or domestic part; other products are
 * dropped because DMF does not split them. Returns null when nothing is left.
 */
export function marketRecord(record: SalesRecord, market: SalesMarket): SalesRecord | null {
  if (market === "all") return record;
  if (!isCrude(record)) return null;
  const part = market === "export" ? exportPart(record) : domesticPart(record);
  if (part.volume <= 0.0001 && Math.abs(part.value) <= 0.5) return null;
  const price = part.volume > 0 ? part.value / part.volume : 0;
  return {
    ...record,
    ปริมาณการขาย_หน่วยหลัก: part.volume,
    ปริมาณการขาย_บาร์เรล: part.volume,
    ปริมาณการขายเฉลี่ย_BPD: null,
    มูลค่าการขาย_บาท: part.value,
    ค่าภาคหลวง_บาท: part.royalty,
    ราคาปากหลุม_Wellhead_Price: price,
    ราคาเฉลี่ยต่อหน่วย_บาท: price,
    อัตราค่าภาคหลวงที่แท้จริง_Pct: part.value > 0 ? (part.royalty / part.value) * 100 : 0,
  };
}

export interface ExportFieldRow {
  field: string;
  operator: string;
  total: number;
  exported: number;
  domestic: number;
  exportValue: number;
  exportRoyalty: number;
}

/** Crude totals for the given months, plus one row per field that exported anything. */
export function summarizeCrudeExport(records: SalesRecord[], months: string[]) {
  const rows = new Map<string, ExportFieldRow>();
  const total = { volume: 0, exported: 0, value: 0, exportValue: 0, royalty: 0, exportRoyalty: 0 };
  records.forEach((record) => {
    if (!isCrude(record) || !months.includes(record.เดือน)) return;
    const volume = num(record.ปริมาณการขาย_บาร์เรล);
    const part = exportPart(record);
    total.volume += volume;
    total.value += num(record.มูลค่าการขาย_บาท);
    total.royalty += num(record.ค่าภาคหลวง_บาท);
    total.exported += part.volume;
    total.exportValue += part.value;
    total.exportRoyalty += part.royalty;
    const key = record.แหล่ง_ไฟล์ดิบ;
    const row = rows.get(key) || {
      field: key,
      operator: record.ผู้ดำเนินการ,
      total: 0,
      exported: 0,
      domestic: 0,
      exportValue: 0,
      exportRoyalty: 0,
    };
    row.total += volume;
    row.exported += part.volume;
    row.domestic += volume - part.volume;
    row.exportValue += part.value;
    row.exportRoyalty += part.royalty;
    rows.set(key, row);
  });
  const fields = Array.from(rows.values())
    .filter((row) => row.exported > 0)
    .sort((a, b) => b.exported - a.exported);
  return { total, fields };
}
