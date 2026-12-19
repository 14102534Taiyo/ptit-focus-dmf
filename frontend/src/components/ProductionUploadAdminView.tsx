"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, FileUp, History, Loader2, RefreshCw, Save, Trash2, TriangleAlert } from "lucide-react";
import { ProductionRecord } from "@/types/hydrocarbon";
import { THAI_MONTHS } from "@/lib/reporting";
import { formatNumber } from "@/lib/utils";
import { ACTIONS_URL, RAW_URL, commitFiles, listDir, readFile } from "@/lib/github";
import {
  FieldDifference,
  ISSUE_TEXT,
  ParsedUpload,
  Totals,
  UPLOAD_DIR,
  UPLOAD_LOG,
  UPLOAD_SETTINGS,
  UPLOAD_STATUS,
  UploadLogEntry,
  UploadPayload,
  UploadStatus,
  UploadStatusMonth,
  compareWithDmf,
  decodeCsv,
  dmfRowsOf,
  monthKey,
  parseProductionCsv,
  uploadTotals,
} from "@/lib/production-upload";
import { GithubAccessPanel } from "@/components/GithubAccessPanel";
import { useConfirm } from "@/components/ConfirmDialog";
import { useGithubAccess } from "@/lib/use-github-access";

const control =
  "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

interface ProductionUploadAdminViewProps {
  /** Production records as DMF reported them (no operator history applied), all loaded years */
  rawRecords: ProductionRecord[];
  availableYears: number[];
  loadedYears: Set<number>;
  ensureYears?: (years: number[]) => void;
}

const TOTAL_LABELS: [keyof Totals, string, number][] = [
  ["gas_mmscfd", "ก๊าซ (MMSCFD)", 2],
  ["condensate_bpd", "คอนเดนเสท (BPD)", 0],
  ["crude_bpd", "น้ำมันดิบ (BPD)", 0],
  ["total_boed", "รวม (BOED)", 0],
];

interface Settings {
  use: Record<string, "dmf" | "upload">;
}

const monthText = (key: string) => {
  const [year, month] = key.split("-").map(Number);
  return `${THAI_MONTHS[month - 1]} ${year}`;
};

