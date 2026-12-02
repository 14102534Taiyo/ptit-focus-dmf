import { ProductionRecord } from "@/types/hydrocarbon";
import { daysInMonth } from "@/lib/reporting";

const RATE_COLUMNS = [
  "ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)",
  "ก๊าซธรรมชาติ_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)",
  "ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)",
  "ก๊าซธรรมชาติเหลว_เทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)",
  "น้ำมันดิบ (บาร์เรล/วัน)",
  "รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)",
];

/**
 * DMF rates are per producing day. Some months are reported for part of the month only, including
 * two rows for one field (Apr 2565 and Mar 2566, concession → PSC). Converting every rate to a
 * calendar-day rate (rate × producing days ÷ days in month) lets rows of a month be added and
 * multiplied by calendar days. Full-month rows are returned unchanged. The record keeps its
 * "จำนวนวันที่ผลิต", which the averages use (see producingDaysOf).
 */
export function toCalendarDayRates(records: ProductionRecord[]): ProductionRecord[] {
  return records.map((record) => {
    const yearCE = Number(record.ปี) - 543;
    const daysInThisMonth = new Date(yearCE, Number(record.ลำดับเดือน), 0).getDate();
    const producingDays = Number(record.จำนวนวันที่ผลิต);
    // A missing or zero day count is left as reported rather than wiping the volume
    if (!(producingDays > 0 && producingDays < daysInThisMonth)) return record;

    const scaled = { ...record } as unknown as Record<string, unknown>;
    RATE_COLUMNS.forEach((column) => {
      scaled[column] = ((Number(scaled[column]) || 0) * producingDays) / daysInThisMonth;
    });
    return scaled as unknown as ProductionRecord;
  });
}

/** Days this DMF row produced in its month ("จำนวนวันที่ผลิต"); a missing count means the whole month. */
export function producingDaysOf(record: ProductionRecord): number {
  const days = daysInMonth(Number(record.ลำดับเดือน), Number(record.ปี));
  const reported = Number(record.จำนวนวันที่ผลิต);
  return reported > 0 ? Math.min(reported, days) : days;
}

/**
 * Producing days of several fields together in one month. Fields that ran the same number of days ran side by
 * side (G2N and G2S, 24 days each) and count once; different numbers of days mean DMF split the month between
 * them (a concession handover: 7 days under the old name, 24 under the new), so they add up. Never more than
 * the month. With equal days the group's rate is therefore the sum of its fields' rates.
 */
export function combinedDays(fieldDays: number[], monthDays: number): number {
  const distinct = Array.from(new Set(fieldDays.filter((days) => days > 0)));
  return Math.min(monthDays, distinct.reduce((sum, days) => sum + days, 0));
}

/**
 * Producing days per month for a set of rows that have output (callers drop zero rows). Rows of one field
 * follow each other within a month, so their days add up (capped at the month); fields combine as in
 * combinedDays. Keys are "year-month".
 */
export function monthlyProducingDays(records: ProductionRecord[], fieldOf: (record: ProductionRecord) => string) {
  const perMonth = new Map<string, Map<string, number>>();
  records.forEach((record) => {
    const month = `${Number(record.ปี)}-${Number(record.ลำดับเดือน)}`;
    const fields = perMonth.get(month) || new Map<string, number>();
    const field = fieldOf(record);
    fields.set(field, (fields.get(field) || 0) + producingDaysOf(record));
    perMonth.set(month, fields);
  });
  const result = new Map<string, number>();
  perMonth.forEach((fields, month) => {
    const [year, m] = month.split("-").map(Number);
    const cap = daysInMonth(m, year);
    result.set(month, combinedDays(Array.from(fields.values()).map((days) => Math.min(days, cap)), cap));
  });
  return result;
}
