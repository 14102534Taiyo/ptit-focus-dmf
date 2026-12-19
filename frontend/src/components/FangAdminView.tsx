"use client";

import React, { useEffect, useMemo, useState } from "react";
import { History, Loader2, Pencil, RotateCcw, Save, TriangleAlert } from "lucide-react";
import { ProductionRecord } from "@/types/hydrocarbon";
import { THAI_MONTHS, daysInMonth } from "@/lib/reporting";
import { formatNumber } from "@/lib/utils";
import { ACTIONS_URL, REPO, commitFiles, readFile } from "@/lib/github";
import {
  FANG_JSON,
  FANG_LOG,
  FangLogEntry,
  FangMaster,
  barrelsFromBpd,
  bpdFromBarrels,
  checkValue,
  parseMaster,
  withValue,
} from "@/lib/fang";
import { GithubAccessPanel } from "@/components/GithubAccessPanel";
import { useGithubAccess } from "@/lib/use-github-access";

const RAW = `https://raw.githubusercontent.com/${REPO.owner}/${REPO.name}/${REPO.branch}`;
const FIRST_YEAR = 2560;
const field =
  "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

interface FangAdminViewProps {
  /** Production records already loaded, used to show the effect on the national total */
  records: ProductionRecord[];
  latestYear: number;
}

const bpdText = (value: number) => (value > 0 ? formatNumber(value, 2) : "-");

