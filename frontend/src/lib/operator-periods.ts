import { ProductionRecord, SalesRecord } from "@/types/hydrocarbon";
import { UNKNOWN_OPERATOR, monthLabel, withoutOperator } from "@/lib/operator-history";

export const HISTORY_PATH = "frontend/src/data/operator_history.json";
export const HISTORY_LOG_PATH = "frontend/src/data/operator_change_log.json";

/** The operator of one field for a stretch of months. Months outside every period keep the mapping's operator. */
export interface OperatorPeriod {
  id: string;
  /** Field name as DMF writes it (แหล่ง_ไฟล์ดิบ) */
  field: string;
  block?: string;
  /** "2568-08" = Aug 2568 (Buddhist year). Empty = from the first month of data / still current. */
  from?: string;
  to?: string;
  /** Short name shown in tables, e.g. "MH Energy" */
  operator: string;
  /** Registered company name, matched against the DMF rights-holder list */
  legalName?: string;
  note?: string;
  sourceLabel?: string;
  sourceUrl?: string;
  /** PTIT English field name (Field Name [PEIT]); the Sales page matches periods on it */
  fieldEn?: string;
  /** "draft" = copied from older mappings without evidence; still to be confirmed. Absent = confirmed. */
  status?: "draft";
}

export interface OperatorHistoryFile {
  periods: OperatorPeriod[];
}

export interface OperatorLogEntry {
  at: string;
  by: string;
  action: "add" | "change" | "remove";
  field: string;
  before?: OperatorPeriod;
  after?: OperatorPeriod;
  reason?: string;
}

/** A change of operator, derived from two neighbouring periods; shown on the concessions page. */
export interface OperatorChange {
  /** ISO date in the Gregorian calendar */
  effective: string;
  block: string;
  fields: string;
  from: string;
  to: string;
  detail: string;
  sourceLabel: string;
  sourceUrl: string;
}

export const parseYm = (ym?: string): number | null => {
  const match = /^(\d{4})-(\d{2})$/.exec(ym || "");
  return match ? Number(match[1]) * 100 + Number(match[2]) : null;
};
export const toYm = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;
export const stampText = (stamp: number) => `${monthLabel(stamp % 100)} ${Math.floor(stamp / 100)}`;
export const ymText = (ym?: string) => {
  const stamp = parseYm(ym);
  return stamp ? stampText(stamp) : "";
};
export const newPeriodId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const low = (p: OperatorPeriod) => parseYm(p.from) ?? 0;
const high = (p: OperatorPeriod) => parseYm(p.to) ?? 999912;
const isUnknown = (operator: string | undefined) => !operator || operator.trim() === "" || operator.trim() === UNKNOWN_OPERATOR;
const fieldOf = (record: ProductionRecord) => String(record.แหล่ง_ไฟล์ดิบ || record.PTIT_Operator_Field || "").trim();
const stampOf = (record: ProductionRecord) => Number(record.ปี) * 100 + Number(record.ลำดับเดือน);

export function groupByField(periods: OperatorPeriod[]) {
  const byField = new Map<string, OperatorPeriod[]>();
  periods.forEach((p) => {
    const key = p.field.trim();
    byField.set(key, [...(byField.get(key) || []), p]);
  });
  byField.forEach((list) => list.sort((a, b) => low(a) - low(b)));
  return byField;
}

