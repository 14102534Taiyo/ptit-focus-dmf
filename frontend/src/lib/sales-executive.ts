import { SalesRecord } from "@/types/hydrocarbon";
import { CRUDE } from "@/lib/sales-export";

/**
 * Executive Sales page (PTIT units). Gas, condensate and crude only: LPG is left out of every total,
 * as in the PTIT monthly Sale sheet and the annual SALE VOLUME report.
 */
export const GAS = "ก๊าซธรรมชาติ";
export const CONDENSATE = "ก๊าซธรรมชาติเหลว";

export const MONTHS_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
export const MONTHS_TH_FULL = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
export const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** One month of national totals (sales_summary.json, written by the ETL). Units: MMSCF, MMBTU, barrels, baht. */
export interface SummaryMonth {
  year: number;
  month: number;
  days: number;
  gas_mmscf: number;
  gas_mmbtu: number;
  gas_value: number;
  gas_royalty: number;
  cond_bbl: number;
  cond_value: number;
  cond_royalty: number;
  crude_bbl: number;
  crude_export_bbl: number;
  crude_value: number;
  crude_export_value: number;
  crude_royalty: number;
  value: number;
  royalty: number;
}

export interface SalesSummaryData {
  generated: string;
  note: string;
  months: SummaryMonth[];
}

export const stamp = (year: number, month: number) => year * 100 + month;
export const shortMonth = (year: number, month: number) => `${MONTHS_TH[month - 1]} ${String(year).slice(2)}`;
export const longMonth = (year: number, month: number) => `${MONTHS_TH_FULL[month - 1]} ${year}`;

export function findMonth(months: SummaryMonth[], year: number, month: number) {
  return months.find((m) => m.year === year && m.month === month);
}

export function previousMonth(year: number, month: number): [number, number] {
  return month === 1 ? [year - 1, 12] : [year, month - 1];
}

/** Per-day rates of one month, in PTIT monthly units. */
export function monthRates(m: SummaryMonth) {
  return {
    gasMmscfd: m.gas_mmscf / m.days,
    gasBbtu: m.gas_mmbtu / 1000,
    condBpd: m.cond_bbl / m.days,
    crudeBpd: m.crude_bbl / m.days,
    exportBpd: m.crude_export_bbl / m.days,
    domesticBpd: (m.crude_bbl - m.crude_export_bbl) / m.days,
    valueM: m.value / 1e6,
    royaltyM: m.royalty / 1e6,
    gasPrice: m.gas_mmbtu ? m.gas_value / m.gas_mmbtu : 0,
    crudePrice: m.crude_bbl ? m.crude_value / m.crude_bbl : 0,
  };
}

export interface YearTotals {
  year: number;
  months: number;
  days: number;
  gas_mmscf: number;
  gas_mmbtu: number;
  gas_value: number;
  cond_bbl: number;
  cond_value: number;
  crude_bbl: number;
  crude_export_bbl: number;
  crude_value: number;
  value: number;
  royalty: number;
}

/** Year totals from the monthly summary. upToMonth limits every year to the same months (for a fair year-to-date comparison). */
export function yearTotals(months: SummaryMonth[], year: number, upToMonth = 12): YearTotals {
  const list = months.filter((m) => m.year === year && m.month <= upToMonth);
  const sum = (k: keyof SummaryMonth) => list.reduce((s, m) => s + (m[k] as number), 0);
  return {
    year,
    months: list.length,
    days: sum("days"),
    gas_mmscf: sum("gas_mmscf"),
    gas_mmbtu: sum("gas_mmbtu"),
    gas_value: sum("gas_value"),
    cond_bbl: sum("cond_bbl"),
    cond_value: sum("cond_value"),
    crude_bbl: sum("crude_bbl"),
    crude_export_bbl: sum("crude_export_bbl"),
    crude_value: sum("crude_value"),
    value: sum("value"),
    royalty: sum("royalty"),
  };
}

export const change = (now: number, before: number | undefined) =>
  before === undefined || !before ? null : ((now - before) / Math.abs(before)) * 100;

const n = (v: unknown) => Number(v) || 0;

