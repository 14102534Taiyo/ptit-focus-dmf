import { SalesRecord } from "@/types/hydrocarbon";
import { CRUDE } from "@/lib/sales-export";
import { CONDENSATE, GAS } from "@/lib/sales-executive";

/**
 * One field's month of sales, in the shape the visual Sales page draws from.
 * Units are the DMF file units: MMSCF, MMBTU, barrels and baht. LPG is left out.
 */
export interface VisualFieldMonth {
  gs: number; // gas MMSCF
  gb: number; // gas MMBTU
  cb: number; // condensate barrels
  ob: number; // crude barrels (domestic + export)
  ox: number; // crude exported, barrels
  gv: number; // gas value, baht
  cv: number; // condensate value
  ov: number; // crude value
  ox_v: number; // crude export value
  gr: number; // gas royalty
  cr: number; // condensate royalty
  orr: number; // crude royalty
  op: string; // operator of that month
  cf: number; // 1 when every row's operator is confirmed
}

export interface VisualField {
  /** PTIT English field name: the key that ties a field's rows together */
  f: string;
  /** Name shown on the page: the field name as DMF writes it */
  th: string;
  /** Every DMF name the field had */
  names: string[];
  /** True when DMF uses several names with nothing in common and the PTIT name is shown instead */
  matched: boolean;
  area: "Onshore" | "Offshore";
  m: Record<number, VisualFieldMonth>;
}

const n = (v: unknown) => Number(v) || 0;
const KIND: Record<string, "g" | "c" | "o"> = { [GAS]: "g", [CONDENSATE]: "c", [CRUDE]: "o" };

function commonPrefix(names: string[]) {
  if (!names.length) return "";
  let pre = names[0];
  for (const x of names.slice(1)) while (!x.startsWith(pre)) pre = pre.slice(0, -1);
  // Cut back to a separator so "สินภูฮ่อม_E5N" / "สินภูฮ่อม_EU1" gives "สินภูฮ่อม", not "สินภูฮ่อม_E"
  while (pre && names.some((x) => x.length > pre.length && !"_ -(".includes(x[pre.length]))) pre = pre.slice(0, -1);
  return pre.replace(/[\s_\-(]+$/, "").trim();
}

export function buildVisualFields(records: SalesRecord[]): VisualField[] {
  const map = new Map<string, VisualField & { raw: Map<number, Set<string>> }>();
  records.forEach((r) => {
    const kind = KIND[String(r.ประเภทปิโตรเลียม)];
    if (!kind) return;
    const stamp = n(r.ปี) * 100 + n(r.ลำดับเดือน);
    const raw = String(r.แหล่ง_ไฟล์ดิบ || "").trim();
    const key = String(r.Field_EN || raw).trim();
    if (!key) return;
    let field = map.get(key);
    if (!field) {
      const area = r.PTIT_Area === "Onshore" || (!r.PTIT_Area && String(r.พื้นที่ || "").includes("บนบก")) ? "Onshore" : "Offshore";
      field = { f: key, th: key, names: [], matched: false, area, m: {}, raw: new Map() };
      map.set(key, field);
    }
    if (!field.raw.has(stamp)) field.raw.set(stamp, new Set());
    field.raw.get(stamp)!.add(raw);
    const x = (field.m[stamp] ||= { gs: 0, gb: 0, cb: 0, ob: 0, ox: 0, gv: 0, cv: 0, ov: 0, ox_v: 0, gr: 0, cr: 0, orr: 0, op: "", cf: 1 });
    const value = n(r.มูลค่าการขาย_บาท);
    const royalty = n(r.ค่าภาคหลวง_บาท);
    if (kind === "g") {
      x.gs += n(r.ปริมาณการขาย_MMSCF);
      x.gb += n(r.ปริมาณการขาย_MMBTU);
      x.gv += value;
      x.gr += royalty;
    } else if (kind === "c") {
      x.cb += n(r.ปริมาณการขาย_บาร์เรล);
      x.cv += value;
      x.cr += royalty;
    } else {
      x.ob += n(r.ปริมาณการขาย_บาร์เรล);
      x.ox += n(r.ส่งออก_บาร์เรล);
      x.ov += value;
      x.ox_v += n(r.ส่งออก_มูลค่า_บาท);
      x.orr += royalty;
    }
    if (r.ผู้ดำเนินการ) x.op = String(r.ผู้ดำเนินการ);
    if (r.ผู้ดำเนินการ_สถานะ !== "confirmed") x.cf = 0;
  });
  return Array.from(map.values()).map(({ raw, ...field }) => {
    const last = Math.max(...Array.from(raw.keys()));
    const current = Array.from(raw.get(last) || []).sort();
    field.names = Array.from(new Set(Array.from(raw.values()).flatMap((s) => Array.from(s)))).sort();
    if (current.length === 1) field.th = current[0];
    else {
      const pre = commonPrefix(current);
      if (pre.length >= 3) field.th = pre;
      else field.matched = true;
    }
    return field;
  });
}
