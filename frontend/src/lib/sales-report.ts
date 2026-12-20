// Monthly and annual SALE VOLUME reports in the layout of PTIT's own workbooks:
// monthly = sheet "Sale_MonYY" of Sale_2026.xlsx, annual = sheet "SALE VOLUME" of 4.Sale'25.xlsx.
// Volume only (the user's choice); LPG is left out; field names come from data/sale_field_names.json via the ETL.
import type { SalesRecord } from "@/types/hydrocarbon";
import type { Sheet, SheetRow } from "@/lib/xlsx-lite";

export const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PRODUCT: Record<string, 0 | 1 | 2> = { ก๊าซธรรมชาติ: 0, ก๊าซธรรมชาติเหลว: 1, น้ำมันดิบ: 2 };
const AREAS = ["Onshore", "Offshore", ""] as const;
const AREA_LABEL: Record<string, string> = { Onshore: "Onshore", Offshore: "Offshore", "": "Not specified" };

/** Known DMF source errors (same list as the Sales analysis pages) */
export const KNOWN_SOURCE_ERRORS = [
  { ym: 256905, field: "บูรพา", text: "ก๊าซแหล่งบูรพา DMF บันทึก 764.9 MMSCF (ปกติ 0.4–4) ขณะที่ MMBTU ปกติ ตัวเลขต้นทางน่าจะผิด" },
];

export const daysInMonth = (ym: number) => new Date(Math.floor(ym / 100) - 543, ym % 100, 0).getDate();
export const ceYear = (ym: number) => Math.floor(ym / 100) - 543;

export interface ReportRow {
  /** detail = a DMF sub-field under its PTIT group: shown for reference, not added into totals */
  kind?: "head" | "sub" | "total" | "detail";
  label?: string;
  field?: string;
  values?: (number | null)[];
  flagged?: boolean;
}
export interface ReportBlock {
  title: string;
  unit: string;
  head: string[];
  twoLabelColumns: boolean;
  rows: ReportRow[];
  source: string;
}
export interface Report {
  title: string;
  fileName: string;
  sheets: { name: string; blocks: ReportBlock[] }[];
}

// [mmscf, mmbtu, condensate bbl, crude domestic bbl, crude export bbl]
type Vol = [number, number, number, number, number];
interface Group {
  name: string;
  area: string;
  order: number;
  flagged: boolean;
  months: Record<number, Vol>;
  /** DMF sub-fields (แหล่ง_ไฟล์ดิบ) inside this PTIT group */
  subs: Record<string, Record<number, Vol>>;
}

/** group = PTIT names (like the PTIT workbooks), both = PTIT groups with their DMF sub-fields underneath, sub = DMF sub-fields only */
export type FieldLevel = "group" | "both" | "sub";

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const ym = (r: SalesRecord) => Number(r.ปี) * 100 + Number(r.ลำดับเดือน);
const nameOk = (r: SalesRecord) => !!r.ชื่ออังกฤษ_ที่มา && r.ชื่ออังกฤษ_ที่มา.startsWith("PTIT");

function group(records: SalesRecord[], months: Set<number>, key: "Operator_Field_EN" | "Field_EN") {
  const out: Record<string, Group> = {};
  for (const r of records) {
    const p = PRODUCT[r.ประเภทปิโตรเลียม];
    const t = ym(r);
    if (p === undefined || !months.has(t)) continue;
    const name = (r[key] || r.แหล่ง_ไฟล์ดิบ || "").trim();
    const area = r.PTIT_Area === "Onshore" || r.PTIT_Area === "Offshore" ? r.PTIT_Area : "";
    const g = (out[`${area}|${name}`] ??= { name, area, order: num(r.PTIT_Order) || 999, flagged: false, months: {}, subs: {} });
    g.order = Math.min(g.order, num(r.PTIT_Order) || 999);
    if (!nameOk(r)) g.flagged = true;
    const raw = (r.แหล่ง_ไฟล์ดิบ || name).trim();
    for (const v of [(g.months[t] ??= [0, 0, 0, 0, 0]), ((g.subs[raw] ??= {})[t] ??= [0, 0, 0, 0, 0])]) {
      if (p === 0) {
        v[0] += num(r.ปริมาณการขาย_MMSCF);
        v[1] += num(r.ปริมาณการขาย_MMBTU);
      } else if (p === 1) {
        v[2] += num(r.ปริมาณการขาย_บาร์เรล);
      } else {
        const exported = num(r.ส่งออก_บาร์เรล);
        v[3] += num(r.ปริมาณการขาย_บาร์เรล) - exported;
        v[4] += exported;
      }
    }
  }
  return Object.values(out);
}

