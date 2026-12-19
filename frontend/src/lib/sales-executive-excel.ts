import { AnnualProduct, FieldMonthRow, FieldYearRow, MONTHS_EN, sum12 } from "@/lib/sales-executive";

const HEAD = "FF7F674F";
const BAND = "FFF0EEE9";
const WHITE = "FFFFFFFF";
const INK = "FF404040";
const NUM1 = '#,##0.0;-#,##0.0;"-"';
const NUM2 = '#,##0.00;-#,##0.00;"-"';

type Cell = string | number | null;

async function newBook() {
  // Loaded on demand so the page bundle stays small
  const ExcelJS = (await import("exceljs")).default;
  return new ExcelJS.Workbook();
}

async function save(workbook: { xlsx: { writeBuffer: () => Promise<ArrayBuffer> } }, fileName: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Monthly sheet laid out like the PTIT Sale_MonYY sheet (per-day values). */
export async function downloadMonthlySalesExcel(rows: FieldMonthRow[], sheetName: string, title: string, fileName: string) {
  const wb = await newBook();
  const ws = wb.addWorksheet(sheetName, { views: [{ showGridLines: false, state: "frozen", ySplit: 6 }] });
  ws.columns = [{ width: 3 }, { width: 46 }, { width: 13 }, { width: 14 }, { width: 13 }, { width: 13 }, { width: 13 }, { width: 3 }, { width: 18 }, { width: 15 }];
  ws.getCell("B2").value = title;
  ws.getCell("B2").font = { name: "Tahoma", size: 14, bold: true };
  const heads: [string, string, string][] = [
    ["B", "Operator / Field", ""], ["C", "Natural Gas", "(MMSCFD)"], ["D", "", "(Billion BTU)"], ["E", "Condensate", "(BPD)"],
    ["F", "Crude Domestic", "(BPD)"], ["G", "Crude Export", "(BPD)"], ["I", "Natural Gas Value", "(1000 baht)"], ["J", "Wellhead", "(baht/mmbtu)"],
  ];
  heads.forEach(([c, a, b]) => {
    [4, 5].forEach((r, i) => {
      const cell = ws.getCell(`${c}${r}`);
      cell.value = i === 0 ? a : b;
      cell.font = { name: "Tahoma", size: 10, bold: true, color: { argb: WHITE } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEAD } };
      cell.alignment = { horizontal: "center", vertical: "middle" };
    });
  });
  let r = 7;
  const put = (label: string, v: Cell[], style: "row" | "band" | "total" = "row") => {
    ws.getCell(`B${r}`).value = label;
    ["C", "D", "E", "F", "G", "I", "J"].forEach((c, i) => {
      const cell = ws.getCell(`${c}${r}`);
      cell.value = v[i];
      cell.numFmt = c === "J" ? NUM2 : NUM1;
    });
    ws.getRow(r).font = { name: "Tahoma", size: 10, bold: style !== "row", color: { argb: INK } };
    if (style !== "row") {
      ["B", "C", "D", "E", "F", "G", "I", "J"].forEach((c) => {
        ws.getCell(`${c}${r}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: BAND } };
      });
    }
    r++;
  };
  const totals = (list: FieldMonthRow[]): Cell[] => {
    const s = (k: keyof FieldMonthRow) => list.reduce((t, x) => t + (x[k] as number), 0);
    const bbtu = s("gasBbtu");
    return [s("gasMmscfd"), bbtu, s("condBpd"), s("domesticBpd"), s("exportBpd"), s("gasValueK"), bbtu ? s("gasValueK") / bbtu : null];
  };
  (["Onshore", "Offshore"] as const).forEach((area) => {
    const list = rows.filter((x) => x.area === area);
    if (!list.length) return;
    put(area, totals(list), "band");
    list.forEach((x) => put(`    ${x.operator} / ${x.field}`, [x.gasMmscfd, x.gasBbtu, x.condBpd, x.domesticBpd, x.exportBpd, x.gasValueK, x.wellhead || null]));
  });
  put("Total", totals(rows), "total");
  ws.getCell(`B${r + 1}`).value = "Source: DMF · ไม่รวม LPG";
  await save(wb, fileName);
}

export const ANNUAL_SHEETS: { key: AnnualProduct | "crude"; sheet: string; title: string; unit: string }[] = [
  { key: "bbtu", sheet: "Gas (Billion BTU)", title: "NATURAL GAS", unit: "Unit: Billion BTU" },
  { key: "mmscf", sheet: "Gas (MMSCF)", title: "NATURAL GAS", unit: "Unit: MMSCF" },
  { key: "cond", sheet: "Condensate", title: "CONDENSATE", unit: "Unit: '000 BBL" },
  { key: "crude", sheet: "Crude", title: "CRUDE", unit: "Unit: '000 BBL" },
  { key: "value", sheet: "Value", title: "SALE VALUE", unit: "Unit: ล้านบาท (ไม่รวม LPG)" },
  { key: "royalty", sheet: "Royalty", title: "ROYALTY", unit: "Unit: ล้านบาท (ไม่รวม LPG)" },
];

/** Annual workbook laid out like the PTIT SALE VOLUME report: one sheet per product, fields × Jan–Dec + Total. */
export async function downloadAnnualSalesExcel(rows: FieldYearRow[], yearBE: number, fileName: string) {
  const wb = await newBook();
  const yearCE = yearBE - 543;
  ANNUAL_SHEETS.forEach((spec) => {
    const ws = wb.addWorksheet(spec.sheet, { views: [{ showGridLines: false, state: "frozen", xSplit: 2, ySplit: 5 }] });
    ws.columns = [{ width: 3 }, { width: 38 }, ...MONTHS_EN.map(() => ({ width: 11 })), { width: 13 }];
    ws.getCell("B1").value = "SALE VOLUME";
    ws.getCell("B2").value = `${spec.title}: ${yearCE}`;
    ws.getCell("B3").value = spec.unit;
    ["B1", "B2"].forEach((a) => (ws.getCell(a).font = { name: "Tahoma", size: 12, bold: true }));
    const head = ws.getRow(5);
    head.values = ["", "Field", ...MONTHS_EN, "Total"];
    head.eachCell((cell) => {
      cell.font = { name: "Tahoma", size: 10, bold: true, color: { argb: WHITE } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEAD } };
      cell.alignment = { horizontal: "center" };
    });
    let r = 6;
    const put = (label: string, v: number[] | null, bold = false) => {
      const row = ws.getRow(r);
      row.values = v ? ["", label, ...v, sum12(v)] : ["", label];
      row.font = { name: "Tahoma", size: 10, bold, color: { argb: INK } };
      for (let c = 3; c <= 15; c++) row.getCell(c).numFmt = NUM1;
      if (bold) for (let c = 2; c <= 15; c++) row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: BAND } };
      r++;
    };
    const add = (a: number[], b: number[]) => a.map((x, i) => x + b[i]);
    const section = (title: string, key: AnnualProduct) => {
      put(title, null, true);
      let total = new Array(12).fill(0);
      (["Onshore", "Offshore"] as const).forEach((area) => {
        const list = rows.filter((x) => x.area === area && sum12(x.values[key].map(Math.abs)) > 1e-9);
        if (!list.length) return;
        put(`  ${area}`, null);
        let sub = new Array(12).fill(0);
        list.forEach((x) => {
          put(x.field, x.values[key]);
          sub = add(sub, x.values[key]);
        });
        put("  Subtotal", sub, true);
        total = add(total, sub);
      });
      return total;
    };
    if (spec.key === "crude") {
      const local = section("LOCAL", "crude_local");
      put("Total LOCAL", local, true);
      const exp = section("Export", "crude_export");
      put("Total Export", exp, true);
      put("Total crude", add(local, exp), true);
    } else {
      put("Total", section("LOCAL", spec.key as AnnualProduct), true);
    }
    ws.getCell(`B${r + 1}`).value = "Source: DMF";
  });
  await save(wb, fileName);
}
