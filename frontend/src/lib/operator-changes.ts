import { ProductionRecord, SalesRecord } from "@/types/hydrocarbon";
import { OperatorHistoryFile, applyOperatorPeriods, applySalesOperatorPeriods } from "@/lib/operator-periods";
import historyRaw from "@/data/operator_history.json";

/** The recorded operator history (edited on the admin page, rebuilt into the site on every save). */
export const operatorHistory = historyRaw as OperatorHistoryFile;

/** Gives past months the operator of that time, e.g. Nam Phong: ExxonMobil until Jul 2568, then MH Energy. */
export function applyOperatorChanges(records: ProductionRecord[]): ProductionRecord[] {
  return applyOperatorPeriods(records, operatorHistory.periods);
}

/** Sales rows: operator of each month from the same history (draft periods included until confirmed). */
export function applySalesOperatorChanges(records: SalesRecord[]): SalesRecord[] {
  return applySalesOperatorPeriods(records, operatorHistory.periods);
}