/** sub level: one row per DMF sub-field, kept in its PTIT group's place; monthly rows keep the operator in front */
function atLevel(groups: Group[], level: FieldLevel, withOperator: boolean): Group[] {
  if (level !== "sub") return groups;
  return groups.flatMap((g) => {
    const op = withOperator && g.name.includes(" / ") ? g.name.split(" / ")[0] + " / " : "";
    return Object.entries(g.subs)
      .sort(([a], [b]) => a.localeCompare(b, "th"))
      .map(([raw, months]) => ({ ...g, name: op + raw, months, subs: { [raw]: months } }));
  });
}
/** Sub-field rows shown under a group (only when the group joins two or more DMF names, or its DMF name differs) */
const detailOf = (g: Group, level: FieldLevel) =>
  level === "both" && (Object.keys(g.subs).length > 1 || !g.name.endsWith(Object.keys(g.subs)[0] ?? "")) ? Object.entries(g.subs).sort(([a], [b]) => a.localeCompare(b, "th")) : [];
const byArea = (gs: Group[], area: string) => gs.filter((g) => g.area === area).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

export function monthlyReport(records: SalesRecord[], t: number, level: FieldLevel = "group"): Report {
  const d = daysInMonth(t);
  const cols = (v: Vol) => [v[0] / d, v[1] / 1e3, v[2] / d, v[3] / d, v[4] / d];
  const groups = atLevel(group(records, new Set([t]), "Operator_Field_EN"), level, true);
  const rows: ReportRow[] = [];
  let total = [0, 0, 0, 0, 0];
  for (const area of AREAS) {
    const gs = byArea(groups, area);
    if (!gs.length) continue;
    const sub = gs.reduce((s, g) => s.map((x, i) => x + cols(g.months[t])[i]), [0, 0, 0, 0, 0]);
    total = total.map((x, i) => x + sub[i]);
    rows.push({ kind: "sub", label: AREA_LABEL[area], values: sub });
    for (const g of gs) {
      rows.push({ label: `    ${g.name}`, values: cols(g.months[t]), flagged: g.flagged });
      for (const [raw, m] of detailOf(g, level)) rows.push({ kind: "detail", label: `        ↳ ${raw}`, values: cols(m[t] ?? [0, 0, 0, 0, 0]) });
    }
  }
  rows.push({ kind: "total", label: "Total", values: total });
  const mon = `${MONTHS_EN[(t % 100) - 1]} ${ceYear(t)}`;
  const sheet = `Sale_${MONTHS_EN[(t % 100) - 1]}${String(ceYear(t)).slice(2)}`;
  return {
    title: `SALE VOLUME · ${mon}`,
    fileName: `${sheet}_PTIT.xlsx`,
    sheets: [
      {
        name: sheet,
        blocks: [
          {
            title: `SALE VOLUME: ${mon}`,
            unit: `Days in month: ${d}`,
            head: ["Operator / Field", "Natural Gas (MMSCFD)", "Natural Gas (Billion BTU)", "Condensate (BPD)", "Crude Domestic (BPD)", "Crude Export (BPD)"],
            twoLabelColumns: false,
            rows,
            source: "Source: DMF",
          },
        ],
      },
    ],
  };
}