/** One field in one month, in PTIT monthly units (the columns of the Sale_MonYY sheet). */
export interface FieldMonthRow {
  field: string;
  operator: string;
  status: "confirmed" | "draft" | "mapping";
  area: "Onshore" | "Offshore";
  order: number;
  gasMmscfd: number;
  gasBbtu: number;
  condBpd: number;
  domesticBpd: number;
  exportBpd: number;
  gasValueK: number;
  wellhead: number;
  valueM: number;
  royaltyM: number;
}

const areaOf = (r: SalesRecord): "Onshore" | "Offshore" =>
  r.PTIT_Area === "Onshore" || (!r.PTIT_Area && String(r.พื้นที่ || "").includes("บนบก")) ? "Onshore" : "Offshore";
const fieldOf = (r: SalesRecord) => String(r.Field_EN || r.แหล่ง_ไฟล์ดิบ || "").trim();
const isMain = (r: SalesRecord) => r.ประเภทปิโตรเลียม === GAS || r.ประเภทปิโตรเลียม === CONDENSATE || r.ประเภทปิโตรเลียม === CRUDE;

export function daysIn(yearBE: number, month: number) {
  return new Date(yearBE - 543, month, 0).getDate();
}

/** Field rows for one month, PTIT order, fields with no sales dropped. */
export function fieldMonthRows(records: SalesRecord[], year: number, month: number): FieldMonthRow[] {
  const days = daysIn(year, month);
  const map = new Map<string, FieldMonthRow & { gasMmbtu: number; gasValue: number }>();
  records.forEach((r) => {
    if (Number(r.ปี) !== year || Number(r.ลำดับเดือน) !== month || !isMain(r)) return;
    const key = fieldOf(r);
    let row = map.get(key);
    if (!row) {
      row = {
        field: key, operator: String(r.ผู้ดำเนินการ || ""), status: r.ผู้ดำเนินการ_สถานะ || "mapping",
        area: areaOf(r), order: n(r.PTIT_Order) || 999,
        gasMmscfd: 0, gasBbtu: 0, condBpd: 0, domesticBpd: 0, exportBpd: 0, gasValueK: 0, wellhead: 0, valueM: 0, royaltyM: 0,
        gasMmbtu: 0, gasValue: 0,
      };
      map.set(key, row);
    }
    // One unconfirmed name among the field's sales rows makes the whole field "not yet confirmed"
    if (row.status === "confirmed" && r.ผู้ดำเนินการ_สถานะ !== "confirmed") row.status = r.ผู้ดำเนินการ_สถานะ || "mapping";
    if (r.ประเภทปิโตรเลียม === GAS) {
      row.gasMmscfd += n(r.ปริมาณการขาย_MMSCF) / days;
      row.gasMmbtu += n(r.ปริมาณการขาย_MMBTU);
      row.gasValue += n(r.มูลค่าการขาย_บาท);
    } else if (r.ประเภทปิโตรเลียม === CONDENSATE) {
      row.condBpd += n(r.ปริมาณการขาย_บาร์เรล) / days;
    } else {
      row.exportBpd += n(r.ส่งออก_บาร์เรล) / days;
      row.domesticBpd += (n(r.ปริมาณการขาย_บาร์เรล) - n(r.ส่งออก_บาร์เรล)) / days;
    }
    row.valueM += n(r.มูลค่าการขาย_บาท) / 1e6;
    row.royaltyM += n(r.ค่าภาคหลวง_บาท) / 1e6;
  });
  return Array.from(map.values())
    .map(({ gasMmbtu, gasValue, ...row }) => ({
      ...row,
      gasBbtu: gasMmbtu / 1000,
      gasValueK: gasValue / 1000,
      wellhead: gasMmbtu ? gasValue / gasMmbtu : 0,
    }))
    .filter((r) => r.gasMmscfd + r.condBpd + r.domesticBpd + r.exportBpd > 1e-9)
    .sort((a, b) => (a.area === b.area ? a.order - b.order || a.field.localeCompare(b.field) : a.area === "Onshore" ? -1 : 1));
}

export type AnnualProduct = "bbtu" | "mmscf" | "cond" | "crude_local" | "crude_export" | "value" | "royalty";