export function FangAdminView({ records, latestYear }: FangAdminViewProps) {
  const access = useGithubAccess();
  const { token, account } = access;
  const [master, setMaster] = useState<FangMaster | null>(null);
  const [log, setLog] = useState<FangLogEntry[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [year, setYear] = useState(latestYear);
  const [monthIndex, setMonthIndex] = useState(0);
  const [mode, setMode] = useState<"barrels" | "bpd">("barrels");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [revertOf, setRevertOf] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ url: string; text: string } | null>(null);

  // Read-only copy for everyone; after sign-in the admin works from the repository's live files
  const load = async (live: boolean) => {
    try {
      const [masterText, logText] = await Promise.all([
        live ? readFile(token, FANG_JSON).then((f) => f.text) : fetch(`${RAW}/${FANG_JSON}`).then((r) => r.text()),
        (live ? readFile(token, FANG_LOG).then((f) => f.text) : fetch(`${RAW}/${FANG_LOG}`).then((r) => (r.ok ? r.text() : "")))
          .catch(() => ""),
      ]);
      setMaster(parseMaster(masterText));
      setLog(logText ? ((JSON.parse(logText).entries || []) as FangLogEntry[]) : []);
      setLoadError(null);
    } catch (e) {
      setLoadError(`โหลดข้อมูลฝางไม่สำเร็จ: ${(e as Error).message}`);
    }
  };
  useEffect(() => {
    load(!!account);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account]);

  const month = THAI_MONTHS[monthIndex];
  const current = master?.[String(year)]?.[month] || 0;
  const years = useMemo(
    () => Array.from({ length: latestYear - FIRST_YEAR + 1 }, (_, i) => latestYear - i),
    [latestYear],
  );
  const filledMonths = (y: number) => Object.values(master?.[String(y)] || {}).filter((v) => v > 0).length;

  // Start on the first empty month after the last filled one
  useEffect(() => {
    if (!master) return;
    const values = THAI_MONTHS.map((m) => master[String(year)]?.[m] || 0);
    const last = values.map((v, i) => (v > 0 ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
    setMonthIndex(Math.min(last + 1, 11));
    setAmount("");
    setRevertOf(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [master !== null, year]);

  const typed = Number(amount.replace(/,/g, ""));
  const valid = amount.trim() !== "" && Number.isFinite(typed) && typed >= 0;
  const bpd = !valid ? NaN : mode === "barrels" ? bpdFromBarrels(typed, year, monthIndex) : typed;
  const barrels = !valid ? NaN : mode === "barrels" ? typed : barrelsFromBpd(typed, year, monthIndex);
  const warnings = master && valid ? checkValue(master, year, monthIndex, bpd) : [];
  const days = daysInMonth(monthIndex + 1, year);

  // Effect on this month's national crude oil figure, when that month is loaded
  const others = useMemo(() => {
    const rows = records.filter(
      (r) => Number(r.ปี) === year && r.เดือน === month && !/fang|ฝาง/i.test(String(r.แหล่ง_ไฟล์ดิบ)),
    );
    return rows.length ? rows.reduce((sum, r) => sum + (Number(r["น้ำมันดิบ (บาร์เรล/วัน)"]) || 0), 0) : null;
  }, [records, year, month]);

  const lastChange = (m: string) => log.filter((e) => e.year === year && e.month === m).at(-1);

  const edit = (index: number) => {
    setMonthIndex(index);
    setMode("bpd");
    const existing = master?.[String(year)]?.[THAI_MONTHS[index]] || 0;
    setAmount(existing > 0 ? String(existing) : "");
    setRevertOf(undefined);
    setSaved(null);
    document.getElementById("fang-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const useOldValue = (entry: FangLogEntry) => {
    setYear(entry.year);
    // The year effect resets the form, so fill it after the next render
    setTimeout(() => {
      setMonthIndex(THAI_MONTHS.indexOf(entry.month));
      setMode("bpd");
      setAmount(String(entry.before ?? 0));
      setRevertOf(entry.at);
      setReason(`คืนค่าเดิมของรายการเมื่อ ${new Date(entry.at).toLocaleString("th-TH")}`);
      document.getElementById("fang-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  };

  const save = async () => {
    if (!account || !valid) return;
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      // Work on top of the live files so edits made elsewhere since this page opened are kept
      const liveMaster = parseMaster((await readFile(token, FANG_JSON)).text);
      const liveLog: FangLogEntry[] = await readFile(token, FANG_LOG)
        .then((f) => (JSON.parse(f.text).entries || []) as FangLogEntry[])
        .catch(() => []);
      const before = liveMaster[String(year)]?.[month] || 0;
      const next = withValue(liveMaster, year, month, bpd);
      const entry: FangLogEntry = {
        at: new Date().toISOString(),
        by: account.login,
        year,
        month,
        before: before > 0 ? before : null,
        after: Number(bpd.toFixed(10)),
        ...(mode === "barrels" ? { barrels: typed } : {}),
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(revertOf ? { revertOf } : {}),
      };
      const commit = await commitFiles(
        token,
        `fang: ${month} ${year} = ${bpd.toFixed(2)} BPD (@${account.login})\n\n${reason.trim() || "บันทึกผ่านหน้าผู้ดูแล"}${reference.trim() ? `\nเอกสารอ้างอิง: ${reference.trim()}` : ""}`,
        [
          { path: FANG_JSON, content: `${JSON.stringify(next, null, 2)}\n` },
          { path: FANG_LOG, content: `${JSON.stringify({ entries: [...liveLog, entry] }, null, 2)}\n` },
        ],
      );
      setMaster(next);
      setLog([...liveLog, entry]);
      setSaved({ url: commit.html_url, text: `บันทึก ${month} ${year} =${bpd.toFixed(2)} บาร์เรล/วัน แล้ว` });
      setAmount("");
      setReason("");
      setReference("");
      setRevertOf(undefined);
    } catch (e) {
      setError(`บันทึกไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const yearLog = log.toReversed();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-700 dark:text-sky-300">PTIT FOCUS STATISTICS · ADMIN</p>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950 dark:text-white sm:text-3xl">ข้อมูลน้ำมันดิบแหล่งฝาง (กรมการพลังงานทหาร)</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          กรอกน้ำมันดิบสุทธิที่ผลิตได้ของแต่ละเดือน ระบบคิดเป็นบาร์เรล/วันให้ · บันทึกแล้วเว็บจะอัปเดตทุกหน้าภายในประมาณ 5 นาที · ทุกการแก้ไขมีประวัติและคืนค่าเดิมได้
        </p>
      </div>

      <GithubAccessPanel access={access} />
      {loadError && <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">{loadError}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        {/* Year table */}
        <section className="glass-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">ข้อมูลรายเดือน</h3>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
              ปี
              <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={`${field} w-44 font-semibold`}>
                {years.map((y) => (
                  <option key={y} value={y}>{y} · {filledMonths(y) ? `มีข้อมูล ${filledMonths(y)} เดือน` : "ยังไม่มีข้อมูล"}</option>
                ))}
              </select>
            </label>
          </div>
          <div role="region" tabIndex={0} aria-label="ตารางข้อมูลฝางรายเดือน" className="mt-3 overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">ตารางข้อมูลฝางรายเดือน</caption>
              <thead className="text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-2 py-2">เดือน</th>
                  <th scope="col" className="px-2 py-2 text-right">บาร์เรล/วัน</th>
                  <th scope="col" className="px-2 py-2 text-right">บาร์เรลทั้งเดือน</th>
                  <th scope="col" className="px-2 py-2">แก้ไขล่าสุด</th>
                  <th scope="col" className="px-2 py-2"><span className="sr-only">แก้ไข</span></th>
                </tr>
              </thead>
              <tbody>
                {THAI_MONTHS.map((m, i) => {
                  const value = master?.[String(year)]?.[m] || 0;
                  const last = lastChange(m);
                  return (
                    <tr key={m} className={`border-t border-slate-100 dark:border-slate-800 ${i === monthIndex ? "bg-sky-50 dark:bg-sky-950/40" : ""}`}>
                      <th scope="row" className="px-2 py-2.5 font-semibold text-slate-800 dark:text-slate-100">{m}</th>
                      <td className="px-2 py-2.5 text-right tabular-nums">
                        {value > 0 ? bpdText(value) : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">ยังไม่มีข้อมูล</span>}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">{value > 0 ? formatNumber(barrelsFromBpd(value, year, i), 2) : "-"}</td>
                      <td className="px-2 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                        {last ? `${new Date(last.at).toLocaleDateString("th-TH")} · @${last.by}` : value > 0 ? "ก่อนเริ่มเก็บประวัติ" : ""}
                      </td>
                      <td className="px-2 py-1 text-right">
                        <button type="button" onClick={() => edit(i)} disabled={!account} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-40 dark:text-sky-300 dark:hover:bg-slate-800">
                          <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                          {value > 0 ? "แก้" : "กรอก"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Entry form */}
        <section id="fang-form" className="glass-panel space-y-4 p-5" aria-label="กรอกข้อมูลฝาง">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">กรอกข้อมูล</h3>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
              ปี
              <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={`${field} mt-1 font-semibold`}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
              เดือน
              <select value={monthIndex} onChange={(e) => { setMonthIndex(Number(e.target.value)); setSaved(null); }} className={`${field} mt-1 font-semibold`}>
                {THAI_MONTHS.map((m, i) => {
                  const v = master?.[String(year)]?.[m] || 0;
                  return <option key={m} value={i}>{m} · {v > 0 ? `มีข้อมูล ${bpdText(v)}` : "ยังไม่มีข้อมูล"}</option>;
                })}
              </select>
            </label>
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-slate-600 dark:text-slate-300">กรอกเป็น</legend>
            <div className="mt-1 inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900">
              {([["barrels", `บาร์เรลทั้งเดือน (${days} วัน)`], ["bpd", "บาร์เรล/วัน"]] as const).map(([key, text]) => (
                <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)} className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${mode === key ? "bg-sky-700 text-white" : "text-slate-600 dark:text-slate-300"}`}>
                  {text}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
            {mode === "barrels" ? "น้ำมันดิบสุทธิที่ผลิตได้ (บาร์เรล)" : "น้ำมันดิบ (บาร์เรล/วัน)"}
            <input inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setSaved(null); }} placeholder={mode === "barrels" ? "เช่น 18,772.09" : "เช่น 605.55"} className={`${field} mt-1 text-lg font-semibold tabular-nums`} />
          </label>

          {valid && (
            <div className="rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-900" role="status">
              <p className="font-semibold text-slate-900 dark:text-white">
                = {formatNumber(bpd, 2)} บาร์เรล/วัน <span className="font-normal text-slate-500">· {formatNumber(barrels, 2)} บาร์เรล ÷ {days} วัน</span>
              </p>
              {current > 0 && <p className="mt-1 text-slate-600 dark:text-slate-300">ค่าเดิม {formatNumber(current, 2)} → ใหม่ {formatNumber(bpd, 2)}</p>}
              {others !== null && (
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  น้ำมันดิบรวมประเทศเดือนนี้จะเป็น <b>{formatNumber(others + bpd, 0)}</b> บาร์เรล/วัน (ไม่รวมฝาง {formatNumber(others, 0)})
                </p>
              )}
            </div>
          )}
          {warnings.map((w) => (
            <p key={w} role="alert" className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
              <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              {w} · ตรวจตัวเลขอีกครั้งก่อนบันทึก
            </p>
          ))}

          <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
            เลขที่หนังสือ / วันที่เอกสาร (ไม่บังคับ)
            <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="เช่น ที่ กห …/2569 ลงวันที่ …" className={`${field} mt-1`} />
          </label>
          <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
            หมายเหตุ / เหตุผลการแก้ (ไม่บังคับ)
            <input value={reason} onChange={(e) => setReason(e.target.value)} className={`${field} mt-1`} />
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400">ไม่ต้องแนบไฟล์ PDF ระบบเก็บเฉพาะตัวเลขกับเลขที่หนังสืออ้างอิง</p>

          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900 dark:bg-red-950/50 dark:text-red-200">{error}</p>}
          {saved && (
            <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
              {saved.text} · <a href={saved.url} target="_blank" rel="noreferrer" className="font-semibold underline">ดู commit</a> ·{" "}
              <a href={ACTIONS_URL} target="_blank" rel="noreferrer" className="font-semibold underline">ดูสถานะอัปเดตเว็บ</a>
            </p>
          )}
          <button type="button" onClick={save} disabled={!account || !valid || saving} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-base font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
            {saving ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Save aria-hidden="true" className="h-4 w-4" />}
            {account ? `บันทึก ${month} ${year}` : "เข้าสู่ระบบก่อนจึงจะบันทึกได้"}
          </button>
        </section>
      </div>

      {/* History */}
      <section className="glass-panel p-5">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
          <History aria-hidden="true" className="h-4 w-4 text-sky-600" />
          ประวัติการแก้ไข
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">เริ่มเก็บตั้งแต่การบันทึกครั้งแรกผ่านหน้านี้ · ค่าก่อนหน้านั้นดูได้จากประวัติ commit บน GitHub</p>
        {yearLog.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">ยังไม่มีรายการ</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {yearLog.slice(0, 30).map((e) => (
              <li key={e.at} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
                <span className="w-44 shrink-0 text-xs text-slate-500 dark:text-slate-400">{new Date(e.at).toLocaleString("th-TH")} · @{e.by}</span>
                <span className="font-semibold text-slate-900 dark:text-white">{e.month} {e.year}</span>
                <span className="tabular-nums">
                  {e.before === null ? "ใหม่" : formatNumber(e.before, 2)} → <b>{formatNumber(e.after, 2)}</b> บาร์เรล/วัน
                </span>
                <span className="min-w-0 flex-1 truncate text-xs text-slate-500 dark:text-slate-400">
                  {[e.barrels ? `${formatNumber(e.barrels, 2)} บาร์เรล` : "", e.reference, e.reason].filter(Boolean).join(" · ")}
                </span>
                {account && (
                  <button type="button" onClick={() => useOldValue(e)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-sky-700 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-slate-800">
                    <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                    ใช้ค่าก่อนหน้า
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
