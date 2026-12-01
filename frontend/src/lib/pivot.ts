import { ProductionRecord } from "@/types/hydrocarbon";
import { daysInMonth } from "@/lib/reporting";
import { withoutOperator } from "@/lib/operator-history";

export type PivotDimension =
  | "ptit"
  | "แหล่ง_ไฟล์ดิบ"
  | "ผู้ดำเนินการ"
  | "แอ่งปิโตรเลียม"
  | "ประเภทสัญญา"
  | "พื้นที่"
  | "แปลง_ไฟล์ดิบ";

export type PivotValueMode = "rate" | "volume";

export interface PivotRow {
  key: string;
  label: string;
  /** Sum of calendar-day rates per month number */
  rates: Record<number, number>;
  /** Fields inside a PTIT group; filled only when the group holds more than one */
  children: PivotRow[];
  /** Every field of a PTIT group, used to match the same field in another year */
  fields?: PivotRow[];
  /** Rows folded into a combined row ("others" or the total) */
  members?: PivotRow[];
}

const emptyRow = (key: string, label: string): PivotRow => ({ key, label, rates: {}, children: [] });

const addRate = (row: Pick<PivotRow, "rates">, month: number, rate: number) => {
  row.rates[month] = (row.rates[month] || 0) + rate;
};

export function sumPivotRows(rows: PivotRow[]): PivotRow {
  const total = emptyRow("total", "total");
  rows.forEach((row) =>
    Object.entries(row.rates).forEach(([month, rate]) => addRate(total, Number(month), rate)),
  );
  return total;
}

/** Records must already hold calendar-day rates (see producing-days.ts). */
export function buildPivot(records: ProductionRecord[], dimension: PivotDimension, metric: string) {
  const months = Array.from(new Set(records.map((r) => Number(r.ลำดับเดือน)))).sort((a, b) => a - b);
  const yearBE = Number(records[0]?.ปี) || 0;
  const groups = new Map<string, Omit<PivotRow, "fields"> & { fields: Map<string, PivotRow> }>();

  records.forEach((record) => {
    const raw = record as unknown as Record<string, unknown>;
    const field = String(record.แหล่ง_ไฟล์ดิบ || record.PTIT_Operator_Field || "ไม่ระบุ").trim();
    const label =
      dimension === "ptit"
        ? withoutOperator(String(record.PTIT_Operator_Field || field).trim())
        : String(raw[dimension] || "ไม่ระบุ").trim();
    let group = groups.get(label);
    if (!group) {
      group = { ...emptyRow(label, label), fields: new Map() };
      groups.set(label, group);
    }
    const month = Number(record.ลำดับเดือน);
    const rate = Number(raw[metric]) || 0;
    addRate(group, month, rate);
    if (dimension === "ptit") {
      let child = group.fields.get(field);
      if (!child) {
        child = emptyRow(`${label}|${field}`, field);
        group.fields.set(field, child);
      }
      addRate(child, month, rate);
    }
  });

  const rows: PivotRow[] = Array.from(groups.values()).map(({ fields, ...row }) => ({
    ...row,
    fields: Array.from(fields.values()),
    children: fields.size > 1 ? Array.from(fields.values()) : [],
  }));
  return { rows, months, yearBE };
}

/** Rates of one pivot indexed by group key and field key. */
export function indexPivot(rows: PivotRow[]) {
  const index = new Map<string, Record<number, number>>();
  rows.forEach((row) => {
    index.set(row.key, row.rates);
    row.fields?.forEach((field) => index.set(field.key, field.rates));
  });
  return index;
}

/**
 * Files another year's records under this year's PTIT group for every field that still exists,
 * so a spelling or mapping gap in that year (e.g. Benchamas 2568) does not split the comparison.
 */
export function alignPtitGroups(records: ProductionRecord[], reference: ProductionRecord[]) {
  const groupOf = new Map<string, string>();
  [...reference]
    .sort((a, b) => Number(a.ลำดับเดือน) - Number(b.ลำดับเดือน))
    .forEach((r) => groupOf.set(String(r.แหล่ง_ไฟล์ดิบ).trim(), r.PTIT_Operator_Field));
  return records.map((record) => {
    const group = groupOf.get(String(record.แหล่ง_ไฟล์ดิบ).trim());
    return group ? { ...record, PTIT_Operator_Field: group } : record;
  });
}

/**
 * The same row's rates in another period. A whole group is matched as a group, so fields it had
 * then but not now still count; filtered and combined rows are rebuilt from their parts.
 * Returns undefined when nothing matches.
 */
export function matchRates(
  row: PivotRow,
  index: Map<string, Record<number, number>>,
): Record<number, number> | undefined {
  const filtered = row.fields && row.children.length > 0 && row.children.length < row.fields.length;
  const parts = row.members || (filtered ? row.children : undefined);
  if (!parts) return index.get(row.key);
  const found = parts.map((part) => matchRates(part, index)).filter(Boolean) as Record<number, number>[];
  if (!found.length) return undefined;
  return sumPivotRows(found.map((rates) => ({ key: "", label: "", rates, children: [] }))).rates;
}

export function combineRows(key: string, label: string, members: PivotRow[]): PivotRow {
  return { key, label, rates: sumPivotRows(members).rates, children: [], members };
}

/** Keeps matching groups; when only some fields match, the group is re-summed from those. */
export function filterPivot(rows: PivotRow[], query: string): PivotRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  const matches = (row: PivotRow) => row.label.toLowerCase().includes(q);
  return rows.flatMap((row) => {
    if (matches(row)) return [row];
    const children = row.children.filter(matches);
    return children.length ? [{ ...row, rates: sumPivotRows(children).rates, children }] : [];
  });
}

export function pivotMath(months: number[], yearBE: number, metric: string) {
  const divisor = metric.startsWith("ก๊าซธรรมชาติ (") ? 1000 : 1_000_000;
  const totalDays = months.reduce((sum, m) => sum + daysInMonth(m, yearBE), 0);
  const volume = (row: PivotRow) =>
    months.reduce((sum, m) => sum + (row.rates[m] || 0) * daysInMonth(m, yearBE), 0);
  return {
    /** Day-weighted average rate over the shown months */
    average: (row: PivotRow) => (totalDays ? volume(row) / totalDays : 0),
    cumulative: (row: PivotRow) => volume(row) / divisor,
    monthVolume: (row: PivotRow, m: number) => ((row.rates[m] || 0) * daysInMonth(m, yearBE)) / divisor,
    volume,
  };
}
