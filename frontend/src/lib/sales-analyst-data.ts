import { SalesRecord } from "@/types/hydrocarbon";
import { SummaryMonth } from "@/lib/sales-executive";

/**
 * Data for the Sales analysis tab (components/sales-analyst). Each page keeps the data shape
 * its mockup was built with (reports/Sales_*_mockup.html), so the drawing code stays as approved.
 * LPG is left out everywhere, like the executive Sales page.
 */

const PRODUCTS = ["ก๊าซธรรมชาติ", "ก๊าซธรรมชาติเหลว", "น้ำมันดิบ"] as const;

/** sales_field_annual.json, written by the ETL: per year and field, [gas, condensate, crude] value in baht, area, contract */
export interface FieldAnnualData {
  months: Record<string, number>;
  years: Record<string, Record<string, [number, number, number, string, string]>>;
}

/** Global slicer of the analysis tab. Product is an index into PRODUCTS or "all". */
export interface AnalystFilters {
  product: "all" | 0 | 1 | 2;
  area: string; // "" = all
  contract: string; // "" = all
}
export const NO_FILTERS: AnalystFilters = { product: "all", area: "", contract: "" };
export const PRODUCT_NAMES = ["ก๊าซ", "คอนเดนเสท", "น้ำมันดิบ"] as const;

/** Short Thai description of the active filters, empty when nothing is filtered. */
export function scopeText(f: AnalystFilters): string {
  return [f.product === "all" ? "" : PRODUCT_NAMES[f.product], f.area, f.contract].filter(Boolean).join(" · ");
}

const keep = (f: AnalystFilters, product: number, area: string, contract: string) =>
  (f.product === "all" || f.product === product) && (!f.area || f.area === area) && (!f.contract || f.contract === contract);

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

interface Cell {
  v: number; // value, baht
  q: number; // MMSCF for gas, barrels for liquids
  b: number; // MMBTU (gas only)
  r: number; // royalty, baht
  e: number; // export barrels (crude only)
}

interface Meta {
  name: string;
  operator: string;
  area: string;
  contract: string;
  basin: string;
  ym: number;
}

function collect(records: SalesRecord[], fromYear: number, filters: AnalystFilters) {
  const fields: Meta[] = [];
  const index = new Map<string, number>();
  const cells = new Map<string, Cell>();
  for (const r of records) {
    const p = PRODUCTS.indexOf(r.ประเภทปิโตรเลียม as (typeof PRODUCTS)[number]);
    const y = Number(r.ปี);
    if (p < 0 || y < fromYear || !keep(filters, p, r.พื้นที่, r.ประเภทสัญญา)) continue;
    const ym = y * 100 + Number(r.ลำดับเดือน);
    const name = String(r.แหล่ง_ไฟล์ดิบ);
    let f = index.get(name);
    if (f === undefined) {
      f = fields.length;
      index.set(name, f);
      fields.push({ name, operator: "", area: "", contract: "", basin: "", ym: 0 });
    }
    const m = fields[f];
    if (ym >= m.ym) {
      // The latest month's descriptive attributes win
      m.ym = ym;
      m.operator = r.ผู้ดำเนินการ || m.operator;
      m.area = r.พื้นที่ || m.area;
      m.contract = r.ประเภทสัญญา || m.contract;
      m.basin = r.แอ่งปิโตรเลียม || m.basin;
    }
    const key = `${f}|${p}|${ym}`;
    const c = cells.get(key) ?? { v: 0, q: 0, b: 0, r: 0, e: 0 };
    c.v += n(r.มูลค่าการขาย_บาท);
    c.q += p === 0 ? n(r.ปริมาณการขาย_MMSCF) : n(r.ปริมาณการขาย_บาร์เรล);
    c.b += p === 0 ? n(r.ปริมาณการขาย_MMBTU) : 0;
    c.r += n(r.ค่าภาคหลวง_บาท);
    c.e += p === 2 ? n(r.ส่งออก_บาร์เรล) : 0;
    cells.set(key, c);
  }
  const rows = [...cells.entries()]
    .map(([key, c]) => {
      const [f, p, ym] = key.split("|").map(Number);
      return { f, p, ym, c };
    })
    .toSorted((a, b) => a.ym - b.ym);
  return { fields, index, rows };
}