/** One field across the 12 months of a year (PTIT annual SALE VOLUME units: Billion BTU, MMSCF, '000 BBL, ล้านบาท). */
export interface FieldYearRow {
  field: string;
  area: "Onshore" | "Offshore";
  order: number;
  /** Operators in month order, repeats collapsed (e.g. ExxonMobil → MH Energy) */
  operators: string[];
  confirmed: boolean;
  values: Record<AnnualProduct, number[]>;
}

export function fieldYearRows(records: SalesRecord[], year: number): FieldYearRow[] {
  const map = new Map<string, FieldYearRow & { ops: Map<number, string> }>();
  const zero = () => new Array(12).fill(0);
  records.forEach((r) => {
    if (Number(r.ปี) !== year || !isMain(r)) return;
    const key = fieldOf(r);
    const m = n(r.ลำดับเดือน) - 1;
    if (m < 0 || m > 11) return;
    let row = map.get(key);
    if (!row) {
      row = {
        field: key, area: areaOf(r), order: n(r.PTIT_Order) || 999, operators: [], confirmed: true, ops: new Map(),
        values: { bbtu: zero(), mmscf: zero(), cond: zero(), crude_local: zero(), crude_export: zero(), value: zero(), royalty: zero() },
      };
      map.set(key, row);
    }
    if (r.ผู้ดำเนินการ) row.ops.set(m, String(r.ผู้ดำเนินการ));
    if (r.ผู้ดำเนินการ_สถานะ !== "confirmed") row.confirmed = false;
    const v = row.values;
    if (r.ประเภทปิโตรเลียม === GAS) {
      v.bbtu[m] += n(r.ปริมาณการขาย_MMBTU) / 1000;
      v.mmscf[m] += n(r.ปริมาณการขาย_MMSCF);
    } else if (r.ประเภทปิโตรเลียม === CONDENSATE) {
      v.cond[m] += n(r.ปริมาณการขาย_บาร์เรล) / 1000;
    } else {
      v.crude_export[m] += n(r.ส่งออก_บาร์เรล) / 1000;
      v.crude_local[m] += (n(r.ปริมาณการขาย_บาร์เรล) - n(r.ส่งออก_บาร์เรล)) / 1000;
    }
    v.value[m] += n(r.มูลค่าการขาย_บาท) / 1e6;
    v.royalty[m] += n(r.ค่าภาคหลวง_บาท) / 1e6;
  });
  return Array.from(map.values())
    .map(({ ops, ...row }) => {
      const operators: string[] = [];
      Array.from(ops.keys()).sort((a, b) => a - b).forEach((k) => {
        const o = ops.get(k)!;
        if (operators[operators.length - 1] !== o) operators.push(o);
      });
      return { ...row, operators };
    })
    .sort((a, b) => (a.area === b.area ? a.order - b.order || a.field.localeCompare(b.field) : a.area === "Onshore" ? -1 : 1));
}

export const sum12 = (a: number[]) => a.reduce((s, x) => s + x, 0);

const fmtPct = (p: number) => `${Math.abs(p).toFixed(1)}%`;
const fmtPct0 = (p: number) => `${Math.abs(p).toFixed(0)}%`;
const fmt0 = (v: number) => Math.round(v).toLocaleString("en-US");
const span = (n: number) => (n % 12 === 0 ? `${n / 12} ปี` : `${n} เดือน`);
/** "A, B และ C" for names; "Aเพิ่ม 1% Bเพิ่ม 2% และCเพิ่ม 3%" for Thai phrases (as written in the mockup). */
const joinTh = (a: string[], names = false) =>
  a.length <= 1 ? a.join("") : names ? `${a.slice(0, -1).join(", ")} และ ${a[a.length - 1]}` : `${a.slice(0, -1).join(" ")} และ${a[a.length - 1]}`;

/** How many months back this month's value stays above (high) or below (low) every earlier month. */
function streak(list: number[]) {
  const now = list[list.length - 1];
  let high = 0;
  let low = 0;
  for (let i = list.length - 2; i >= 0 && list[i] < now; i--) high++;
  for (let i = list.length - 2; i >= 0 && list[i] > now; i--) low++;
  return { high, low };
}

function upTo(months: SummaryMonth[], year: number, month: number) {
  const s = stamp(year, month);
  return months.filter((m) => stamp(m.year, m.month) <= s).sort((a, b) => stamp(a.year, a.month) - stamp(b.year, b.month));
}