/** Problems that must be fixed before saving. */
export function validatePeriods(periods: OperatorPeriod[]): string[] {
  const problems: string[] = [];
  periods.forEach((p) => {
    const label = `${p.field || "(ไม่มีชื่อแหล่ง)"} ${ymText(p.from) || "ตั้งแต่ต้น"}–${ymText(p.to) || "ปัจจุบัน"}`;
    if (!p.field.trim()) problems.push("มีช่วงที่ไม่ได้ระบุชื่อแหล่ง");
    if (!p.operator.trim()) problems.push(`${label}: ยังไม่ได้ใส่ชื่อผู้ดำเนินการ`);
    if (p.from && parseYm(p.from) === null) problems.push(`${label}: วันที่เริ่มไม่ถูกต้อง`);
    if (p.to && parseYm(p.to) === null) problems.push(`${label}: วันที่สิ้นสุดไม่ถูกต้อง`);
    if (low(p) > high(p)) problems.push(`${label}: วันที่เริ่มอยู่หลังวันที่สิ้นสุด`);
    if (p.sourceUrl && !/^https?:\/\//i.test(p.sourceUrl.trim())) problems.push(`${label}: ลิงก์แหล่งอ้างอิงต้องขึ้นต้นด้วย http หรือ https`);
  });
  groupByField(periods).forEach((list, field) => {
    for (let i = 1; i < list.length; i++) {
      if (low(list[i]) <= high(list[i - 1])) problems.push(`${field}: ช่วง "${list[i - 1].operator}" กับ "${list[i].operator}" ซ้อนกัน`);
    }
  });
  return Array.from(new Set(problems));
}

/** Gives every record the operator of its month. The PTIT group name keeps its field part. */
export function applyOperatorPeriods(records: ProductionRecord[], periods: OperatorPeriod[]): ProductionRecord[] {
  const byField = groupByField(periods);
  if (!byField.size) return records;
  return records.map((record) => {
    const list = byField.get(fieldOf(record));
    if (!list) return record;
    const stamp = stampOf(record);
    const period = list.find((p) => stamp >= low(p) && stamp <= high(p));
    if (!period) return record;
    return {
      ...record,
      ผู้ดำเนินการ: period.operator,
      PTIT_Operator_Field: `${period.operator} / ${withoutOperator(record.PTIT_Operator_Field || fieldOf(record))}`,
    };
  });
}

/** Operator changes found in the periods, newest first. */
export function derivedChanges(periods: OperatorPeriod[]): OperatorChange[] {
  const changes: OperatorChange[] = [];
  groupByField(periods).forEach((list, field) => {
    for (let i = 1; i < list.length; i++) {
      const before = list[i - 1];
      const after = list[i];
      const start = parseYm(after.from);
      if (!start || before.operator === after.operator) continue;
      const year = Math.floor(start / 100) - 543;
      changes.push({
        effective: `${year}-${String(start % 100).padStart(2, "0")}-01`,
        block: after.block || before.block || "",
        fields: field,
        from: before.legalName || before.operator,
        to: after.legalName || after.operator,
        detail: after.note || "",
        sourceLabel: after.sourceLabel || "",
        sourceUrl: after.sourceUrl || "",
      });
    }
  });
  return changes.sort((a, b) => b.effective.localeCompare(a.effective));
}

export interface FieldInfo {
  field: string;
  region: string;
  /** Blocks as DMF writes them in the production files, e.g. "B8/32 G4/43 G4/48" */
  blocks: string[];
  /** Latest PTIT group, without the operator */
  group: string;
  /** Every month the field has data, as year*100+month */
  stamps: number[];
  /** Operator named by the mapping for each of those months */
  defaults: Record<number, string>;
}

export function summarizeFields(records: ProductionRecord[]): FieldInfo[] {
  const map = new Map<string, FieldInfo & { latest: number }>();
  records.forEach((record) => {
    const field = fieldOf(record);
    if (!field) return;
    const stamp = stampOf(record);
    let info = map.get(field);
    if (!info) {
      info = { field, region: record.PTIT_Region, blocks: [], group: "", stamps: [], defaults: {}, latest: 0 };
      map.set(field, info);
    }
    const block = String(record.แปลง_ไฟล์ดิบ || "").trim();
    if (block && !info.blocks.includes(block)) info.blocks.push(block);
    const operator = String(record.ผู้ดำเนินการ || "").trim();
    if (info.defaults[stamp] === undefined) {
      info.stamps.push(stamp);
      info.defaults[stamp] = operator;
    } else if (isUnknown(info.defaults[stamp]) && !isUnknown(operator)) {
      info.defaults[stamp] = operator;
    }
    if (stamp >= info.latest) {
      info.latest = stamp;
      info.group = withoutOperator(String(record.PTIT_Operator_Field || field));
      info.region = record.PTIT_Region || info.region;
    }
  });
  return Array.from(map.values()).map(({ latest, ...info }) => ({ ...info, stamps: info.stamps.sort((a, b) => a - b) }));
}

export interface OperatorRun {
  operator: string;
  from: number;
  to: number;
  months: number;
  /** "period" when a recorded period decides it, "mapping" when the mapping's operator stands */
  source: "period" | "mapping";
  known: boolean;
  periodId?: string;
}

export function effectiveRuns(info: FieldInfo, list: OperatorPeriod[] = []): OperatorRun[] {
  const runs: OperatorRun[] = [];
  info.stamps.forEach((stamp) => {
    const period = list.find((p) => stamp >= low(p) && stamp <= high(p));
    const operator = period ? period.operator : info.defaults[stamp] || UNKNOWN_OPERATOR;
    const source = period ? "period" : "mapping";
    const last = runs[runs.length - 1];
    if (last && last.operator === operator && last.source === source && last.periodId === period?.id) {
      last.to = stamp;
      last.months += 1;
    } else {
      runs.push({ operator, from: stamp, to: stamp, months: 1, source, known: !isUnknown(operator), periodId: period?.id });
    }
  });
  return runs;
}

export function coverage(infos: FieldInfo[], periods: OperatorPeriod[]) {
  const byField = groupByField(periods);
  let known = 0;
  let total = 0;
  const gaps: { info: FieldInfo; months: number }[] = [];
  infos.forEach((info) => {
    const runs = effectiveRuns(info, byField.get(info.field));
    const missing = runs.filter((r) => !r.known).reduce((sum, r) => sum + r.months, 0);
    total += info.stamps.length;
    known += info.stamps.length - missing;
    if (missing) gaps.push({ info, months: missing });
  });
  return { known, total, gaps, percent: total ? (known / total) * 100 : 100 };
}

export type OperatorStatus = "confirmed" | "draft" | "mapping";

/**
 * Sales rows get the operator of their month from the same history as production: a period matches on the PTIT
 * English field name (fieldEn) or on the DMF field name. Months no period covers keep the sales mapping's operator.
 */
export function applySalesOperatorPeriods(records: SalesRecord[], periods: OperatorPeriod[]): SalesRecord[] {
  const byKey = new Map<string, OperatorPeriod[]>();
  periods.forEach((p) => {
    [p.fieldEn, p.field].forEach((key) => {
      const k = key?.trim();
      if (k) byKey.set(k, [...(byKey.get(k) || []), p]);
    });
  });
  return records.map((record) => {
    const stamp = Number(record.ปี) * 100 + Number(record.ลำดับเดือน);
    const candidates = [
      ...(byKey.get(String(record.Field_EN || "").trim()) || []),
      ...(byKey.get(String(record.แหล่ง_ไฟล์ดิบ || "").trim()) || []),
    ];
    // A confirmed period beats a draft one for the same month
    const inMonth = candidates.filter((p) => stamp >= low(p) && stamp <= high(p));
    const period = inMonth.find((p) => p.status !== "draft") || inMonth[0];
    if (!period) return { ...record, ผู้ดำเนินการ_สถานะ: "mapping" as OperatorStatus };
    const field = record.Field_EN || record.แหล่ง_ไฟล์ดิบ;
    return {
      ...record,
      ผู้ดำเนินการ: period.operator,
      Operator_Field_EN: `${period.operator} / ${field}`,
      ผู้ดำเนินการ_สถานะ: (period.status === "draft" ? "draft" : "confirmed") as OperatorStatus,
    };
  });
}