const daysOf = (summary: SummaryMonth[], fromYear: number) =>
  Object.fromEntries(summary.filter((m) => m.year >= fromYear).map((m) => [m.year * 100 + m.month, m.days]));

/** Years of field data the tab loads: the full-year page needs two years before the selected month, plus 24 months of history. */
export const ANALYST_YEARS = 5;

export function buildAnalystData(
  records: SalesRecord[],
  summary: SummaryMonth[],
  annual: FieldAnnualData | null,
  fromYear: number,
  filters: AnalystFilters = NO_FILTERS,
) {
  const { fields, index, rows } = collect(records, fromYear, filters);
  const scope = scopeText(filters);
  const days = daysOf(summary, fromYear);
  const r0 = (x: number) => Math.round(x);
  const r1 = (x: number) => Math.round(x * 10) / 10;

  // Page 1: why value changed. Gas volume is MMBTU because gas is priced per MMBTU.
  const why = {
    fields: fields.map((m) => m.name),
    rows: rows.map(({ f, p, ym, c }) => [f, p, ym, r0(c.v), r1(p === 0 ? c.b : c.q)]),
    days,
    scope,
    totals: Object.fromEntries(summary.filter((m) => m.year >= fromYear).map((m) => [m.year * 100 + m.month, r0(m.value)])),
  };

  // Page 2: full year, royalty, concentration. Concentration uses every year from the annual file.
  const yearFields = fields.map((m) => [m.name, m.operator, m.area]);
  const yIndex = new Map(index);
  const ann: Record<string, [number, number][]> = {};
  // Without the annual file, fall back to the years already loaded (the trend gets shorter)
  const fallback: Record<string, Record<string, number>> = {};
  if (!annual) {
    for (const { f, ym, c } of rows) {
      const y = String(Math.floor(ym / 100));
      (fallback[y] ??= {})[fields[f].name] = (fallback[y][fields[f].name] ?? 0) + c.v;
    }
  }
  const annualYears: Record<string, Record<string, number>> = annual
    ? Object.fromEntries(
        Object.entries(annual.years).map(([y, byField]) => [
          y,
          Object.fromEntries(
            Object.entries(byField)
              .map(([name, [g, c, o, area, contract]]) => [name, [g, c, o].reduce((s, v, p) => s + (keep(filters, p, area, contract) ? v : 0), 0)] as const)
              .filter(([, v]) => v),
          ),
        ]),
      )
    : fallback;
  for (const [y, byField] of Object.entries(annualYears)) {
    ann[y] = Object.entries(byField).map(([name, v]) => {
      let f = yIndex.get(name);
      if (f === undefined) {
        f = yearFields.length;
        yIndex.set(name, f);
        yearFields.push([name, "", ""]);
      }
      return [f, v];
    });
  }
  const ytd = {
    fields: yearFields,
    rows: rows.map(({ f, p, ym, c }) => [f, p, ym, r0(c.v), r1(p === 0 ? c.b : c.q), r0(c.r)]),
    annual: ann,
    days,
    monthsInYear: annual?.months ?? {},
    scope,
  };

  // Page 3: field data, the source numbers without comparisons
  const field = {
    fields: fields.map((m) => [m.name, m.operator, m.area, m.contract, m.basin]),
    rows: rows.map(({ f, p, ym, c }) => [f, p, ym, r0(c.v), Math.round(c.q * 1000) / 1000, r1(c.b), r0(c.r), r1(c.e)]),
    days,
    scope,
    product: filters.product,
  };

  return { why, ytd, field, empty: rows.length === 0 };
}
