import { ProductionRecord } from "@/types/hydrocarbon";
import { daysInMonth } from "@/lib/reporting";
import { monthLabel, withoutOperator } from "@/lib/operator-history";
import { combinedDays, producingDaysOf } from "@/lib/producing-days";

export type PivotDimension =
  | "ptit"
  | "แหล่ง_ไฟล์ดิบ"
  | "ผู้ดำเนินการ"
  | "แอ่งปิโตรเลียม"
  | "ประเภทสัญญา"
  | "พื้นที่"
  | "แปลง_ไฟล์ดิบ";

export type PivotValueMode = "rate" | "volume";

export interface PivotPeriod {
  /** Month number in a monthly pivot, Buddhist year in an annual one */
  key: number;
  label: string;
  /** Calendar days of the months with data */
  days: number;
  monthCount: number;
}

/**
 * Daily production per period key (a month number, or a year).
 * rate = volume ÷ producing days, where volume = DMF rate × producing days.
 */
export interface RateSet {
  /** Daily rate shown: volume ÷ producing days (0 where the row produced nothing) */
  rates: Record<number, number>;
  /** Volume in rate-days (DMF rate × producing days); adds up across rows */
  volume?: Record<number, number>;
  /** Producing days in the period, the divisor of the rate */
  active?: Record<number, number>;
  /** Calendar days of the months with data, the most producing days can be */
  days?: Record<number, number>;
}

export interface PivotRow extends RateSet {
  key: string;
  label: string;
  /** Fields inside a PTIT group; filled only when the group holds more than one */
  children: PivotRow[];
  /** Every field of a PTIT group, used to match the same field in another year */
  fields?: PivotRow[];
  /** Rows folded into a combined row ("others" or the total) */
  members?: PivotRow[];
}

const emptyRow = (key: string, label: string): PivotRow => ({ key, label, rates: {}, children: [] });

/** Volume of one period key, also for sets that only carry a rate. */
export const volumeOf = (set: RateSet, key: number) =>
  set.volume?.[key] ?? (set.rates[key] || 0) * (set.active?.[key] ?? set.days?.[key] ?? 1);

/**
 * Adds rows together. Volumes add up. For a month, rows that produced the same number of days ran together
 * and count once, different numbers of days were consecutive and add up (see combinedDays). For a year the
 * longest row stands for the whole set.
 */
export function sumRateSets(sets: RateSet[]): Required<RateSet> {
  const volume: Record<number, number> = {};
  const days: Record<number, number> = {};
  const spans: Record<number, number[]> = {};
  sets.forEach((set) =>
    Object.keys(set.rates).forEach((k) => {
      const key = Number(k);
      volume[key] = (volume[key] || 0) + volumeOf(set, key);
      days[key] = Math.max(days[key] || 0, set.days?.[key] ?? 0);
      (spans[key] ||= []).push(set.active?.[key] ?? set.days?.[key] ?? 0);
    }),
  );
  const active: Record<number, number> = {};
  const rates: Record<number, number> = {};
  Object.keys(volume).forEach((k) => {
    const key = Number(k);
    active[key] = key <= 12 ? combinedDays(spans[key], days[key] || Math.max(...spans[key])) : Math.max(0, ...spans[key]);
    rates[key] = active[key] ? volume[key] / active[key] : 0;
  });
  return { rates, volume, active, days };
}

/** What is left of a total after taking the parts out (the "others" row). */
export function subtractRateSets(all: RateSet, parts: RateSet[]): RateSet {
  const volume: Record<number, number> = {};
  const rates: Record<number, number> = {};
  Object.keys(all.rates).forEach((k) => {
    const key = Number(k);
    volume[key] = volumeOf(all, key) - parts.reduce((sum, part) => sum + (part.rates[key] !== undefined ? volumeOf(part, key) : 0), 0);
    const span = all.active?.[key] ?? 0;
    rates[key] = span ? volume[key] / span : 0;
  });
  return { rates, volume, active: all.active, days: all.days };
}

export function sumPivotRows(rows: PivotRow[]): PivotRow {
  return { key: "total", label: "total", ...sumRateSets(rows), children: [] };
}