function TotalsTable({ upload, dmf }: { upload: Totals; dmf: Totals | null }) {
  return (
    <table className="w-full text-sm">
      <thead className="text-xs text-slate-500 dark:text-slate-400">
        <tr>
          <th scope="col" className="py-1 text-left font-medium">รวมทั้งประเทศ (ไม่รวมฝาง)</th>
          <th scope="col" className="py-1 text-right font-medium">ไฟล์อัปโหลด</th>
          {dmf && <th scope="col" className="py-1 text-right font-medium">DMF</th>}
        </tr>
      </thead>
      <tbody>
        {TOTAL_LABELS.map(([key, label, digits]) => {
          const same = dmf ? Math.abs(upload[key] - dmf[key]) <= Math.max(0.01, Math.abs(dmf[key]) * 0.0005) : true;
          return (
            <tr key={key} className="border-t border-slate-100 dark:border-slate-800">
              <th scope="row" className="py-1.5 text-left font-medium text-slate-700 dark:text-slate-200">{label}</th>
              <td className={`py-1.5 text-right tabular-nums ${same ? "" : "font-bold text-amber-700 dark:text-amber-300"}`}>{formatNumber(upload[key], digits)}</td>
              {dmf && <td className="py-1.5 text-right tabular-nums">{formatNumber(dmf[key], digits)}</td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function DifferenceList({ items, total }: { items: FieldDifference[]; total: number }) {
  if (!items.length) return null;
  return (
    <div role="region" tabIndex={0} aria-label="รายการแหล่งที่ค่าต่างจากเดิม" className="max-h-72 overflow-auto rounded-xl border border-amber-200 dark:border-amber-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
      <table className="w-full text-sm">
        <caption className="sr-only">รายการแหล่งที่ค่าต่างจากเดิม</caption>
        <thead className="sticky top-0 bg-amber-50 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <tr>
            <th scope="col" className="px-2 py-1.5 text-left font-semibold">แหล่ง</th>
            <th scope="col" className="px-2 py-1.5 text-left font-semibold">เรื่อง</th>
            <th scope="col" className="px-2 py-1.5 text-right font-semibold">อัปโหลด (BOED)</th>
            <th scope="col" className="px-2 py-1.5 text-right font-semibold">DMF (BOED)</th>
          </tr>
        </thead>
        <tbody>
          {items.map((d) => (
            <tr key={`${d.area}|${d.block}|${d.field}`} className="border-t border-amber-100 dark:border-amber-900/60">
              <td className="px-2 py-1.5">{d.field} <span className="text-xs text-slate-500">· {d.block}</span></td>
              <td className="px-2 py-1.5">{ISSUE_TEXT[d.issue]}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{d.upload_boed === null ? "-" : formatNumber(d.upload_boed, 2)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{d.dmf_boed === null ? "-" : formatNumber(d.dmf_boed, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {total > items.length && <p className="px-2 py-1.5 text-xs text-slate-500">และอีก {total - items.length} แหล่ง</p>}
    </div>
  );
}

/** Admin tab: upload a production month as CSV when DMF has not published it (or publishes a wrong file). */
export function ProductionUploadAdminView({ rawRecords, availableYears, loadedYears, ensureYears }: ProductionUploadAdminViewProps) {
  const access = useGithubAccess();
  const { account } = access;
  const [confirm, confirmDialog] = useConfirm();
  // The token box can hold typed text before sign-in; only a checked token is used
  const token = account ? access.token : "";

  const latestYear = Math.max(...availableYears, 0);
  const years = useMemo(() => {
    const list = Array.from(new Set([latestYear + 1, ...availableYears])).sort((a, b) => b - a);
    return list.slice(0, 6);
  }, [availableYears, latestYear]);

  // Uploaded months in the repository, the ETL's last comparison and the admin's choices
  const [uploaded, setUploaded] = useState<string[]>([]);
  const [status, setStatus] = useState<UploadStatus | null>(null);
  const [settings, setSettings] = useState<Settings>({ use: {} });
  const [log, setLog] = useState<UploadLogEntry[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const readJson = async <T,>(path: string, fallback: T): Promise<T> => {
        try {
          if (token) return JSON.parse((await readFile(token, path)).text) as T;
          const response = await fetch(`${RAW_URL}/${path}`, { cache: "no-store" });
          return response.ok ? ((await response.json()) as T) : fallback;
        } catch {
          return fallback;
        }
      };
      const [files, nextStatus, nextSettings, nextLog] = await Promise.all([
        listDir(token, UPLOAD_DIR),
        readJson<UploadStatus | null>(UPLOAD_STATUS, null),
        readJson<Settings>(UPLOAD_SETTINGS, { use: {} }),
        readJson<{ entries: UploadLogEntry[] }>(UPLOAD_LOG, { entries: [] }),
      ]);
      setUploaded(files.filter((f) => f.name.endsWith(".json")).map((f) => f.name.replace(/\.json$/, "")).sort().reverse());
      setStatus(nextStatus);
      setSettings({ use: nextSettings.use || {} });
      setLog(nextLog.entries || []);
      setLoadError(null);
    } catch (e) {
      setLoadError(`โหลดรายการไฟล์ที่อัปโหลดไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setRefreshing(false);
    }
  }, [token]);
  useEffect(() => {
    refresh();
  }, [refresh, account]);

  // ---- New upload ----
  const [year, setYear] = useState(latestYear);
  const [month, setMonth] = useState(1);
  const [fileName, setFileName] = useState("");
  const [csvText, setCsvText] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ url: string; text: string } | null>(null);

  useEffect(() => {
    if (year <= latestYear && !loadedYears.has(year)) ensureYears?.([year]);
  }, [year, latestYear, loadedYears, ensureYears]);

  const dmfMonths = useMemo(() => {
    const set = new Set<number>();
    rawRecords.forEach((r) => {
      if (Number(r.ปี) === year && String(r.ไฟล์ที่มา || "").startsWith("DMF_")) set.add(Number(r.ลำดับเดือน));
    });
    return set;
  }, [rawRecords, year]);

  // Month read from a file name wins; otherwise start on the first month DMF has not published
  const monthFromFile = useRef<number | null>(null);
  useEffect(() => {
    if (monthFromFile.current) {
      setMonth(monthFromFile.current);
      monthFromFile.current = null;
      return;
    }
    const missing = THAI_MONTHS.findIndex((_, i) => !dmfMonths.has(i + 1));
    setMonth(missing >= 0 ? missing + 1 : 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, dmfMonths.size]);

  const parsed: ParsedUpload | null = useMemo(() => (csvText ? parseProductionCsv(csvText, year, month) : null), [csvText, year, month]);
  const yearReady = year > latestYear || loadedYears.has(year);
  const dmfRows = useMemo(() => dmfRowsOf(rawRecords, year, month), [rawRecords, year, month]);
  const totals = parsed && parsed.rows.length ? uploadTotals(parsed.rows, year, month) : null;
  const dmfTotals = dmfRows.length ? uploadTotals(dmfRows, year, month) : null;
  const differences = parsed && dmfRows.length ? compareWithDmf(dmfRows, parsed.rows) : [];
  const key = monthKey(year, month);
  const replacing = uploaded.includes(key);
  const canSave = !!account && !!parsed && parsed.rows.length > 0 && parsed.errors.length === 0 && !saving;

  const pickFile = async (file: File | undefined) => {
    setSaved(null);
    setError(null);
    if (!file) return;
    setFileName(file.name);
    setCsvText(decodeCsv(await file.arrayBuffer()));
    // Take year and month from a DMF-style name (createpetroleum_2569_10...) when there is one
    const match = file.name.match(/(25\d\d)[_-](\d{1,2})(?!\d)/);
    if (match && Number(match[2]) >= 1 && Number(match[2]) <= 12) {
      monthFromFile.current = Number(match[2]);
      setMonth(Number(match[2]));
      setYear(Number(match[1]));
    }
  };

  const appendLog = async (entry: UploadLogEntry) => {
    const live = await readFile(token, UPLOAD_LOG)
      .then((f) => (JSON.parse(f.text).entries || []) as UploadLogEntry[])
      .catch(() => [] as UploadLogEntry[]);
    return [...live, entry];
  };

  const save = async () => {
    if (!canSave || !parsed || !account || !totals) return;
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      const at = new Date().toISOString();
      const payload: UploadPayload = {
        year,
        month,
        source_file: fileName || `${key}.csv`,
        uploaded_at: at,
        uploaded_by: account.login,
        ...(note.trim() ? { note: note.trim() } : {}),
        rows: parsed.rows,
      };
      const entries = await appendLog({
        at,
        by: account.login,
        action: "upload",
        key,
        file: payload.source_file,
        rows: parsed.rows.length,
        total_boed: Number(totals.total_boed.toFixed(2)),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      const commit = await commitFiles(
        token,
        `upload: production ${THAI_MONTHS[month - 1]} ${year} (${parsed.rows.length} rows) (@${account.login})\n\n${note.trim() || "อัปโหลดผ่านหน้าผู้ดูแล"}\nไฟล์: ${payload.source_file}`,
        [
          { path: `${UPLOAD_DIR}/${key}.json`, content: `${JSON.stringify(payload, null, 2)}\n` },
          { path: `${UPLOAD_DIR}/${key}.csv`, content: csvText },
          { path: UPLOAD_LOG, content: `${JSON.stringify({ entries }, null, 2)}\n` },
        ],
      );
      setLog(entries);
      setUploaded((list) => Array.from(new Set([key, ...list])).sort().reverse());
      setSaved({
        url: commit.html_url,
        text: `บันทึก ${THAI_MONTHS[month - 1]} ${year} แล้ว · ${dmfRows.length ? "DMF มีเดือนนี้แล้ว เว็บยังใช้ DMF จนกว่าจะเลือกใช้ไฟล์อัปโหลด" : "DMF ยังไม่มีเดือนนี้ เว็บจะใช้ไฟล์อัปโหลด"} · อัปเดตภายในประมาณ 5–10 นาที`,
      });
      setCsvText("");
      setFileName("");
      setNote("");
    } catch (e) {
      setError(`บันทึกไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  // ---- Uploaded months ----
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const statusOf = (k: string): UploadStatusMonth | undefined => status?.months.find((m) => m.key === k);

  const setPreference = async (k: string, useUpload: boolean) => {
    if (!account) return;
    setBusyKey(k);
    setListError(null);
    try {
      const live = await readFile(token, UPLOAD_SETTINGS)
        .then((f) => JSON.parse(f.text) as Settings)
        .catch(() => ({ use: {} }) as Settings);
      const use = { ...(live.use || {}) };
      if (useUpload) use[k] = "upload";
      else delete use[k];
      const entries = await appendLog({ at: new Date().toISOString(), by: account.login, action: useUpload ? "use_upload" : "use_dmf", key: k });
      await commitFiles(token, `upload: ${monthText(k)} uses ${useUpload ? "the uploaded file" : "DMF"} (@${account.login})`, [
        { path: UPLOAD_SETTINGS, content: `${JSON.stringify({ use }, null, 2)}\n` },
        { path: UPLOAD_LOG, content: `${JSON.stringify({ entries }, null, 2)}\n` },
      ]);
      setSettings({ use });
      setLog(entries);
    } catch (e) {
      setListError(`บันทึกไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setBusyKey(null);
    }
  };

  const remove = async (k: string) => {
    if (!account) return;
    if (!(await confirm({ title: `ลบไฟล์อัปโหลดของ ${monthText(k)}?`, detail: "เว็บจะกลับไปใช้ข้อมูล DMF ของเดือนนี้ (ถ้ามี)", confirmLabel: "ลบไฟล์", destructive: true }))) return;
    setBusyKey(k);
    setListError(null);
    try {
      const live = await readFile(token, UPLOAD_SETTINGS)
        .then((f) => JSON.parse(f.text) as Settings)
        .catch(() => ({ use: {} }) as Settings);
      const use = { ...(live.use || {}) };
      const hadSetting = k in use;
      delete use[k];
      const csv = (await listDir(token, UPLOAD_DIR)).some((f) => f.name === `${k}.csv`);
      const entries = await appendLog({ at: new Date().toISOString(), by: account.login, action: "delete", key: k });
      await commitFiles(token, `upload: remove ${monthText(k)} (@${account.login})`, [
        { path: `${UPLOAD_DIR}/${k}.json`, content: null },
        ...(csv ? [{ path: `${UPLOAD_DIR}/${k}.csv`, content: null }] : []),
        ...(hadSetting ? [{ path: UPLOAD_SETTINGS, content: `${JSON.stringify({ use }, null, 2)}\n` }] : []),
        { path: UPLOAD_LOG, content: `${JSON.stringify({ entries }, null, 2)}\n` },
      ]);
      setUploaded((list) => list.filter((x) => x !== k));
      setSettings({ use });
      setLog(entries);
    } catch (e) {
      setListError(`ลบไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setBusyKey(null);
    }
  };

  const actionText: Record<UploadLogEntry["action"], string> = {
    upload: "อัปโหลด",
    delete: "ลบไฟล์",
    use_upload: "เลือกใช้ไฟล์อัปโหลด",
    use_dmf: "กลับไปใช้ DMF",
  };

  return (
    <div className="space-y-6">
      {confirmDialog}
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-700 dark:text-sky-300">PTIT FOCUS STATISTICS · ADMIN</p>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950 dark:text-white sm:text-3xl">อัปโหลดข้อมูลการผลิต (CSV)</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          ใช้เมื่อ DMF ยังไม่เผยแพร่ไฟล์ของเดือนนั้น หรือไฟล์ของ DMF มีปัญหา · ค่าเริ่มต้นเว็บใช้ข้อมูล DMF เสมอ ไฟล์อัปโหลดจะถูกใช้เมื่อ DMF ยังไม่มีเดือนนั้น
          หรือเมื่อเลือก &quot;ใช้ไฟล์อัปโหลดแทน DMF&quot; · ระบบเทียบกับ DMF ใหม่ทุกครั้งที่ซิงก์ข้อมูล เดือนที่ DMF เผยแพร่ภายหลังจึงถูกตรวจให้อัตโนมัติ
        </p>
      </div>

      <GithubAccessPanel access={access} />
      {loadError && <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">{loadError}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <section className="glass-panel space-y-4 p-5" aria-label="อัปโหลดไฟล์ใหม่">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">อัปโหลดไฟล์ใหม่</h3>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
              ปี
              <select value={year} onChange={(e) => { setYear(Number(e.target.value)); setSaved(null); }} className={`${control} mt-1 font-semibold`}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
              เดือน
              <select value={month} onChange={(e) => { setMonth(Number(e.target.value)); setSaved(null); }} className={`${control} mt-1 font-semibold`}>
                {THAI_MONTHS.map((m, i) => {
                  const k = monthKey(year, i + 1);
                  const tags = [dmfMonths.has(i + 1) ? "DMF มีแล้ว" : "", uploaded.includes(k) ? "มีไฟล์อัปโหลด" : ""].filter(Boolean).join(" · ");
                  return <option key={m} value={i + 1}>{m}{tags ? ` · ${tags}` : ""}</option>;
                })}
              </select>
            </label>
          </div>

          <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
            ไฟล์ CSV
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }}
              className="mt-1 block w-full text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-sky-700 file:px-4 file:font-semibold file:text-white hover:file:bg-sky-800"
            />
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            รูปแบบเดียวกับตารางหน้าเว็บ DMF: พื้นที่, แปลง, แหล่ง, ก๊าซ (ล้านลบ.ฟุต/วัน), ก๊าซเทียบเท่าน้ำมันดิบ, ก๊าซธรรมชาติเหลว (บาร์เรล/วัน),
            เหลวเทียบเท่าน้ำมันดิบ, น้ำมันดิบ, จำนวนวันที่ผลิต, หมายเหตุ · บรรทัดชื่อรายงานด้านบนใช้ตรวจเดือนเท่านั้น · ไม่ต้องใส่แถวฝาง
          </p>
          {fileName && <p className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100"><FileUp aria-hidden="true" className="h-4 w-4 text-sky-600" />{fileName}</p>}

          <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
            หมายเหตุ (ไม่บังคับ)
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น คัดลอกจากหน้าเว็บ DMF วันที่ …" className={`${control} mt-1`} />
          </label>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900 dark:bg-red-950/50 dark:text-red-200">{error}</p>}
          {saved && (
            <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
              {saved.text} · <a href={saved.url} target="_blank" rel="noreferrer" className="font-semibold underline">ดู commit</a> ·{" "}
              <a href={ACTIONS_URL} target="_blank" rel="noreferrer" className="font-semibold underline">ดูสถานะอัปเดตเว็บ</a>
            </p>
          )}
          <button type="button" onClick={save} disabled={!canSave} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-base font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
            {saving ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Save aria-hidden="true" className="h-4 w-4" />}
            {!account ? "เข้าสู่ระบบก่อนจึงจะบันทึกได้" : `${replacing ? "แทนที่ไฟล์เดิมของ" : "บันทึก"} ${THAI_MONTHS[month - 1]} ${year}`}
          </button>
        </section>

        <section className="glass-panel space-y-4 p-5" aria-label="ตรวจไฟล์ก่อนบันทึก" aria-live="polite">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">ตรวจไฟล์ก่อนบันทึก</h3>
          {!parsed ? (
            <p className="text-sm text-slate-500">เลือกไฟล์ CSV เพื่อดูผลตรวจ</p>
          ) : (
            <>
              {parsed.errors.length > 0 && (
                <div role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900 dark:bg-red-950/50 dark:text-red-200">
                  <p className="font-semibold">ต้องแก้ไฟล์ก่อนบันทึก ({parsed.errors.length})</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">{parsed.errors.slice(0, 15).map((e) => <li key={e}>{e}</li>)}</ul>
                </div>
              )}
              {parsed.warnings.map((w) => (
                <p key={w} className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                  {w}
                </p>
              ))}
              {totals && (
                <>
                  <p className="text-sm text-slate-700 dark:text-slate-200">
                    พบ <b>{parsed.rows.length}</b> แถว · {parsed.rows.filter((r) => r.area === "ในทะเล").length} แถวในทะเล ·{" "}
                    {parsed.rows.filter((r) => r.area === "บนบก").length} แถวบนบก
                  </p>
                  <TotalsTable upload={totals} dmf={dmfTotals} />
                  {!yearReady ? (
                    <p className="text-sm text-slate-500"><Loader2 aria-hidden="true" className="mr-1 inline h-4 w-4 animate-spin" />กำลังโหลดข้อมูล DMF ปี {year} เพื่อเทียบ…</p>
                  ) : dmfRows.length === 0 ? (
                    <p className="rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900 dark:bg-sky-950/50 dark:text-sky-200">
                      DMF ยังไม่เผยแพร่ {THAI_MONTHS[month - 1]} {year} · บันทึกแล้วเว็บจะใช้ไฟล์นี้ และจะเทียบให้อัตโนมัติเมื่อ DMF เผยแพร่
                    </p>
                  ) : differences.length === 0 ? (
                    <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
                      <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                      ตรงกับข้อมูล DMF ทุกแหล่ง ({dmfRows.length} แถว) · เว็บจะใช้ข้อมูล DMF ต่อ
                    </p>
                  ) : (
                    <>
                      <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                        <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                        ต่างจาก DMF {differences.length} แหล่ง · ถ้าบันทึก เว็บจะยังใช้ข้อมูล DMF จนกว่าจะเลือก &quot;ใช้ไฟล์อัปโหลดแทน DMF&quot; ในรายการด้านล่าง
                      </p>
                      <DifferenceList items={differences.slice(0, 100)} total={differences.length} />
                    </>
                  )}
                  <details className="text-sm">
                    <summary className="min-h-11 cursor-pointer py-2 font-semibold text-sky-700 dark:text-sky-300">ดูข้อมูลทุกแถว</summary>
                    <div role="region" tabIndex={0} aria-label="ข้อมูลทุกแถวในไฟล์" className="max-h-80 overflow-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
                      <table className="w-full text-xs">
                        <caption className="sr-only">ข้อมูลทุกแถวในไฟล์</caption>
                        <thead className="sticky top-0 bg-white text-slate-500 dark:bg-slate-950">
                          <tr>
                            {["พื้นที่", "แปลง", "แหล่ง", "ก๊าซ MMSCFD", "รวม BOED", "วัน"].map((h) => <th key={h} scope="col" className="px-1.5 py-1 text-left font-medium">{h}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {parsed.rows.map((r, i) => (
                            <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                              <td className="px-1.5 py-1">{r.area}</td>
                              <td className="px-1.5 py-1">{r.block}</td>
                              <td className="px-1.5 py-1">{r.field}</td>
                              <td className="px-1.5 py-1 text-right tabular-nums">{formatNumber(r.gas_mmscfd, 2)}</td>
                              <td className="px-1.5 py-1 text-right tabular-nums">{formatNumber(r.gas_boed + r.cond_boed + r.crude_bpd, 2)}</td>
                              <td className="px-1.5 py-1 text-right tabular-nums">{r.days || "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </>
              )}
            </>
          )}
        </section>
      </div>

      <section className="glass-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">เดือนที่มีไฟล์อัปโหลด</h3>
          <button type="button" onClick={refresh} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900">
            <RefreshCw aria-hidden="true" className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            โหลดใหม่
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          ผลเทียบกับ DMF มาจากการซิงก์ข้อมูลครั้งล่าสุด{status ? ` (${new Date(status.checked_at).toLocaleString("th-TH")})` : ""} · หลังบันทึกหรือเปลี่ยนตัวเลือก รอประมาณ 5–10 นาทีให้ระบบซิงก์ใหม่
        </p>
        {listError && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900 dark:bg-red-950/50 dark:text-red-200">{listError}</p>}
        {uploaded.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">ยังไม่มีไฟล์อัปโหลด</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {uploaded.map((k) => {
              const s = statusOf(k);
              const useUpload = settings.use[k] === "upload";
              const pending = !s || s.preference !== (useUpload ? "upload" : "dmf");
              const state = !s
                ? { text: "รอระบบซิงก์ตรวจ", tone: "text-slate-500" }
                : !s.dmf_available
                  ? { text: "DMF ยังไม่เผยแพร่", tone: "text-sky-700 dark:text-sky-300" }
                  : s.difference_count === 0
                    ? { text: "ตรงกับ DMF", tone: "text-emerald-700 dark:text-emerald-300" }
                    : { text: `ต่างจาก DMF ${s.difference_count} แหล่ง`, tone: "text-amber-700 dark:text-amber-300" };
              return (
                <li key={k} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span className="w-36 font-semibold text-slate-900 dark:text-white">{monthText(k)}</span>
                    <span className={`text-sm font-semibold ${state.tone}`}>{state.text}</span>
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      เว็บใช้: <b>{s ? (s.used === "upload" ? "ไฟล์อัปโหลด" : "DMF") : "-"}</b>
                      {s && pending && <span className="text-xs text-slate-500"> (รอซิงก์)</span>}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs text-slate-500 dark:text-slate-400">
                      {s?.source_file}{s?.uploaded_by ? ` · @${s.uploaded_by}` : ""}{s?.uploaded_at ? ` · ${new Date(s.uploaded_at).toLocaleString("th-TH")}` : ""}
                    </span>
                    <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={useUpload}
                        disabled={!account || busyKey === k}
                        onChange={(e) => setPreference(k, e.target.checked)}
                        className="h-5 w-5 accent-sky-700"
                      />
                      ใช้ไฟล์อัปโหลดแทน DMF
                    </label>
                    {account && (
                      <button type="button" onClick={() => remove(k)} disabled={busyKey === k} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40 dark:text-red-300 dark:hover:bg-slate-800">
                        {busyKey === k ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Trash2 aria-hidden="true" className="h-4 w-4" />}
                        ลบ
                      </button>
                    )}
                  </div>
                  {s?.dmf_revised_after_upload?.length ? (
                    <p role="alert" className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                      <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        DMF แก้ข้อมูลเดือนนี้หลังจากอัปโหลด ({s.dmf_revised_after_upload.map((r) => `${new Date(r.detected_at).toLocaleDateString("th-TH")} · ${r.change_count} ค่า`).join(", ")})
                        {useUpload ? " · เว็บยังใช้ไฟล์อัปโหลดอยู่ ตรวจว่ายังควรใช้หรือไม่ (ดูแท็บ DMF แก้ไขย้อนหลัง)" : " · เว็บใช้ข้อมูล DMF ฉบับใหม่แล้ว"}
                      </span>
                    </p>
                  ) : null}
                  {s && s.dmf_available && (
                    <details className="text-sm">
                      <summary className="min-h-11 cursor-pointer py-2 font-semibold text-sky-700 dark:text-sky-300">ดูผลเทียบกับ DMF</summary>
                      <div className="space-y-3">
                        <TotalsTable upload={s.upload_totals} dmf={s.dmf_totals} />
                        <DifferenceList items={s.differences} total={s.difference_count} />
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="glass-panel p-5">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
          <History aria-hidden="true" className="h-4 w-4 text-sky-600" />
          ประวัติ
        </h3>
        {log.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">ยังไม่มีรายการ</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {log.toReversed().slice(0, 30).map((e) => (
              <li key={`${e.at}-${e.key}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
                <span className="w-44 shrink-0 text-xs text-slate-500 dark:text-slate-400">{new Date(e.at).toLocaleString("th-TH")} · @{e.by}</span>
                <span className="font-semibold text-slate-900 dark:text-white">{monthText(e.key)}</span>
                <span>{actionText[e.action]}</span>
                <span className="min-w-0 flex-1 truncate text-xs text-slate-500 dark:text-slate-400">
                  {[e.file, e.rows ? `${e.rows} แถว` : "", e.total_boed ? `${formatNumber(e.total_boed, 0)} BOED` : "", e.note].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
