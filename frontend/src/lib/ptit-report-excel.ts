import {
  PtitReport,
  REPORT_NOTE,
  REPORT_SOURCE,
  REPORT_UNITS,
  REPORT_UNIT_LABELS,
  ReportValues,
} from "@/lib/ptit-report";

const BROWN = "FF7F674F";
const TAN = "FFB18F6A";
const CREAM = "FFF0EEE9";
const WHITE = "FFFFFFFF";
const INK = "FF404040";
const NUMBER_FORMAT = '_-* #,##0.0_-;\\-* #,##0.0_-;_-* "-"??_-;_-@_-';

/** Downloads the report as a styled .xlsx that looks like the PTIT monthly production sheet. */
export async function downloadPtitReportExcel(report: PtitReport, sheetName: string, fileName: string) {
  // Loaded on demand so the page bundle stays small
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 1 },
  });
  sheet.columns = [{ width: 3 }, { width: 70 }, { width: 18 }, { width: 18 }, { width: 18 }];

  const thin = { style: "thin" as const, color: { argb: "FFBFBFBF" } };
  const paint = (
    address: string,
    value: string | number,
    options: { fill?: string; color?: string; bold?: boolean; size?: number; align?: "left" | "center" | "right"; border?: boolean } = {},
  ) => {
    const cell = sheet.getCell(address);
    cell.value = value;
    cell.font = { name: "Lato", size: options.size || 13, bold: options.bold, color: { argb: options.color || INK } };
    cell.alignment = { vertical: "middle", horizontal: options.align };
    if (options.fill) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: options.fill } };
    if (options.border) cell.border = { top: thin, bottom: thin };
    return cell;
  };

  paint("B4", "Production", { bold: true, size: 22 });
  sheet.getCell("B4").font = { name: "Tahoma", size: 22, bold: true };

  const head = { fill: BROWN, color: WHITE, bold: true, align: "center" as const };
  paint("B6", "Operator / Field", head);
  paint("C6", "Domestic Production", head);
  ["C", "D", "E"].forEach((column, i) => {
    paint(`${column}7`, REPORT_UNITS[i], head);
    paint(`${column}8`, REPORT_UNIT_LABELS[i], head);
  });
  sheet.mergeCells("B6:B9");
  sheet.mergeCells("C6:E6");
  ["C8:C9", "D8:D9", "E8:E9"].forEach((range) => sheet.mergeCells(range));

  let row = 10;
  const line = (
    label: string,
    values: ReportValues,
    style: { fill?: string; color?: string; bold?: boolean; border?: boolean; align?: "left" | "center" },
  ) => {
    paint(`B${row}`, label, { ...style, align: style.align || "left" });
    ["C", "D", "E"].forEach((column, i) => {
      paint(`${column}${row}`, values[i], { ...style, align: undefined }).numFmt = NUMBER_FORMAT;
    });
    row += 1;
  };

  report.sections.forEach((section) => {
    line(section.label, section.subtotal, { fill: TAN, color: WHITE, bold: true, border: true });
    section.rows.forEach((item) => line(`    ${item.label}`, item.values, {}));
  });
  line("Total", report.total, { fill: CREAM, bold: true, border: true, align: "center" });
  paint(`B${row}`, REPORT_NOTE, { size: 12 });
  paint(`B${row + 1}`, REPORT_SOURCE, { size: 12 });
  sheet.pageSetup.printArea = `B1:E${row + 1}`;

  const buffer = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