/** availableMonths: the months of year Y that DMF has published (from the years index) */
export function annualReport(records: SalesRecord[], Y: number, availableMonths: number[], level: FieldLevel = "group"): Report {
  const have = new Set(availableMonths.map((m) => Y * 100 + m));
  const all = Array.from({ length: 12 }, (_, i) => Y * 100 + i + 1);
  const groups = atLevel(group(records, have, "Field_EN"), level, false);
  const C = Y - 543;
  const block = (title: string, unit: string, pick: (v: Vol) => number, opts: { local?: boolean; areas?: readonly string[] } = {}) => {
    const rows: ReportRow[] = [];
    if (opts.local !== false) rows.push({ kind: "head", label: "LOCAL" });
    let total: (number | null)[] = all.map((t) => (have.has(t) ? 0 : null)).concat(0);
    const line = (ms: Record<number, Vol>) => {
      const v = all.map((t) => (have.has(t) ? (ms[t] ? pick(ms[t]) : 0) : null));
      return v.concat(v.reduce<number>((s, x) => s + (x ?? 0), 0));
    };
    for (const area of opts.areas ?? AREAS) {
      const gs = byArea(groups, area)
        .map((g) => ({ g, v: line(g.months) }))
        .filter((x) => Math.abs(x.v[12] ?? 0) > 1e-9);
      if (!gs.length) continue;
      const sub = total.map((_, i) => (total[i] == null ? null : gs.reduce((s, x) => s + (x.v[i] ?? 0), 0)));
      total = total.map((x, i) => (x == null ? null : x + (sub[i] ?? 0)));
      rows.push({ kind: "head", label: `  ${AREA_LABEL[area]}` });
      for (const x of gs) {
        rows.push({ field: x.g.name, values: x.v, flagged: x.g.flagged });
        for (const [raw, m] of detailOf(x.g, level)) {
          const v = line(m);
          if (Math.abs(v[12] ?? 0) > 1e-9) rows.push({ kind: "detail", field: `    ↳ ${raw}`, values: v });
        }
      }
      rows.push({ kind: "sub", label: "  Subtotal", values: sub });
    }
    rows.push({ kind: "total", field: "Total", values: total });
    return { block: { title, unit, head: ["", "Field", ...MONTHS_EN, "Total"], twoLabelColumns: true, rows, source: "Source: DMF" } as ReportBlock, total };
  };
  const gas = block(`NATURAL GAS: ${C}`, "Unit: Billion BTU", (v) => v[1] / 1e3);
  const gasM = block(`NATURAL GAS: ${C}`, "Unit: mmscf", (v) => v[0]);
  const cond = block(`CONDENSATE: ${C}`, "Unit: Thousand Barrels", (v) => v[2] / 1e3);
  const crude = block(`CRUDE: ${C}`, "Unit: Thousand Barrels", (v) => v[3] / 1e3);
  const exp = block(`CRUDE EXPORT: ${C}`, "Unit: Thousand Barrels", (v) => v[4] / 1e3, { local: false, areas: ["Offshore", "Onshore", ""] });
  exp.block.rows.push({
    kind: "total",
    field: "Crude Local + Export",
    values: crude.total.map((v, i) => (v == null ? null : v + (exp.total[i] ?? 0))),
  });
  const last = Math.max(...availableMonths, 0);
  return {
    title: `SALE VOLUME · ${C}${last && last < 12 ? ` (Jan–${MONTHS_EN[last - 1]})` : ""}`,
    fileName: `Sale_${C}_PTIT.xlsx`,
    sheets: [
      { name: String(C), blocks: [gas.block, cond.block, crude.block, exp.block] },
      { name: `${C}(mmscf)`, blocks: [gasM.block] },
    ],
  };
}

/** Rows for the Excel sheet, laid out like the PTIT workbooks */
export function sheetFor(report: Report): Sheet[] {
  return report.sheets.map((s) => {
    const two = s.blocks[0]?.twoLabelColumns ?? false;
    const rows: SheetRow[] = [{ cells: ["SALE  VOLUME"], bold: true }, { cells: [] }];
    for (const b of s.blocks) {
      rows.push({ cells: two ? ["", b.title] : [b.title], bold: true }, { cells: two ? ["", b.unit] : [b.unit] }, { cells: b.head, bold: true });
      for (const r of b.rows) {
        const lead = two ? [r.label ?? "", r.field ?? ""] : [r.label ?? ""];
        rows.push({ cells: [...lead, ...(r.values ?? [])], bold: r.kind === "head" || r.kind === "sub" || r.kind === "total" });
      }
      rows.push({ cells: two ? ["", b.source] : [b.source] }, { cells: [] }, { cells: [] });
    }
    return { name: s.name, rows, widths: two ? [12, 30, ...Array(13).fill(11)] : [46, 14, 16, 14, 16, 14] };
  });
}

/** Names still to check before sending: no PTIT name, or a proposed name not yet confirmed */
export function nameIssues(records: SalesRecord[], months: Set<number>) {
  const missing = new Set<string>();
  const proposed = new Set<string>();
  for (const r of records) {
    if (PRODUCT[r.ประเภทปิโตรเลียม] === undefined || !months.has(ym(r))) continue;
    if (!r.ชื่ออังกฤษ_ที่มา || r.ชื่ออังกฤษ_ที่มา === "ไม่มีในตารางชื่อ") missing.add(r.แหล่ง_ไฟล์ดิบ);
    else if (!nameOk(r)) proposed.add(`${r.แหล่ง_ไฟล์ดิบ} → ${r.Field_EN}`);
  }
  return { missing: Array.from(missing).sort(), proposed: Array.from(proposed).sort() };
}