/** Headline and summary for a month, in the wording of the approved mockup, written from the numbers. */
export function monthStory(months: SummaryMonth[], fields: FieldMonthRow[], year: number, month: number) {
  const cur = findMonth(months, year, month);
  if (!cur) return null;
  const [py, pm] = previousMonth(year, month);
  const prev = findMonth(months, py, pm);
  const r = monthRates(cur);
  const p = prev ? monthRates(prev) : null;
  const hist = upTo(months, year, month);

  let head = `มูลค่าขายปิโตรเลียม ${fmt0(r.valueM)} ล้านบาท`;
  const v = streak(hist.map((m) => m.value));
  if (v.high >= 3) head += ` สูงสุดในรอบ ${span(v.high + 1)}`;
  else if (v.low >= 3) head += ` ต่ำสุดในรอบ ${span(v.low + 1)}`;
  else if (p) head += ` ${r.valueM >= p.valueM ? "เพิ่มขึ้น" : "ลดลง"} ${fmtPct(change(r.valueM, p.valueM)!)} จากเดือนก่อน`;

  const notes: string[] = [];
  const yearCrude = months.filter((m) => m.year === year && m.month <= month).map((m) => m.crude_bbl / m.days);
  if (yearCrude.length >= 3) {
    if (r.crudeBpd >= Math.max(...yearCrude)) notes.push("น้ำมันดิบขายได้มากที่สุดของปี");
    else if (r.crudeBpd <= Math.min(...yearCrude)) notes.push("น้ำมันดิบขายได้น้อยที่สุดของปี");
  }
  const g = streak(hist.map((m) => (m.gas_mmbtu ? m.gas_value / m.gas_mmbtu : 0)));
  if (g.low >= 5) notes.push(`ราคาก๊าซปากหลุมต่ำสุดในรอบ ${span(g.low + 1)}`);
  else if (g.high >= 5) notes.push(`ราคาก๊าซปากหลุมสูงสุดในรอบ ${span(g.high + 1)}`);
  if (notes.length) head += ` — ${notes.join(" ขณะที่")}`;

  const exporters = fields.filter((f) => f.exportBpd > 0).sort((a, b) => b.exportBpd - a.exportBpd).map((f) => f.field);
  const crudeChange = p ? change(r.crudeBpd, p.crudeBpd)! : null;
  let body = `น้ำมันดิบขาย ${fmt0(r.crudeBpd)} บาร์เรล/วัน`;
  if (crudeChange !== null) body += ` ${crudeChange >= 0 ? "เพิ่มขึ้น" : "ลดลง"} ${fmtPct0(crudeChange)} จากเดือนก่อน`;
  if (r.exportBpd > 0) {
    body += ` โดย${p && p.exportBpd === 0 ? "กลับมา" : ""}ส่งออก ${fmt0(r.exportBpd)} บาร์เรล/วัน (${fmtPct0((r.exportBpd / r.crudeBpd) * 100)} ของยอดขายน้ำมันดิบ)`;
    if (exporters.length) body += ` จากแหล่ง ${joinTh(exporters.slice(0, 3), true)}${exporters.length > 3 ? ` และอีก ${exporters.length - 3} แหล่ง` : ""}`;
  } else body += " ไม่มีการส่งออก";
  const gasChange = p ? change(r.gasMmscfd, p.gasMmscfd)! : 0;
  const gasMove = Math.abs(gasChange) < 3 ? "ทรงตัวที่" : gasChange > 0 ? "เพิ่มขึ้นเป็น" : "ลดลงเหลือ";
  body += ` ส่วนก๊าซขาย${gasMove} ${fmt0(r.gasMmscfd)} ล้านลูกบาศก์ฟุต/วัน`;
  if (p) body += ` ${r.gasPrice < p.gasPrice ? "แต่ราคาเฉลี่ยลดลงเหลือ" : "ราคาเฉลี่ยสูงขึ้นเป็น"} ${r.gasPrice.toFixed(1)} บาท/ล้านบีทียู`;
  body += ` รัฐได้ค่าภาคหลวง ${fmt0(r.royaltyM)} ล้านบาท`;
  return { head, body };
}