/** Records must already hold calendar-day rates (see producing-days.ts). */
export function buildPivot(
  records: ProductionRecord[],
  dimension: PivotDimension,
  metric: string,
  by: "month" | "year" = "month",
) {
  const yearBE = Number(records[0]?.ปี) || 0;
  const monthsOf = new Map<number, Set<number>>();
  records.forEach((r) => {
    const year = Number(r.ปี);
    if (!monthsOf.has(year)) monthsOf.set(year, new Set());
    monthsOf.get(year)!.add(Number(r.ลำดับเดือน));
  });
  const daysOf = (year: number) =>
    Array.from(monthsOf.get(year) || []).reduce((sum, m) => sum + daysInMonth(m, year), 0);
  const periods: PivotPeriod[] =
    by === "year"
      ? Array.from(monthsOf.keys())
          .sort((a, b) => a - b)
          .map((year) => {
            const monthCount = monthsOf.get(year)!.size;
            return { key: year, label: `${year}${monthCount < 12 ? "*" : ""}`, days: daysOf(year), monthCount };
          })
      : Array.from(monthsOf.get(yearBE) || [])
          .sort((a, b) => a - b)
          .map((m) => ({ key: m, label: monthLabel(m), days: daysInMonth(m, yearBE), monthCount: 1 }));
  const groups = new Map<string, Omit<PivotRow, "fields"> & { fields: Map<string, PivotRow> }>();
  // Per row and period key: volume per month, and per month the days each field produced
  const tally = new Map<PivotRow, Record<number, Map<string, { volume: number; fields: Map<string, number> }>>>();
  const add = (row: PivotRow, key: number, record: ProductionRecord, fieldName: string, rate: number) => {
    const ym = `${Number(record.ปี)}-${Number(record.ลำดับเดือน)}`;
    let byKey = tally.get(row);
    if (!byKey) tally.set(row, (byKey = {}));
    const months = (byKey[key] ||= new Map());
    const entry = months.get(ym) || { volume: 0, fields: new Map<string, number>() };
    entry.volume += rate * daysInMonth(Number(record.ลำดับเดือน), Number(record.ปี));
    // A row with no output (zero) adds no producing days
    entry.fields.set(fieldName, (entry.fields.get(fieldName) || 0) + (rate > 0 ? producingDaysOf(record) : 0));
    months.set(ym, entry);
  };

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
    const monthRate = Number(raw[metric]) || 0;
    const key = by === "year" ? Number(record.ปี) : Number(record.ลำดับเดือน);
    add(group as unknown as PivotRow, key, record, field, monthRate);
    if (dimension === "ptit") {
      let child = group.fields.get(field);
      if (!child) {
        child = emptyRow(`${label}|${field}`, field);
        group.fields.set(field, child);
      }
      add(child, key, record, field, monthRate);
    }
  });

  tally.forEach((byKey, row) => {
    row.volume = {};
    row.active = {};
    row.days = {};
    Object.entries(byKey).forEach(([k, months]) => {
      const key = Number(k);
      let volume = 0;
      let active = 0;
      let calendar = 0;
      months.forEach((entry, ym) => {
        const [y, m] = ym.split("-").map(Number);
        const cap = daysInMonth(m, y);
        volume += entry.volume;
        calendar += cap;
        // Split periods of one field add up; fields of the row combine (equal days ran together)
        active += combinedDays(Array.from(entry.fields.values()).map((days) => Math.min(days, cap)), cap);
      });
      row.volume![key] = volume;
      row.active![key] = active;
      row.days![key] = calendar;
      row.rates[key] = active ? volume / active : 0;
    });
  });

  const rows: PivotRow[] = Array.from(groups.values()).map(({ fields, ...row }) => ({
    ...row,
    fields: Array.from(fields.values()),
    children: fields.size > 1 ? Array.from(fields.values()) : [],
  }));
  return { rows, periods, yearBE };
}

const asSet = (row: RateSet): RateSet => ({ rates: row.rates, volume: row.volume, active: row.active, days: row.days });

/** Rates of one pivot indexed by group key and field key. */
export function indexPivot(rows: PivotRow[]) {
  const index = new Map<string, RateSet>();
  rows.forEach((row) => {
    index.set(row.key, asSet(row));
    row.fields?.forEach((field) => index.set(field.key, asSet(field)));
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
export function matchRates(row: PivotRow, index: Map<string, RateSet>): RateSet | undefined {
  const filtered = row.fields && row.children.length > 0 && row.children.length < row.fields.length;
  const parts = row.members || (filtered ? row.children : undefined);
  if (!parts) return index.get(row.key);
  const found = parts.map((part) => matchRates(part, index)).filter(Boolean) as RateSet[];
  return found.length ? sumRateSets(found) : undefined;
}

export function combineRows(key: string, label: string, members: PivotRow[]): PivotRow {
  return { key, label, ...sumRateSets(members), children: [], members };
}

/** Keeps matching groups; when only some fields match, the group is re-summed from those. */
export function filterPivot(rows: PivotRow[], query: string): PivotRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  const matches = (row: PivotRow) => row.label.toLowerCase().includes(q);
  return rows.flatMap((row) => {
    if (matches(row)) return [row];
    const children = row.children.filter(matches);
    return children.length ? [{ ...row, ...sumRateSets(children), children }] : [];
  });
}

export function pivotMath(periods: PivotPeriod[], metric: string) {
  const divisor = metric.startsWith("ก๊าซธรรมชาติ (") ? 1000 : 1_000_000;
  const shown = (row: RateSet, p: PivotPeriod) => row.rates[p.key] !== undefined;
  const volume = (row: RateSet) => periods.reduce((sum, p) => sum + (shown(row, p) ? volumeOf(row, p.key) : 0), 0);
  const activeDays = (row: RateSet) => periods.reduce((sum, p) => sum + (shown(row, p) ? row.active?.[p.key] ?? 0 : 0), 0);
  return {
    /** Volume ÷ producing days over the shown periods; months with no output add no days */
    average: (row: RateSet) => (activeDays(row) ? volume(row) / activeDays(row) : 0),
    cumulative: (row: RateSet) => volume(row) / divisor,
    periodVolume: (row: RateSet, p: PivotPeriod) => (shown(row, p) ? volumeOf(row, p.key) : 0) / divisor,
    volume,
  };
}
