import { THAI_MONTHS, daysInMonth } from "@/lib/reporting";

export const FANG_JSON = "fang_production_master.json";
export const FANG_LOG = "fang_change_log.json";

/** { "2569": { "มกราคม": barrels per day, … } } — the single file the ETL reads. */
export type FangMaster = Record<string, Record<string, number>>;

export interface FangLogEntry {
  at: string;
  by: string;
  year: number;
  month: string;
  /** Barrels per day before and after; before is null for a first entry */
  before: number | null;
  after: number;
  /** Month total the value was calculated from, when it was typed in as barrels */
  barrels?: number;
  reference?: string;
  reason?: string;
  /** Set when this entry restores an earlier value */
  revertOf?: string;
}

export const bpdFromBarrels = (barrels: number, year: number, monthIndex: number) =>
  barrels / daysInMonth(monthIndex + 1, year);

export const barrelsFromBpd = (bpd: number, year: number, monthIndex: number) =>
  bpd * daysInMonth(monthIndex + 1, year);

export function parseMaster(text: string): FangMaster {
  const parsed = JSON.parse(text) as FangMaster;
  const master: FangMaster = {};
  Object.entries(parsed).forEach(([year, months]) => {
    master[year] = Object.fromEntries(THAI_MONTHS.map((m) => [m, Number(months?.[m]) || 0]));
  });
  return master;
}

/** Copy of the master with one month changed; every month of that year is present afterwards. */
export function withValue(master: FangMaster, year: number, month: string, bpd: number): FangMaster {
  const next: FangMaster = JSON.parse(JSON.stringify(master));
  const key = String(year);
  next[key] = Object.fromEntries(THAI_MONTHS.map((m) => [m, Number(next[key]?.[m]) || 0]));
  next[key][month] = Number(bpd.toFixed(10));
  return Object.fromEntries(Object.keys(next).sort().map((y) => [y, next[y]]));
}

/** Reasons to double-check a value before saving. */
export function checkValue(master: FangMaster, year: number, monthIndex: number, bpd: number): string[] {
  const warnings: string[] = [];
  if (!(bpd >= 0) || !Number.isFinite(bpd)) return ["ค่าต้องเป็นตัวเลขที่ไม่ติดลบ"];
  if (bpd > 3000) warnings.push("สูงกว่า 3,000 บาร์เรล/วัน มากเกินปกติของฝาง ตรวจหน่วยอีกครั้ง");
  // Nearest earlier month that has a value
  let previous = 0;
  for (let step = 1; step <= 12 && !previous; step++) {
    const index = monthIndex - step;
    const y = index >= 0 ? year : year - 1;
    previous = master[String(y)]?.[THAI_MONTHS[(index + 12) % 12]] || 0;
  }
  if (previous > 0) {
    const change = ((bpd - previous) / previous) * 100;
    if (bpd === 0) warnings.push(`เดือนก่อนหน้ามีค่า ${previous.toFixed(1)} บาร์เรล/วัน แต่ค่านี้เป็น 0`);
    else if (Math.abs(change) > 20) warnings.push(`ต่างจากเดือนก่อนหน้า ${change > 0 ? "+" : ""}${change.toFixed(1)}%`);
  }
  return warnings;
}