/** Headline and summary for a year (or the months so far), in the wording of the approved mockup. */
export function yearStory(months: SummaryMonth[], year: number) {
  const cur = yearTotals(months, year);
  if (!cur.months) return null;
  const last = Math.max(...months.filter((m) => m.year === year).map((m) => m.month));
  const prev = yearTotals(months, year - 1, cur.months === 12 ? 12 : last);
  const label = cur.months === 12 ? `ปี ${year}` : `${cur.months} เดือนแรกของปี ${year}`;
  const vc = change(cur.value, prev.value);
  const volumes = [
    { n: "ก๊าซ", c: change(cur.gas_mmbtu, prev.gas_mmbtu) },
    { n: "คอนเดนเสท", c: change(cur.cond_bbl, prev.cond_bbl) },
    { n: "น้ำมันดิบ", c: change(cur.crude_bbl, prev.crude_bbl) },
  ];
  const ups = volumes.filter((x) => (x.c ?? 0) > 0).length;
  const crudePrice = change(cur.crude_value / (cur.crude_bbl || 1), prev.crude_value / (prev.crude_bbl || 1));
  const gasPrice = change(cur.gas_value / (cur.gas_mmbtu || 1), prev.gas_value / (prev.gas_mmbtu || 1));
  let head = `${label} มูลค่าขายปิโตรเลียม ${fmt0(cur.value / 1e6)} ล้านบาท`;
  if (vc !== null) {
    const volWord = ups >= 2 ? "ขายปิโตรเลียมได้มากขึ้น" : "ขายปิโตรเลียมได้น้อยลง";
    const valWord = vc >= 0 ? `มูลค่าเพิ่มขึ้น ${fmtPct0(vc)} เป็น` : `มูลค่าลดลง ${fmtPct0(vc)} เหลือ`;
    const joiner = (ups >= 2) === (vc >= 0) ? " และ" : " แต่";
    head = `${label} ${volWord}${joiner}${valWord} ${fmt0(cur.value / 1e6)} ล้านบาท`;
    const prices = [crudePrice !== null && `ราคาน้ำมันดิบ${crudePrice >= 0 ? "สูงขึ้น" : "ลดลง"} ${fmtPct0(crudePrice)}`, gasPrice !== null && `ราคาก๊าซ${gasPrice >= 0 ? "สูงขึ้น" : "ลดลง"} ${fmtPct0(gasPrice)}`].filter(Boolean) as string[];
    if (prices.length) head += ` เพราะ${joinTh(prices)}`;
  }
  const vol = volumes.filter((x) => x.c !== null).map((x) => `${x.n}${(x.c as number) >= 0 ? "เพิ่ม" : "ลด"} ${fmtPct(x.c as number)}`);
  const dom = change(cur.crude_bbl - cur.crude_export_bbl, prev.crude_bbl - prev.crude_export_bbl);
  const ex = change(cur.crude_export_bbl, prev.crude_export_bbl);
  const share = cur.crude_bbl ? (cur.crude_export_bbl / cur.crude_bbl) * 100 : 0;
  let body = vol.length ? `ปริมาณขาย${joinTh(vol)}` : "";
  if (dom !== null && ex !== null)
    body += ` โดยน้ำมันดิบขายในประเทศ${dom >= 0 ? "มากขึ้น" : "น้อยลง"} ${fmtPct0(dom)} ขณะที่การส่งออก${ex >= 0 ? "เพิ่มขึ้น" : "ลดลง"} ${fmtPct0(ex)} ${ex >= 0 ? "เป็น" : "เหลือ"} ${fmtPct0(share)} ของยอดขายน้ำมันดิบ`;
  const rc = change(cur.royalty, prev.royalty);
  body += ` รัฐได้ค่าภาคหลวง ${fmt0(cur.royalty / 1e6)} ล้านบาท${rc !== null ? ` ${rc >= 0 ? "เพิ่มขึ้น" : "ลดลง"} ${fmtPct(rc)}` : ""}`;
  return { head, body: body.trim(), prevLabel: cur.months === 12 ? `ปี ${year - 1}` : `ช่วงเดียวกันปี ${year - 1}` };
}
