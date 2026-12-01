import { ProductionRecord } from "@/types/hydrocarbon";
import { OperatorChange } from "@/lib/concessions";
import { withoutOperator } from "@/lib/operator-history";
import changesRaw from "@/data/operator_changes.json";

/**
 * The mapping file names today's operator for every year. For each recorded change, months before
 * its effective month get the previous operator back (e.g. Nam Phong: ExxonMobil until Jul 2568).
 * With several changes to one field, the earliest one after a record's month applies.
 */
export function applyOperatorChanges(
  records: ProductionRecord[],
  changes: OperatorChange[] = changesRaw as OperatorChange[],
): ProductionRecord[] {
  const dated = changes
    .filter((change) => change.production)
    .map((change) => {
      const [year, month] = change.effective.split("-").map(Number);
      return { ...change.production!, stamp: (year + 543) * 100 + month };
    })
    .sort((a, b) => a.stamp - b.stamp);
  if (!dated.length) return records;

  return records.map((record) => {
    const stamp = Number(record.ปี) * 100 + Number(record.ลำดับเดือน);
    const field = String(record.แหล่ง_ไฟล์ดิบ || "").trim();
    const change = dated.find((c) => c.field === field && stamp < c.stamp);
    if (!change) return record;
    return {
      ...record,
      ผู้ดำเนินการ: change.from,
      PTIT_Operator_Field: `${change.from} / ${withoutOperator(record.PTIT_Operator_Field)}`,
    };
  });
}
