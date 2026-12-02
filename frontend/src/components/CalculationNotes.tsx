"use client";

import React from "react";
import { Calculator } from "lucide-react";

const formula =
  "rounded-lg bg-slate-100 px-3 py-2 font-mono text-[13px] leading-relaxed text-slate-900 dark:bg-slate-900 dark:text-slate-100";

/** How every daily-production figure is worked out, with real examples, so a reader can check it by hand. */
export function CalculationNotes() {
  return (
    <details className="glass-panel group p-5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
        <Calculator aria-hidden="true" className="h-4 w-4 text-sky-600" />
        วิธีคำนวณตัวเลข (สูตรการผลิตรายวันของเดือนและของปี)
        <span className="ml-auto text-xs font-medium text-slate-500 group-open:hidden">กดเพื่อเปิด</span>
      </summary>

      <div className="mt-4 space-y-5 text-sm text-slate-700 dark:text-slate-300">
        <section>
          <h4 className="font-bold text-slate-900 dark:text-white">ข้อมูลดิบจาก DMF ต่อหนึ่งแถว</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li><b>r</b> = อัตราการผลิตต่อวันที่ผลิต (บาร์เรล/วัน หรือ ล้านลบ.ฟุต/วัน)</li>
            <li><b>p</b> = จำนวนวันที่ผลิต (คอลัมน์ &quot;จำนวนวันที่ผลิต&quot;; ถ้าไม่ระบุถือว่าผลิตทั้งเดือน)</li>
            <li><b>D</b> = จำนวนวันของเดือนตามปฏิทิน</li>
            <li>ค่า &quot;รวมเทียบเท่าน้ำมันดิบ&quot; = ก๊าซเทียบเท่าน้ำมันดิบ + ก๊าซธรรมชาติเหลวเทียบเท่าน้ำมันดิบ + น้ำมันดิบ ของแถวนั้น</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h4 className="font-bold text-slate-900 dark:text-white">1) แหล่งผลิต: รายวันของเดือน</h4>
          <p className={formula}>รายวันของเดือน = Σ(r × p) ÷ Σp</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>ผลิตเต็มเดือนแถวเดียว ได้ค่า r ตามที่ DMF รายงาน</li>
            <li>แหล่งเดียวกันที่ DMF แยกรายงานหลายช่วงในเดือนเดียว (เช่น เม.ย. 2565 และ มี.ค. 2566 ที่มีการส่งมอบสัมปทาน) นำปริมาณมารวมกัน และบวกวันของแต่ละช่วง</li>
            <li>แถวที่รายงานผลผลิตเป็น 0 ไม่นับวัน และนับแยกตามชนิดผลผลิตที่เลือก</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h4 className="font-bold text-slate-900 dark:text-white">2) กลุ่ม (หลายแหล่งย่อย): รายวันของเดือน</h4>
          <p className={formula}>รายวันของกลุ่ม = ปริมาณรวม Σ(r × p) ÷ วันผลิตของกลุ่ม</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>แหล่งย่อยที่ผลิตจำนวนวันเท่ากัน ผลิตพร้อมกัน จึงนับวันครั้งเดียว ค่าของกลุ่มจึงเท่ากับผลรวมค่าของแหล่งย่อย [Σ(r×p)÷Σp] + [Σ(r×p)÷Σp]</li>
            <li>แหล่งย่อยที่ผลิตจำนวนวันต่างกัน ถือว่าผลิตต่อกันคนละช่วง จึงบวกวันกัน แต่ไม่เกินจำนวนวันของเดือน</li>
            <li>ยอดรวมประเทศจึงเป็น ปริมาณรวม ÷ D ตรงกับตัวเลขที่ DMF ประกาศ</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h4 className="font-bold text-slate-900 dark:text-white">3) รายวันของปี (หรือสะสมปีนี้ YTD) และ &quot;เฉลี่ย/วัน&quot; ของช่วงที่เลือก</h4>
          <p className={formula}>รายวันของปี = Σ ปริมาณทุกเดือน ÷ Σ วันผลิตของแต่ละเดือน (ตามข้อ 1 หรือ 2)</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>เดือนที่ไม่มีการผลิตหรือรายงานเป็น 0 ไม่นับวัน แหล่งที่หยุดผลิตบางเดือนจึงไม่ถูกเฉลี่ยลง</li>
            <li>ปีที่ข้อมูลยังไม่ครบ 12 เดือน ใช้เฉพาะเดือนที่ DMF เผยแพร่แล้ว (ป้าย * หรือ YTD)</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h4 className="font-bold text-slate-900 dark:text-white">4) ปริมาณสะสมและสัดส่วน</h4>
          <p className={formula}>
            สะสม = Σ(r × p) ÷ 1,000 (ก๊าซ → BCF) หรือ ÷ 1,000,000 (ของเหลว → MMbbl, รวม → MMBOE)
            <br />
            สัดส่วน = สะสมของแถว ÷ สะสมของทั้งประเทศ ในช่วงเดียวกัน
          </p>
          <p>
            ปริมาณสะสมและสัดส่วนบวกกันได้เสมอ ค่ารายวันบวกกันได้เมื่อแหล่งผลิตจำนวนวันเท่ากัน ในเดือนที่มีแหล่งผลิตไม่เต็มเดือน
            (เม.ย. 2565, มี.ค. 2566) ผลรวมค่ารายวันของแต่ละแถวจะสูงกว่ายอดรวมประเทศ เพราะแถวหารด้วยวันผลิตจริง ส่วนประเทศหารด้วยวันทั้งเดือน
          </p>
        </section>

        <section className="rounded-xl border border-sky-200 bg-sky-50 p-4 dark:border-sky-900 dark:bg-sky-950/40">
          <h4 className="font-bold text-sky-900 dark:text-sky-100">ตัวอย่าง 1: อาทิตย์ เม.ย. 2565 (DMF แยก 2 ช่วง)</h4>
          <p className="mt-1">ช่วงแรก r = 72,436 · p = 23 วัน · ช่วงหลัง r = 71,606 · p = 7 วัน</p>
          <p className="mt-1">(72,436 × 23 + 71,606 × 7) ÷ (23 + 7) = 2,167,282 ÷ 30 = <b>72,243</b> BOED</p>
          <p className="mt-1">ทั้งปี 2565: ปริมาณ 25,836,745 ÷ 365 วัน = <b>70,786</b> BOED</p>

          <h4 className="mt-3 font-bold text-sky-900 dark:text-sky-100">ตัวอย่าง 2: กลุ่ม G2/61 มี.ค. 2566</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>G2N: r = 108,731 · p = 24 วัน → <b>108,731</b> BOED (ปริมาณ 2.61 MMBOE)</li>
            <li>G2S: r = 80,480 · p = 24 วัน → <b>80,480</b> BOED</li>
            <li>ผลิต 24 วันเท่ากัน → กลุ่ม = 108,731 + 80,480 = <b>189,211</b> BOED</li>
            <li>ทั้งปี 2566 ของกลุ่ม (มี.ค.–ธ.ค.): 53,321,176 ÷ 299 วัน = <b>178,332</b> BOED</li>
          </ul>

          <h4 className="mt-3 font-bold text-sky-900 dark:text-sky-100">ตัวอย่าง 3: รวมประเทศ มี.ค. 2566</h4>
          <p className="mt-1">ปริมาณรวม 14,965,348 ÷ 31 วัน = <b>482,753</b> BOED (ตรงกับ DMF)</p>
        </section>
      </div>
    </details>
  );
}
