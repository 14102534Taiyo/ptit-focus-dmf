export const UNKNOWN_OPERATOR = "ยังไม่ระบุ";

const SHORT_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** Operators recorded for one field, keyed by month number (1-12). */
export type OperatorByMonth = Record<number, string[]>;

export interface OperatorSegment {
  operator: string;
  months: number[];
}

export interface OperatorSummary {
  /** Latest known operator in the year */
  current: string;
  /** True only when two different known operators appear; an unmapped month is not a change */
  changed: boolean;
  /** Consecutive months under the same operator; filled only when changed */
  segments: OperatorSegment[];
}

export const monthLabel = (month: number) => SHORT_MONTHS[month - 1] || "";

export const monthRange = (months: number[]) =>
  months.length > 1
    ? `${monthLabel(months[0])}–${monthLabel(months[months.length - 1])}`
    : monthLabel(months[0]);

export function summarizeOperators(histories: OperatorByMonth[]): OperatorSummary {
  const byMonth = new Map<number, Set<string>>();
  histories.forEach((history) => {
    Object.entries(history).forEach(([month, operators]) => {
      const set = byMonth.get(Number(month)) || new Set<string>();
      operators.forEach((operator) => set.add(operator));
      byMonth.set(Number(month), set);
    });
  });

  const segments: OperatorSegment[] = [];
  Array.from(byMonth.keys())
    .sort((a, b) => a - b)
    .forEach((month) => {
      const known = Array.from(byMonth.get(month) || []).filter((name) => name && name !== UNKNOWN_OPERATOR);
      const operator = known.sort().join(", ") || UNKNOWN_OPERATOR;
      const last = segments[segments.length - 1];
      if (last && last.operator === operator) last.months.push(month);
      else segments.push({ operator, months: [month] });
    });

  const known = segments.filter((segment) => segment.operator !== UNKNOWN_OPERATOR);
  const changed = new Set(known.map((segment) => segment.operator)).size > 1;
  return {
    current: known[known.length - 1]?.operator || UNKNOWN_OPERATOR,
    changed,
    segments: changed ? segments : [],
  };
}

/** "PTTEP ED / G1/61" → "G1/61": the PTIT group name without its operator prefix. */
export const withoutOperator = (groupName: string) => {
  const at = groupName.indexOf(" / ");
  return at < 0 ? groupName : groupName.slice(at + 3).trim();
};
