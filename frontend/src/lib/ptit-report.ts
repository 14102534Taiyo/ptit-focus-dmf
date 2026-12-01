import { ProductionRecord } from "@/types/hydrocarbon";
import { withoutOperator } from "@/lib/operator-history";

// Mirrors the "Production_<Mon><YY>" sheet of Production_2026.xlsx: same rows, order and wording.
const ONSHORE_ROWS = [
  "PTTEP Siam / Sirikit and Others",
  "MH Energy / Nam Phong",
  "PTTEP SP / Sinphuhorm",
  "PTTEPI / Kamphaeng Saen, U Thong, Sangkajai, Nong Phak Chi",
  "PTTEPI / Wang Phai Sung",
  "Eco Orient / L33, East Na Sanun, North Borang",
  "Pan Orient / L53",
  "UAC Utilities / Burapa",
  "UAC Utilities / Arunothai",
  "CNPCHK / Bung Ya (L1/64)",
  "CNPCHK / West Bung Ya & Nong Sa, West Bung Muang",
  "Defence Energy Department / Fang",
];

const OFFSHORE_ROWS = [
  "Chevron Thailand / 10A & 11A",
  "Chevron Thailand / Pailin & Morakot",
  "Chevron Thailand / North Pailin",
  "Chevron Offshore / Benchamas",
  "Chevron Offshore / Chaba",
  "Chevron Pattani / Yungthong",
  "PTTEP / Arthit",
  "PTTEPI / G12/48",
  "PTTEP ED / G1/61",
  "PTTEP ED / G2/61",
  "Medco / Bualuang",
  "Northern Gulf Petroleum / Rossukon",
  "Valeura Energy Jasmine / Jasmine, Banyen",
  "Valeura / Manora",
  "Valeura / Nongyao",
  "Valeura / Wassana",
];

export const FANG_ROW = "Defence Energy Department / Fang";
export const REPORT_UNITS = ["Natural Gas", "Condensate", "Crude"] as const;
export const REPORT_UNIT_LABELS = ["(MMSCFD)", "(BPD)", "(BPD)"] as const;
export const REPORT_NOTE = 'Note:   Data shown as "0.0" means figure less than 0.05.';
export const REPORT_SOURCE = "Source: DMF,  DEDP";

export type ReportValues = [number, number, number];

export interface ReportRow {
  label: string;
  values: ReportValues;
}

export interface ReportSection {
  label: "Onshore" | "Offshore";
  rows: ReportRow[];
  subtotal: ReportValues;
}

export interface PtitReport {
  sections: ReportSection[];
  total: ReportValues;
  hasFang: boolean;
}

const normalize = (name: string) => name.replace(/\s+/g, " ").trim();

// Drops binary floating-point drift (856.4499999… → 856.45) so rounding matches Excel
const clean = (value: number) => Math.round(value * 1e6) / 1e6;

const add = (a: ReportValues, b: ReportValues): ReportValues => [
  clean(a[0] + b[0]),
  clean(a[1] + b[1]),
  clean(a[2] + b[2]),
];

const sum = (rows: ReportRow[]) => rows.reduce<ReportValues>((acc, row) => add(acc, row.values), [0, 0, 0]);

/** Builds the report from one month of production records. */
export function buildPtitReport(records: ProductionRecord[]): PtitReport {
  // Rows are matched on the field part of the name, so a past operator keeps the same line
  const byName = new Map<string, { label: string; region: string; values: ReportValues }>();
  records.forEach((record) => {
    const label = normalize(record.PTIT_Operator_Field || record.แหล่ง_ไฟล์ดิบ || "");
    const name = withoutOperator(label);
    const entry = byName.get(name) || { label, region: record.PTIT_Region, values: [0, 0, 0] as ReportValues };
    entry.values = add(entry.values, [
      Number(record["ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)"]) || 0,
      Number(record["ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)"]) || 0,
      Number(record["น้ำมันดิบ (บาร์เรล/วัน)"]) || 0,
    ]);
    byName.set(name, entry);
  });

  const listed = new Set([...ONSHORE_ROWS, ...OFFSHORE_ROWS].map(withoutOperator));
  const section = (label: ReportSection["label"], names: string[]): ReportSection => {
    const rows: ReportRow[] = names.map((name) => {
      const entry = byName.get(withoutOperator(name));
      return { label: entry?.label || name, values: entry?.values || [0, 0, 0] };
    });
    // A field DMF reports but the template does not list is appended, so totals never lose volume
    byName.forEach((entry, name) => {
      const onshore = entry.region === "Onshore";
      if (listed.has(name) || onshore !== (label === "Onshore")) return;
      if (entry.values.some((v) => v !== 0)) rows.push({ label: entry.label, values: entry.values });
    });
    return { label, rows, subtotal: sum(rows) };
  };

  const sections = [section("Onshore", ONSHORE_ROWS), section("Offshore", OFFSHORE_ROWS)];
  return {
    sections,
    total: add(sections[0].subtotal, sections[1].subtotal),
    hasFang: (byName.get(withoutOperator(FANG_ROW))?.values[2] || 0) > 0,
  };
}

/** Excel format of the original sheet: one decimal, "-" for zero, "0.0" for tiny non-zero values. */
export function formatReportValue(value: number): string {
  if (value === 0) return "-";
  return value.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
