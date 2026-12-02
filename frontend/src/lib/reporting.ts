import { MatrixRow, ProductionMasterData, ProductionRecord } from "@/types/hydrocarbon";

export const THAI_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

export type ReportingPeriod = "monthly" | "annual";
export type ProductionMetricKey = keyof ProductionMasterData["matrices"];

const METRIC_COLUMNS: Record<ProductionMetricKey, string> = {
  gas_mmscfd: "ก๊าซธรรมชาติ (ล้านลบ.ฟุต/วัน)",
  condensate_bpd: "ก๊าซธรรมชาติเหลว (บาร์เรล/วัน)",
  crude_bpd: "น้ำมันดิบ (บาร์เรล/วัน)",
  total_boed: "รวมเทียบเท่าน้ำมันดิบ (บาร์เรล/วัน)",
};

const METRIC_UNITS: Record<ProductionMetricKey, string> = {
  gas_mmscfd: "MMSCFD",
  condensate_bpd: "BPD",
  crude_bpd: "BPD",
  total_boed: "BOED",
};

export function daysInMonth(month: number, yearBE: number): number {
  const yearCE = yearBE > 2400 ? yearBE - 543 : yearBE;
  return new Date(yearCE, month, 0).getDate();
}

/**
 * One key per producing field. DMF sometimes writes a field's block differently between months
 * ("B8/32" vs "B8/32 G4/43 G4/48"), so the block only separates fields that appear under
 * two blocks in the same month.
 */
function fieldKeyBuilder(records: ProductionRecord[]) {
  const nameKey = (record: ProductionRecord) =>
    `${record.PTIT_Region}\u0000${record.แหล่ง_ไฟล์ดิบ?.trim() || record.PTIT_Operator_Field}`;
  const blockOf = (record: ProductionRecord) => record.แปลง_ไฟล์ดิบ?.trim() || "";
  const seen = new Map<string, string>();
  const needsBlock = new Set<string>();
  records.forEach((record) => {
    const name = nameKey(record);
    const monthKey = `${name}\u0000${record.ปี}\u0000${record.ลำดับเดือน}`;
    const previous = seen.get(monthKey);
    if (previous === undefined) seen.set(monthKey, blockOf(record));
    else if (previous !== blockOf(record)) needsBlock.add(name);
  });
  return (record: ProductionRecord) => {
    const name = nameKey(record);
    return needsBlock.has(name) ? `${name}\u0000${blockOf(record)}` : name;
  };
}

