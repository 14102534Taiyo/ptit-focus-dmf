"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import recheckRaw from "@/data/operator_recheck.json";
import { operatorHistory } from "@/lib/operator-changes";

interface RecheckItem {
  id: string;
  field_en: string;
  field_th: string[];
  draft: string;
  candidates: { operator: string; sources: string[] }[];
  status: string;
  question?: string;
  finding: string;
}

const recheck = recheckRaw as { note: string; created: string; items: RecheckItem[] };

/**
 * Operator pairs whose sources disagree. Kept as a to-do list so the team can look for evidence and record what
 * it finds; the chosen operator itself is edited as a period on this tab.
 */
export function OperatorRecheckList() {
  const open = recheck.items.filter((item) => item.status !== "ยืนยันแล้ว");
  const drafts = operatorHistory.periods.filter((p) => p.status === "draft").length;

  return (
    <section className="glass-panel p-5" aria-labelledby="operator-recheck-title">
      <h3 id="operator-recheck-title" className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
        <AlertTriangle aria-hidden="true" className="h-4 w-4 text-amber-600" />
        ผู้ดำเนินการที่ต้องตรวจสอบซ้ำ ({open.length})
      </h3>
      <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
        แหล่งข้อมูลให้ชื่อผู้ดำเนินการไม่ตรงกัน ระหว่างนี้เว็บแสดงค่าร่างไปก่อน · ช่วงผู้ดำเนินการแบบร่างทั้งหมด {drafts} ช่วง
        (ยังไม่มีหลักฐาน) · เมื่อหาหลักฐานได้ ให้แก้ช่วงผู้ดำเนินการของแหล่งนั้น ใส่แหล่งอ้างอิง แล้วบันทึกผลในไฟล์{" "}
        <code className="rounded bg-slate-100 px-1 text-xs dark:bg-slate-800">frontend/src/data/operator_recheck.json</code>
      </p>
      <div role="region" tabIndex={0} aria-label="รายการผู้ดำเนินการที่ต้องตรวจซ้ำ" className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <caption className="sr-only">รายการผู้ดำเนินการที่ต้องตรวจซ้ำ</caption>
          <thead className="bg-slate-900 text-left text-xs text-white">
            <tr>
              <th scope="col" className="px-3 py-2.5">แหล่ง</th>
              <th scope="col" className="px-3 py-2.5">ข้อมูลที่ขัดกัน</th>
              <th scope="col" className="px-3 py-2.5">ค่าร่างที่แสดงตอนนี้</th>
              <th scope="col" className="px-3 py-2.5">ต้องหาคำตอบ</th>
              <th scope="col" className="px-3 py-2.5">ผลที่พบ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white/70 align-top dark:divide-slate-800 dark:bg-slate-950/70">
            {open.map((item) => (
              <tr key={item.id}>
                <th scope="row" className="px-3 py-2.5 text-left font-semibold">
                  {item.field_en}
                  {item.field_th.length > 0 && (
                    <div className="text-xs font-normal text-slate-500 dark:text-slate-400">{item.field_th.join(", ")}</div>
                  )}
                </th>
                <td className="px-3 py-2.5">
                  <ul className="space-y-1">
                    {item.candidates.map((c) => (
                      <li key={c.operator}>
                        <span className="font-semibold">{c.operator}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400"> · {c.sources.join(", ")}</span>
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="px-3 py-2.5">
                  {item.draft ? (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                      {item.draft} · รอยืนยัน
                    </span>
                  ) : (
                    "-"
                  )}
                </td>
                <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">{item.question || "-"}</td>
                <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">{item.finding || "ยังไม่ได้ตรวจ"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
