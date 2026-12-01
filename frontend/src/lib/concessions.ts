import { ProductionRecord } from "@/types/hydrocarbon";

export interface Holder {
  name: string;
  nameTh: string;
  share: number;
  operator: boolean;
}

export interface ConcessionBlock {
  id: string;
  block: string;
  contract: string;
  area: "Onshore" | "Offshore";
  type: string;
  issued: string;
  remark: string;
  holders: Holder[];
  /** marked = DMF's "*", sole = the only holder, unknown = DMF marks none among several */
  operatorBasis: "marked" | "sole" | "unknown";
}

export interface ConcessionData {
  asOf: string;
  sourceUrl: string;
  blocks: ConcessionBlock[];
}

export interface OperatorChange {
  effective: string;
  block: string;
  fields: string;
  from: string;
  to: string;
  detail: string;
  sourceLabel: string;
  sourceUrl: string;
  /** How the change appears in production tables: the field and the short operator names */
  production?: { field: string; from: string; to: string };
}

export const OVERLAP_REMARK = "Thailand-Cambodia Overlapping Area";

export const operatorOf = (block: ConcessionBlock) => block.holders.find((h) => h.operator);

const THAI_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** "2025-08-01" → "1 ส.ค. 2568" */
export function thaiDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return year ? `${day} ${THAI_SHORT[month - 1]} ${year + 543}` : iso;
}

/** Block codes named in a production record, e.g. "B8/32 G4/43" or "14A-16A". */
function blockCodes(text: string) {
  return text.split(/\s+/).flatMap((token) => {
    const range = token.match(/^(\d+)A-(\d+)A$/);
    if (!range) return [token];
    const [from, to] = [Number(range[1]), Number(range[2])];
    return Array.from({ length: to - from + 1 }, (_, i) => `${from + i}A`);
  });
}

/** Producing fields per block ID, taken from the production data. */
export function fieldsByBlock(blocks: ConcessionBlock[], records: ProductionRecord[]) {
  const byCode = new Map<string, Set<string>>();
  records.forEach((record) => {
    const field = String(record.แหล่ง_ไฟล์ดิบ || "").trim();
    blockCodes(String(record.แปลง_ไฟล์ดิบ || "").trim()).forEach((code) => {
      if (!field || !code) return;
      if (!byCode.has(code)) byCode.set(code, new Set());
      byCode.get(code)!.add(field);
    });
  });
  const result = new Map<string, string[]>();
  blocks.forEach((block) => {
    // A "#" overlap-area entry shares its number with a producing block, but produces nothing itself
    if (block.remark === OVERLAP_REMARK) return;
    let fields = Array.from(byCode.get(block.block) || []);
    // E5 is listed twice: the Phu Horm area's output is reported under block EU1
    if (block.block === "E5" && block.remark === "Phu Horm Area") fields = Array.from(byCode.get("EU1") || []);
    result.set(block.id, fields.sort((a, b) => a.localeCompare(b, "th")));
  });
  return result;
}
