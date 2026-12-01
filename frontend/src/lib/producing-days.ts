import { ProductionRecord } from "@/types/hydrocarbon";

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
 * multiplied by calendar days. Full-month rows are returned unchanged.
 */
export function toCalendarDayRates(records: ProductionRecord[]): ProductionRecord[] {
  return records.map((record) => {
    const yearCE = Number(record.ปี) - 543;
    const daysInMonth = new Date(yearCE, Number(record.ลำดับเดือน), 0).getDate();
    const producingDays = Number(record.จำนวนวันที่ผลิต);
    // A missing or zero day count is left as reported rather than wiping the volume
    if (!(producingDays > 0 && producingDays < daysInMonth)) return record;

    const scaled = { ...record } as unknown as Record<string, unknown>;
    RATE_COLUMNS.forEach((column) => {
      scaled[column] = ((Number(scaled[column]) || 0) * producingDays) / daysInMonth;
    });
    return scaled as unknown as ProductionRecord;
  });
}
