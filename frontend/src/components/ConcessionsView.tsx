"use client";

import React, { useMemo, useState } from "react";
import { Download, ExternalLink, Minus, Plus, Search } from "lucide-react";
import * as XLSX from "xlsx";
import { ProductionRecord } from "@/types/hydrocarbon";
import {
  ConcessionData,
  OVERLAP_REMARK,
  fieldsByBlock,
  operatorOf,
  thaiDate,
} from "@/lib/concessions";
import concessionsRaw from "@/data/concessions.json";
import { derivedChanges } from "@/lib/operator-periods";
import { operatorHistory } from "@/lib/operator-changes";

const data = concessionsRaw as unknown as ConcessionData;
const changes = derivedChanges(operatorHistory.periods);

const TYPE_LABEL: Record<string, string> = { Concession: "สัมปทาน", PSC: "PSC" };
const AREA_LABEL = { Onshore: "บนบก", Offshore: "ในทะเล" };

const control =
  "min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200";

const percent = (value: number) => `${Number(value.toFixed(2))}%`;

export function ConcessionsView({ records }: { records: ProductionRecord[] }) {
  const [query, setQuery] = useState("");
  const [company, setCompany] = useState("");
  const [type, setType] = useState("");
  const [area, setArea] = useState("");
  const [overlap, setOverlap] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const fields = useMemo(() => fieldsByBlock(data.blocks, records), [records]);
  const companies = useMemo(
    () => Array.from(new Set(data.blocks.flatMap((b) => b.holders.map((h) => h.name)))).sort(),
    [],
  );

  const base = data.blocks.filter((b) => overlap || b.remark !== OVERLAP_REMARK);
  const needle = query.trim().toLowerCase();
  const rows = base
    .filter((b) => !type || b.type === type)
    .filter((b) => !area || b.area === area)
    .filter((b) => !company || b.holders.some((h) => h.name === company))
    .filter(
      (b) =>
        !needle ||
        [b.block, b.contract, b.remark, ...(fields.get(b.id) || []), ...b.holders.flatMap((h) => [h.name, h.nameTh])]
          .join(" ")
          .toLowerCase()
          .includes(needle),
    )
    .sort((a, b) => a.area.localeCompare(b.area) || a.block.localeCompare(b.block, "en", { numeric: true }));

  const blockCount = (list: typeof rows) => new Set(list.map((b) => b.block)).size;
  const tiles = [
    { label: "แปลงที่แสดง", value: blockCount(rows) },
    { label: "สัมปทาน", value: blockCount(rows.filter((b) => b.type === "Concession")) },
    { label: "PSC", value: blockCount(rows.filter((b) => b.type === "PSC")) },
    { label: "บริษัทผู้ถือสิทธิ", value: new Set(rows.flatMap((b) => b.holders.map((h) => h.name))).size },
  ];

  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const shareOf = (id: string) => data.blocks.find((b) => b.id === id)?.holders.find((h) => h.name === company);
  const columnCount = 7 + (company ? 1 : 0);

  const exportExcel = () => {
    const sheet: (string | number)[][] = [
      [`สัมปทานและผู้ดำเนินการ · ข้อมูล ณ ${thaiDate(data.asOf)} · ที่มา DMF`],
      [],
      ["แปลง", "หมายเหตุ", "เลขสัญญา", "พื้นที่", "ประเภท", "วันที่ออก", "แหล่งผลิต", "บริษัท", "ผู้ดำเนินการ", "สัดส่วน (%)"],
    ];
    rows.forEach((b) =>
      b.holders.forEach((h) =>
        sheet.push([
          b.block,
          b.remark,
          b.contract,
          AREA_LABEL[b.area],
          TYPE_LABEL[b.type] || b.type,
          thaiDate(b.issued),
          (fields.get(b.id) || []).join(", "),
          h.name,
          h.operator ? "ใช่" : "",
          h.share,
        ]),
      ),
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(sheet), "Concessions");
    XLSX.writeFile(workbook, `PTIT_Concessions_${data.asOf}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-700 dark:text-sky-300">PTIT FOCUS STATISTICS · UPSTREAM RIGHTS</p>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950 dark:text-white sm:text-3xl">สัมปทานและผู้ดำเนินการ</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          ผู้ได้รับสิทธิสำรวจและผลิตปิโตรเลียม · ข้อมูล ณ <strong>{thaiDate(data.asOf)}</strong> จาก{" "}
          <a href={data.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-sky-700 underline dark:text-sky-300">
            กรมเชื้อเพลิงธรรมชาติ (DMF)
            <ExternalLink aria-hidden="true" className="h-3 w-3" />
          </a>
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="glass-panel p-4">
            <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">{tile.label}</dt>
            <dd className="mt-1 text-3xl font-black text-slate-900 dark:text-white">{tile.value}</dd>
          </div>
        ))}
      </dl>

      <section className="glass-panel p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input type="search" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" aria-label="ค้นหา" placeholder="ค้นหาแปลง / แหล่ง / บริษัท" value={query} onChange={(e) => setQuery(e.target.value)} className={`${control} w-64 pl-9`} />
          </div>
          <select aria-label="บริษัท" value={company} onChange={(e) => setCompany(e.target.value)} className={`${control} max-w-xs font-semibold`}>
            <option value="">ทุกบริษัท</option>
            {companies.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          <select aria-label="ประเภทสัญญา" value={type} onChange={(e) => setType(e.target.value)} className={control}>
            <option value="">ทุกประเภท</option>
            <option value="Concession">สัมปทาน</option>
            <option value="PSC">PSC</option>
          </select>
          <select aria-label="พื้นที่" value={area} onChange={(e) => setArea(e.target.value)} className={control}>
            <option value="">ทุกพื้นที่</option>
            <option value="Onshore">บนบก</option>
            <option value="Offshore">ในทะเล</option>
          </select>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <input type="checkbox" checked={overlap} onChange={(e) => setOverlap(e.target.checked)} className="h-4 w-4 accent-sky-700" />
            รวมแปลงพื้นที่ทับซ้อนไทย–กัมพูชา
          </label>
          <button type="button" onClick={() => setExpanded(new Set(rows.map((b) => b.id)))} className={`${control} font-semibold`}>ขยายทั้งหมด</button>
          <button type="button" onClick={() => setExpanded(new Set())} className={`${control} font-semibold`}>ยุบทั้งหมด</button>
          <button type="button" onClick={exportExcel} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800">
            <Download aria-hidden="true" className="h-4 w-4" />
            ส่งออก Excel
          </button>
        </div>

        <div role="region" tabIndex={0} aria-label="ตารางแปลงสัมปทาน" className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">ตารางแปลงสัมปทาน</caption>
            <thead className="bg-slate-900 text-left text-xs font-bold text-white">
              <tr>
                {["แปลง", "แหล่งผลิต", "ผู้ดำเนินการ", ...(company ? ["สัดส่วนของบริษัทที่เลือก"] : []), "ประเภท", "พื้นที่", "วันที่ออก", "เลขสัญญา"].map((label) => (
                  <th key={label} scope="col" className={`px-3 py-3 ${label === "แปลง" ? "sticky left-0 z-10 bg-slate-900" : ""}`}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => {
                const open = expanded.has(b.id);
                const Toggle = open ? Minus : Plus;
                const operator = operatorOf(b);
                // A change recorded in the history that this DMF file does not show yet
                const changed = changes.find((c) => c.block === b.block && c.from === operator?.name);
                return (
                  <React.Fragment key={b.id}>
                    <tr
                      onClick={() => toggle(b.id)}
                      className={`cursor-pointer border-b border-slate-100 dark:border-slate-800 ${open ? "bg-sky-100 dark:bg-sky-950" : "bg-white hover:bg-sky-50 dark:bg-slate-950 dark:hover:bg-slate-900"}`}
                    >
                      <th scope="row" className={`sticky left-0 z-10 py-2 pl-3 pr-2 text-left ${open ? "bg-sky-100 shadow-[inset_4px_0_0_#0284c7] dark:bg-sky-950" : "bg-white dark:bg-slate-950"}`}>
                        <button type="button" aria-expanded={open} className="flex min-h-11 items-center gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
                          <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 border-sky-700 dark:border-sky-400 ${open ? "bg-sky-700 text-white" : "bg-white text-sky-700 dark:bg-slate-900 dark:text-sky-300"}`}>
                            <Toggle className="h-4 w-4" strokeWidth={3} />
                          </span>
                          <span>
                            <span className="block font-bold">{b.block}</span>
                            {b.remark && <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400">{b.remark}</span>}
                          </span>
                        </button>
                      </th>
                      <td className="px-3 py-2">{(fields.get(b.id) || []).join(", ") || "-"}</td>
                      <td className="px-3 py-2">
                        {operator ? (
                          <>
                            <span className="font-semibold">{operator.name}</span>
                            {b.operatorBasis === "sole" && <span className="ml-1 text-[11px] text-slate-500 dark:text-slate-400">(ผู้ถือรายเดียว)</span>}
                          </>
                        ) : (
                          <span className="text-slate-500">DMF ไม่ได้ระบุ</span>
                        )}
                        {changed && (
                          <span className="mt-1 block text-xs text-amber-800 dark:text-amber-300">
                            หมายเหตุ: ตั้งแต่ {thaiDate(changed.effective)} เปลี่ยนเป็น {changed.to} (ดูประวัติด้านล่าง)
                          </span>
                        )}
                      </td>
                      {company && <td className="px-3 py-2 font-bold tabular-nums">{percent(shareOf(b.id)?.share || 0)}</td>}
                      <td className="px-3 py-2">{TYPE_LABEL[b.type] || b.type}</td>
                      <td className="px-3 py-2">{AREA_LABEL[b.area]}</td>
                      <td className="whitespace-nowrap px-3 py-2">{thaiDate(b.issued)}</td>
                      <td className="whitespace-nowrap px-3 py-2">{b.contract}</td>
                    </tr>
                    {open &&
                      b.holders.map((h) => (
                        <tr key={`${b.id}-${h.name}`} className={`border-b border-slate-100 dark:border-slate-800 ${h.name === company ? "bg-amber-100 dark:bg-amber-950" : "bg-sky-50 dark:bg-slate-900"}`}>
                          <td className="border-l-4 border-l-sky-600" />
                          <td colSpan={columnCount - 1} className="px-3 py-2">
                            <div className="flex max-w-3xl items-center gap-3">
                              <span className="w-16 shrink-0 text-right font-mono font-bold tabular-nums">{percent(h.share)}</span>
                              <span aria-hidden="true" className="h-2 w-40 shrink-0 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                                <span className="block h-full rounded-full bg-sky-600" style={{ width: `${h.share}%` }} />
                              </span>
                              <span>
                                {h.name}
                                <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">{h.nameTh !== h.name ? h.nameTh : ""}</span>
                                {h.operator && <span className="ml-2 rounded-full bg-sky-700 px-2 py-0.5 text-[11px] font-semibold text-white">ผู้ดำเนินการ</span>}
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </React.Fragment>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={columnCount} className="px-4 py-10 text-center text-slate-500">ไม่พบแปลงตามตัวกรอง</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          ผู้ดำเนินการตามเครื่องหมาย * ในเอกสาร DMF · แปลงที่มีผู้ถือรายเดียวถือว่ารายนั้นเป็นผู้ดำเนินการ · แหล่งผลิตจับคู่จากข้อมูลการผลิตของ DMF ปีล่าสุด ·
          ชื่อและสัดส่วนเป็นข้อมูล ณ วันที่ของเอกสาร การเปลี่ยนแปลงหลังจากนั้นดูที่ตารางประวัติ
        </p>
      </section>

      <section className="glass-panel p-5">
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">ประวัติการเปลี่ยนผู้ดำเนินการ</h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">บันทึกเฉพาะรายการที่มีแหล่งอ้างอิงแล้ว ยังไม่ครบทุกการเปลี่ยนแปลง</p>
        <ul className="mt-3 space-y-3">
          {changes
            .toSorted((a, b) => b.effective.localeCompare(a.effective))
            .map((change) => (
              <li key={`${change.block}-${change.effective}`} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {thaiDate(change.effective)} · แปลง {change.block} ({change.fields})
                </p>
                <p className="mt-1 text-sm">
                  {change.from} <span aria-label="เปลี่ยนเป็น">→</span> <strong>{change.to}</strong>
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{change.detail}</p>
                <a href={change.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 underline dark:text-sky-300">
                  {change.sourceLabel}
                  <ExternalLink aria-hidden="true" className="h-3 w-3" />
                </a>
                {change.block === "E5" && (
                  <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                    หมายเหตุ: ตารางด้านบน (ไฟล์ DMF ลงวันที่ {thaiDate(data.asOf)}) ยังแสดงชื่อเดิมของแปลง E5 พื้นที่น้ำพอง
                  </p>
                )}
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