export function productionMatricesForYear(
  records: ProductionRecord[],
  yearBE: number,
): ProductionMasterData["matrices"] {
  const yearRecords = records.filter((record) => Number(record.ปี) === yearBE);
  const activeMonths = Array.from(
    new Set(yearRecords.map((record) => Number(record.ลำดับเดือน))),
  ).sort((a, b) => a - b);

  const matrices = {} as ProductionMasterData["matrices"];
  const fieldKey = fieldKeyBuilder(yearRecords);

  (Object.keys(METRIC_COLUMNS) as ProductionMetricKey[]).forEach((metric) => {
    const metricColumn = METRIC_COLUMNS[metric];
    const groups = new Map<string, MatrixRow>();
    const groupOperators = new Map<string, Set<string>>();

    const latestMonth = new Map<string, number>();

    yearRecords.forEach((record) => {
      const fieldName = record.แหล่ง_ไฟล์ดิบ?.trim() || record.PTIT_Operator_Field;
      const concession = record.แปลง_ไฟล์ดิบ?.trim() || "";
      const key = fieldKey(record);
      let row = groups.get(key);
      if (!row) {
        row = {
          PTIT_Region: record.PTIT_Region,
          PTIT_Field_Name: fieldName,
          PTIT_Concession: concession,
          PTIT_Operator: "",
          PTIT_Group: record.PTIT_Operator_Field?.trim() || fieldName,
          PTIT_Operator_By_Month: {} as Record<number, string[]>,
          PTIT_Group_By_Month: {} as Record<number, string>,
          PTIT_Order: Number(record.PTIT_Order) || 99,
        };
        groups.set(key, row);
        groupOperators.set(key, new Set());
      }

      // A merged row shows the block and PTIT group as written in its newest month
      const month = Number(record.ลำดับเดือน);
      if (month >= (latestMonth.get(key) || 0)) {
        latestMonth.set(key, month);
        row.PTIT_Concession = concession;
        row.PTIT_Group = record.PTIT_Operator_Field?.trim() || fieldName;
      }

      row.PTIT_Group_By_Month[month] = record.PTIT_Operator_Field?.trim() || fieldName;

      const operator = record.ผู้ดำเนินการ?.trim();
      if (operator) (row.PTIT_Operator_By_Month[month] ||= []).push(operator);
      if (operator) groupOperators.get(key)?.add(operator);
      // Records hold calendar-day rates (toCalendarDayRates), so rate × calendar days = DMF rate × producing days
      const value = Number(record[metricColumn as keyof ProductionRecord]) || 0;
      const calendarDays = daysInMonth(month, yearBE);
      const volumes = (row.PTIT_Volume_By_Month ||= {}) as Record<number, number>;
      volumes[month] = (volumes[month] || 0) + value * calendarDays;
      // Producing days as DMF reports them; split periods of the field add up, a zero report adds nothing
      const reported = Number(record.จำนวนวันที่ผลิต);
      const producing = reported > 0 ? Math.min(reported, calendarDays) : calendarDays;
      const active = (row.PTIT_Active_By_Month ||= {}) as Record<number, number>;
      active[month] = Math.min(calendarDays, (active[month] || 0) + (value > 0 ? producing : 0));
    });

    const rows = Array.from(groups.entries()).map(([key, row]) => {
      row.PTIT_Operator = Array.from(groupOperators.get(key) || []).join(", ");
      let totalVolume = 0;
      let dataDays = 0;
      const volumes = (row.PTIT_Volume_By_Month || {}) as Record<number, number>;
      const actives = (row.PTIT_Active_By_Month || {}) as Record<number, number>;
      activeMonths.forEach((month) => {
        if (volumes[month] === undefined) return;
        const days = actives[month] || 0;
        // Month value = Σ(DMF rate × producing days) ÷ Σ producing days (G2N Mar 2566: 24 days → 108,731)
        row[THAI_MONTHS[month - 1]] = days > 0 ? volumes[month] / days : 0;
        totalVolume += volumes[month];
        // Months with no output add no days
        dataDays += days;
      });
      row["วันที่มีข้อมูล"] = dataDays;
      row["เฉลี่ยทั้งปี"] = dataDays > 0 ? totalVolume / dataDays : 0;
      row["สะสมทั้งปี"] =
        totalVolume /
        (metric === "gas_mmscfd" ? 1000 : 1_000_000);
      return row;
    });

    rows.sort((a, b) => {
      const regionOrder = (a.PTIT_Region === "Onshore" ? 0 : 1) -
        (b.PTIT_Region === "Onshore" ? 0 : 1);
      return regionOrder ||
        a.PTIT_Order - b.PTIT_Order ||
        a.PTIT_Field_Name.localeCompare(b.PTIT_Field_Name);
    });

    matrices[metric] = {
      column_name: metricColumn,
      unit: METRIC_UNITS[metric],
      rows,
    };
  });

  return matrices;
}

export function productionSummary(
  records: ProductionRecord[],
  yearBE: number,
  period: ReportingPeriod,
  monthName: string,
) {
  const yearRecords = records.filter((record) => Number(record.ปี) === yearBE);
  const displayedRecords =
    period === "monthly"
      ? yearRecords.filter((record) => record.เดือน === monthName)
      : yearRecords;
  const months = Array.from(
    new Set(yearRecords.map((record) => Number(record.ลำดับเดือน))),
  );
  const days = period === "monthly"
    ? daysInMonth(
        Number(displayedRecords[0]?.ลำดับเดือน) || 1,
        yearBE,
      )
    : months.reduce((sum, month) => sum + daysInMonth(month, yearBE), 0);

  const volumeAndRate = (column: string) => {
    const volume = displayedRecords.reduce((sum, record) => {
      const rate = Number(record[column as keyof ProductionRecord]) || 0;
      const recordDays =
        period === "monthly"
          ? days
          : daysInMonth(Number(record.ลำดับเดือน), yearBE);
      return sum + rate * recordDays;
    }, 0);
    return {
      averageRate: days > 0 ? volume / days : 0,
      volume,
    };
  };

  const gas = volumeAndRate(METRIC_COLUMNS.gas_mmscfd);
  const condensate = volumeAndRate(METRIC_COLUMNS.condensate_bpd);
  const crude = volumeAndRate(METRIC_COLUMNS.crude_bpd);
  const boed = volumeAndRate(METRIC_COLUMNS.total_boed);

  return {
    records: displayedRecords,
    gasRate: gas.averageRate,
    condensateRate: condensate.averageRate,
    crudeRate: crude.averageRate,
    boedRate: boed.averageRate,
    gasVolumeBcf: gas.volume / 1000,
    condensateVolumeMillionBarrels: condensate.volume / 1_000_000,
    crudeVolumeMillionBarrels: crude.volume / 1_000_000,
    boeVolumeMillion: boed.volume / 1_000_000,
    activeFields: new Set(displayedRecords.map(fieldKeyBuilder(yearRecords))).size,
    concessions: new Set(displayedRecords.map((record) => record.แปลง_ไฟล์ดิบ)).size,
    operators: new Set(displayedRecords.map((record) => record.ผู้ดำเนินการ)).size,
    yearDays: days,
    monthCount: period === "annual" ? months.length : 1,
    isCompleteYear: months.includes(12),
  };
}
