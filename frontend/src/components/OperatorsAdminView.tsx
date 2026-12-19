"use client";

import { OperatorRecheckList } from "@/components/OperatorRecheckList";
import React, { useEffect, useMemo, useState } from "react";
import { History, Loader2, Plus, Save, Search, Trash2, TriangleAlert, ExternalLink } from "lucide-react";
import { ProductionRecord } from "@/types/hydrocarbon";
import { ACTIONS_URL, commitFiles, readFile } from "@/lib/github";
import { GithubAccessPanel } from "@/components/GithubAccessPanel";
import { useGithubAccess } from "@/lib/use-github-access";
import { THAI_MONTHS } from "@/lib/reporting";
import { operatorHistory } from "@/lib/operator-changes";
import {
  FieldInfo,
  HISTORY_LOG_PATH,
  HISTORY_PATH,
  OperatorLogEntry,
  OperatorPeriod,
  OperatorRun,
  coverage,
  effectiveRuns,
  groupByField,
  newPeriodId,
  parseYm,
  stampText,
  summarizeFields,
  toYm,
  validatePeriods,
  ymText,
} from "@/lib/operator-periods";
import concessionsRaw from "@/data/concessions.json";
import { ConcessionData, operatorOf } from "@/lib/concessions";

const concessions = concessionsRaw as unknown as ConcessionData;
const COLORS = ["#257de0", "#f47230", "#00a888", "#d28e05", "#e24d8b", "#6a4ce2"];
const input =
  "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

interface OperatorsAdminViewProps {
  /** Production records as loaded, before any operator history is applied */
  rawRecords: ProductionRecord[];
  availableYears: number[];
  loadedYears: Set<number>;
  ensureYears?: (years: number[]) => void;
}

const serialize = (periods: OperatorPeriod[]) =>
  JSON.stringify(
    periods.toSorted((a, b) => a.field.localeCompare(b.field, "th") || (parseYm(a.from) ?? 0) - (parseYm(b.from) ?? 0)),
  );

function YearMonth({
  value,
  onChange,
  years,
  emptyLabel,
  label,
}: {
  value?: string;
  onChange: (value: string) => void;
  years: number[];
  emptyLabel: string;
  label: string;
}) {
  const stamp = parseYm(value);
  const year = stamp ? Math.floor(stamp / 100) : 0;
  const month = stamp ? stamp % 100 : 0;
  return (
    <div className="flex gap-1" role="group" aria-label={label}>
      <select aria-label={`${label} ปี`} value={year} onChange={(e) => onChange(Number(e.target.value) ? toYm(Number(e.target.value), month || 1) : "")} className={`${input} min-w-28`}>
        <option value={0}>{emptyLabel}</option>
        {years.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
      <select aria-label={`${label} เดือน`} value={month} disabled={!year} onChange={(e) => onChange(toYm(year, Number(e.target.value)))} className={`${input} min-w-28 disabled:opacity-40`}>
        {!year && <option value={0}>-</option>}
        {THAI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
    </div>
  );
}

export function OperatorsAdminView({ rawRecords, availableYears, loadedYears, ensureYears }: OperatorsAdminViewProps) {
  const access = useGithubAccess();
  const { token, account } = access;
  const years = useMemo(() => availableYears.toSorted((a, b) => a - b), [availableYears]);
  const yearKey = years.join(",");
  useEffect(() => {
    if (yearKey) ensureYears?.(yearKey.split(",").map(Number));
  }, [yearKey, ensureYears]);
  const loading = years.filter((y) => !loadedYears.has(y)).length;

  const [base, setBase] = useState<OperatorPeriod[]>(operatorHistory.periods);
  const [draft, setDraft] = useState<OperatorPeriod[]>(operatorHistory.periods);
  const [log, setLog] = useState<OperatorLogEntry[]>([]);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ url: string; count: number } | null>(null);
  // Several fields at once: tick them in the list, then give them one operator for one stretch
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState<{ operator: string; from: string; to: string }>({ operator: "", from: "", to: "" });
  const [bulkNote, setBulkNote] = useState<string | null>(null);

  // After sign-in, start from the live file so edits made since the site was built are not lost
  useEffect(() => {
    if (!account) return;
    (async () => {
      try {
        const live = JSON.parse((await readFile(token, HISTORY_PATH)).text).periods as OperatorPeriod[];
        setBase(live);
        setDraft(live);
        const entries = await readFile(token, HISTORY_LOG_PATH).then((f) => JSON.parse(f.text).entries as OperatorLogEntry[]).catch(() => []);
        setLog(entries);
      } catch (e) {
        setError(`โหลดประวัติผู้ดำเนินการไม่สำเร็จ: ${(e as Error).message}`);
      }
    })();
  }, [account, token]);

  const infos = useMemo(() => summarizeFields(rawRecords), [rawRecords]);
  const byField = useMemo(() => groupByField(draft), [draft]);
  const cover = useMemo(() => coverage(infos, draft), [infos, draft]);
  const gapMonths = useMemo(() => new Map(cover.gaps.map((g) => [g.info.field, g.months])), [cover]);
  const operatorNames = useMemo(
    () => Array.from(new Set([...infos.flatMap((i) => Object.values(i.defaults)), ...draft.map((p) => p.operator)].filter((n) => n && n !== "ยังไม่ระบุ"))).sort(),
    [infos, draft],
  );

  const problems = useMemo(() => validatePeriods(draft), [draft]);
  const dirty = serialize(draft) !== serialize(base);
  const diff = useMemo(() => {
    const before = new Map(base.map((p) => [p.id, p]));
    const after = new Map(draft.map((p) => [p.id, p]));
    const entries: Omit<OperatorLogEntry, "at" | "by" | "reason">[] = [];
    draft.forEach((p) => {
      const old = before.get(p.id);
      if (!old) entries.push({ action: "add", field: p.field, after: p });
      else if (JSON.stringify(old) !== JSON.stringify(p)) entries.push({ action: "change", field: p.field, before: old, after: p });
    });
    base.forEach((p) => {
      if (!after.has(p.id)) entries.push({ action: "remove", field: p.field, before: p });
    });
    return entries;
  }, [base, draft]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return infos
      .filter((i) => !onlyGaps || gapMonths.has(i.field))
      .filter((i) => !q || `${i.field} ${i.group} ${i.blocks.join(" ")}`.toLowerCase().includes(q))
      .sort((a, b) => Number(gapMonths.has(b.field)) - Number(gapMonths.has(a.field)) || a.region.localeCompare(b.region) || a.field.localeCompare(b.field, "th"));
  }, [infos, query, onlyGaps, gapMonths]);

  const info: FieldInfo | undefined = infos.find((i) => i.field === selected);
  const runs: OperatorRun[] = info ? effectiveRuns(info, byField.get(info.field)) : [];
  const colorOf = (operator: string) => COLORS[Math.max(0, operatorNames.indexOf(operator)) % COLORS.length];
  const periods = info ? byField.get(info.field) || [] : [];
  const blockCodes = info ? Array.from(new Set(info.blocks.flatMap((b) => b.split(/\s+/)))) : [];
  const dmfOperators = info
    ? blockCodes.flatMap((code) => concessions.blocks.filter((b) => b.block === code && !b.remark.startsWith("Thailand-Cambodia")).map((b) => ({ code, area: b.remark, name: operatorOf(b)?.name || "" })))
    : [];

  const update = (id: string, patch: Partial<OperatorPeriod>) => {
    setDraft((d) => d.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    setSaved(null);
  };
  const addPeriod = () => {
    if (!info) return;
    const latest = runs[runs.length - 1];
    setDraft((d) => [
      ...d,
      { id: newPeriodId(), field: info.field, block: blockCodes[0], operator: latest?.known ? latest.operator : "" },
    ]);
    setSaved(null);
  };
  const toggleChecked = (field: string) =>
    setChecked((current) => {
      const next = new Set(current);
      if (!next.delete(field)) next.add(field);
      return next;
    });
  const applyBulk = () => {
    const operator = bulk.operator.trim();
    if (!operator || checked.size === 0) return;
    const start = parseYm(bulk.from) ?? 0;
    const end = parseYm(bulk.to) ?? 999912;
    const added: OperatorPeriod[] = [];
    const skipped: string[] = [];
    checked.forEach((field) => {
      const existing = draft.filter((p) => p.field === field);
      const clash = existing.some((p) => (parseYm(p.from) ?? 0) <= end && (parseYm(p.to) ?? 999912) >= start);
      const firstBlock = infos.find((i) => i.field === field)?.blocks[0]?.split(/\s+/)[0];
      if (clash) skipped.push(field);
      else added.push({ id: newPeriodId(), field, block: firstBlock, operator, ...(bulk.from ? { from: bulk.from } : {}), ...(bulk.to ? { to: bulk.to } : {}) });
    });
    setDraft((d) => [...d, ...added]);
    setChecked(new Set(skipped));
    setBulkNote(
      `เพิ่มช่วงให้ ${added.length} แหล่ง` +
        (skipped.length ? ` · ข้าม ${skipped.length} แหล่งที่มีช่วงซ้อนอยู่แล้ว (ยังเลือกค้างไว้ให้ ไปแก้ทีละแหล่ง): ${skipped.slice(0, 5).join(", ")}${skipped.length > 5 ? " …" : ""}` : ""),
    );
    setSaved(null);
  };
  const remove = (id: string) => setDraft((d) => d.filter((p) => p.id !== id));

  const save = async () => {
    if (!account || !dirty || problems.length) return;
    setSaving(true);
    setError(null);
    try {
      const live = JSON.parse((await readFile(token, HISTORY_PATH)).text).periods as OperatorPeriod[];
      if (serialize(live) !== serialize(base)) {
        throw new Error("ประวัติผู้ดำเนินการบน GitHub ถูกแก้ไขหลังจากคุณเปิดหน้านี้ กรุณาโหลดหน้าใหม่แล้วแก้อีกครั้ง");
      }
      const liveLog = await readFile(token, HISTORY_LOG_PATH).then((f) => JSON.parse(f.text).entries as OperatorLogEntry[]).catch(() => []);
      const at = new Date().toISOString();
      const entries: OperatorLogEntry[] = diff.map((d) => ({ ...d, at, by: account.login, ...(reason.trim() ? { reason: reason.trim() } : {}) }));
      const sorted = draft.toSorted((a, b) => a.field.localeCompare(b.field, "th") || (parseYm(a.from) ?? 0) - (parseYm(b.from) ?? 0));
      const summary = diff.slice(0, 8).map((d) => `- ${d.action} ${d.field}: ${(d.after || d.before)?.operator}`).join("\n");
      const commit = await commitFiles(
        token,
        `operators: ${diff.length} change(s) via admin page (@${account.login})\n\n${reason.trim() ? `${reason.trim()}\n\n` : ""}${summary}${diff.length > 8 ? "\n- …" : ""}`,
        [
          { path: HISTORY_PATH, content: `${JSON.stringify({ periods: sorted }, null, 2)}\n` },
          { path: HISTORY_LOG_PATH, content: `${JSON.stringify({ entries: [...liveLog, ...entries] }, null, 2)}\n` },
        ],
      );
      setBase(sorted);
      setDraft(sorted);
      setLog([...liveLog, ...entries]);
      setSaved({ url: commit.html_url, count: entries.length });
      setReason("");
    } catch (e) {
      setError(`บันทึกไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const readOnly = !account;
  const actionText = { add: "เพิ่ม", change: "แก้", remove: "ลบ" } as const;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-700 dark:text-sky-300">PTIT FOCUS STATISTICS · ADMIN</p>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950 dark:text-white sm:text-3xl">ผู้ดำเนินการตามแหล่งและช่วงเวลา</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          บันทึกว่าแหล่งผลิตแต่ละแหล่งมีผู้ดำเนินการรายใดในแต่ละช่วงเวลา เดือนที่ไม่ได้บันทึกช่วงไว้จะใช้ผู้ดำเนินการตาม Mapping เดิม · ตัวเลขการผลิตไม่เปลี่ยน เปลี่ยนเฉพาะชื่อที่แสดง
        </p>
      </div>

      <GithubAccessPanel access={access} />

      <OperatorRecheckList />

      {/* Coverage */}
      <section className="glass-panel flex flex-wrap items-center gap-4 p-4" aria-label="ความครบถ้วน">
        <div className="min-w-60 flex-1">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            ระบุผู้ดำเนินการแล้ว <span className="text-lg font-black tabular-nums">{cover.percent.toFixed(1)}%</span>
            <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">({cover.known.toLocaleString("th-TH")} จาก {cover.total.toLocaleString("th-TH")} แหล่ง×เดือน)</span>
          </p>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" role="progressbar" aria-valuenow={Math.round(cover.percent)} aria-valuemin={0} aria-valuemax={100} aria-label="ความครบถ้วนของผู้ดำเนินการ">
            <div className="h-full rounded-full bg-emerald-600" style={{ width: `${cover.percent}%` }} />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {cover.gaps.length ? `ยังขาด ${cover.gaps.length} แหล่ง` : "ครบทุกแหล่งทุกเดือน"} · เมื่อครบ 100% จึงจะเปิดการจัดกลุ่มตามผู้ดำเนินการใน Pivot ได้
          </p>
        </div>
        {loading > 0 && <p role="status" className="text-xs text-amber-800 dark:text-amber-300">กำลังโหลดข้อมูลย้อนหลัง… เหลือ {loading} ปี ตัวเลขด้านบนจะครบเมื่อโหลดเสร็จ</p>}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        {/* Field list */}
        <section className="glass-panel flex max-h-[80vh] flex-col p-4" aria-label="รายการแหล่งผลิต">
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input type="search" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" aria-label="ค้นหาแหล่ง" placeholder="ค้นหาแหล่ง / แปลง / กลุ่ม" value={query} onChange={(e) => setQuery(e.target.value)} className={`${input} pl-9`} />
          </div>
          <label className="mt-2 flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <input type="checkbox" checked={onlyGaps} onChange={(e) => setOnlyGaps(e.target.checked)} className="h-4 w-4 accent-sky-700" />
            เฉพาะที่ยังไม่ระบุผู้ดำเนินการ ({cover.gaps.length})
          </label>
          {account && (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setChecked(new Set(list.map((i) => i.field)))} className="min-h-11 rounded-lg px-2 text-xs font-semibold text-sky-700 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-slate-800">เลือกทั้งหมดที่แสดง ({list.length})</button>
              {checked.size > 0 && <button type="button" onClick={() => setChecked(new Set())} className="min-h-11 rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">ล้างที่เลือก</button>}
            </div>
          )}
          {account && checked.size > 0 && (
            <div className="mb-2 space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3 dark:border-sky-900 dark:bg-sky-950/40" aria-label="ตั้งผู้ดำเนินการหลายแหล่ง">
              <p className="text-sm font-bold text-sky-900 dark:text-sky-100">เลือก {checked.size} แหล่ง · ตั้งผู้ดำเนินการพร้อมกัน</p>
              <input list="operator-names" value={bulk.operator} onChange={(e) => setBulk({ ...bulk, operator: e.target.value })} placeholder="ชื่อผู้ดำเนินการ" aria-label="ผู้ดำเนินการสำหรับแหล่งที่เลือก" className={input} />
              <div>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">ตั้งแต่</span>
                <YearMonth label="ตั้งแต่ (หลายแหล่ง)" value={bulk.from} years={years} emptyLabel="(ตั้งแต่ต้น)" onChange={(v) => setBulk({ ...bulk, from: v })} />
              </div>
              <div>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">ถึง</span>
                <YearMonth label="ถึง (หลายแหล่ง)" value={bulk.to} years={years} emptyLabel="(ปัจจุบัน)" onChange={(v) => setBulk({ ...bulk, to: v })} />
              </div>
              <button type="button" onClick={applyBulk} disabled={!bulk.operator.trim()} className="min-h-11 w-full rounded-xl bg-sky-700 px-3 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50">เพิ่มช่วงให้ {checked.size} แหล่ง</button>
            </div>
          )}
          {bulkNote && <p role="status" className="mb-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">{bulkNote}</p>}
          <ul className="mt-2 flex-1 overflow-y-auto">
            {list.map((i) => {
              const missing = gapMonths.get(i.field);
              const own = (byField.get(i.field) || []).length;
              return (
                <li key={i.field} className="flex items-center">
                  {account && (
                    <input type="checkbox" aria-label={`เลือก ${i.field}`} checked={checked.has(i.field)} onChange={() => toggleChecked(i.field)} className="mx-2 h-4 w-4 shrink-0 accent-sky-700" />
                  )}
                  <button
                    type="button"
                    aria-pressed={selected === i.field}
                    onClick={() => setSelected(i.field)}
                    className={`flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-sky-50 dark:hover:bg-slate-800 ${selected === i.field ? "bg-sky-100 font-bold dark:bg-sky-950" : ""}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-slate-800 dark:text-slate-100">{i.field}</span>
                      <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{i.group} · {i.region === "Onshore" ? "บนบก" : "ในทะเล"}</span>
                    </span>
                    {missing ? (
                      <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">ขาด {missing} เดือน</span>
                    ) : own ? (
                      <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-900 dark:bg-sky-950 dark:text-sky-200">{own} ช่วง</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="px-2 py-6 text-center text-sm text-slate-500">ไม่พบแหล่งตามตัวกรอง</li>}
          </ul>
        </section>

        {/* Editor */}
        <section className="glass-panel space-y-5 p-5" aria-label="แก้ไขผู้ดำเนินการ">
          {!info ? (
            <p className="py-10 text-center text-sm text-slate-500">เลือกแหล่งผลิตทางซ้ายเพื่อดูและแก้ผู้ดำเนินการ{cover.gaps.length ? ` (เริ่มจากรายการที่ติดป้าย "ขาด")` : ""}</p>
          ) : (
            <>
              <div>
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">{info.field}</h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  กลุ่ม PTIT: <b>{info.group}</b> · แปลงในข้อมูลการผลิต: {info.blocks.join(" / ") || "-"} · ข้อมูล {stampText(info.stamps[0])} – {stampText(info.stamps[info.stamps.length - 1])}
                </p>
                {dmfOperators.length > 0 && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    ผู้ดำเนินการตามรายชื่อ DMF (ข้อมูล ณ {concessions.asOf}):{" "}
                    {dmfOperators.map((d) => `${d.code}${d.area ? ` (${d.area})` : ""} → ${d.name || "DMF ไม่ได้ระบุ"}`).join(" · ")}
                  </p>
                )}
              </div>

              {/* Timeline */}
              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">เส้นเวลาของผู้ดำเนินการ</p>
                <div className="mt-2 flex h-9 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700" role="img" aria-label={runs.map((r) => `${r.operator} ${stampText(r.from)} ถึง ${stampText(r.to)}`).join(", ")}>
                  {runs.map((r) => (
                    <div
                      key={`${r.from}-${r.operator}`}
                      title={`${r.operator}: ${stampText(r.from)} – ${stampText(r.to)} (${r.months} เดือน)`}
                      style={{
                        flexGrow: r.months,
                        background: r.known ? colorOf(r.operator) : "repeating-linear-gradient(45deg,#f2a600,#f2a600 6px,#fff3cd 6px,#fff3cd 12px)",
                      }}
                      className="min-w-1 border-r border-white/70 last:border-r-0"
                    />
                  ))}
                </div>
                <ul className="mt-2 space-y-1 text-sm">
                  {runs.map((r) => (
                    <li key={`${r.from}-${r.operator}-l`} className="flex flex-wrap items-center gap-x-2">
                      <span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ background: r.known ? colorOf(r.operator) : "#f2a600" }} />
                      <b>{r.known ? r.operator : "ยังไม่ระบุ"}</b>
                      <span className="text-slate-600 dark:text-slate-300">{stampText(r.from)} – {stampText(r.to)}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{r.source === "period" ? "ตามช่วงที่บันทึก" : "ตาม Mapping เดิม"}</span>
                      {!r.known && <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">← เพิ่มช่วงด้านล่างเพื่อระบุ</span>}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Periods */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">ช่วงที่บันทึกไว้ ({periods.length})</p>
                  <button type="button" onClick={addPeriod} disabled={readOnly} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-sky-700 px-3 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50">
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    เพิ่มช่วง
                  </button>
                </div>
                {periods.length === 0 && <p className="mt-2 rounded-xl bg-slate-100 px-3 py-3 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">ยังไม่มีช่วงที่บันทึก ทุกเดือนใช้ผู้ดำเนินการตาม Mapping เดิม กด "เพิ่มช่วง" เพื่อระบุ</p>}
                <div className="mt-2 space-y-3">
                  {periods.map((p) => (
                    <fieldset key={p.id} disabled={readOnly} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                      <legend className="px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">{ymText(p.from) || "ตั้งแต่ต้น"} – {ymText(p.to) || "ปัจจุบัน"}</legend>
                      {p.status === "draft" && (
                        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                          <span className="font-semibold">ค่าร่าง รอยืนยัน</span>
                          <span>คัดลอกมาจาก Mapping เดิม ยังไม่มีหลักฐาน</span>
                          <button type="button" onClick={() => update(p.id, { status: undefined })} className="ml-auto min-h-9 rounded-lg border border-amber-300 bg-white px-3 font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-transparent dark:text-amber-200">
                            ยืนยันแล้ว
                          </button>
                        </div>
                      )}
                      <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1fr]">
                        <div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">ตั้งแต่</span>
                          <YearMonth label="ตั้งแต่" value={p.from} years={years} emptyLabel="(ตั้งแต่ต้น)" onChange={(v) => update(p.id, { from: v })} />
                        </div>
                        <div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">ถึง</span>
                          <YearMonth label="ถึง" value={p.to} years={years} emptyLabel="(ปัจจุบัน)" onChange={(v) => update(p.id, { to: v })} />
                        </div>
                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                          ผู้ดำเนินการ (ชื่อสั้นที่แสดงในตาราง)
                          <input list="operator-names" value={p.operator} onChange={(e) => update(p.id, { operator: e.target.value })} className={`${input} mt-0.5 text-sm font-semibold`} />
                        </label>
                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                          ชื่อบริษัทตามทะเบียน (ไม่บังคับ)
                          <input value={p.legalName || ""} onChange={(e) => update(p.id, { legalName: e.target.value })} placeholder="เช่น MH Energy Thailand LLC" className={`${input} mt-0.5`} />
                        </label>
                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                          แปลง
                          <select value={p.block || ""} onChange={(e) => update(p.id, { block: e.target.value })} className={`${input} mt-0.5`}>
                            <option value="">-</option>
                            {Array.from(new Set([...blockCodes, p.block || ""])).filter(Boolean).map((b) => <option key={b} value={b}>{b}</option>)}
                          </select>
                        </label>
                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                          ที่มาของข้อมูล (ชื่อเอกสาร)
                          <input value={p.sourceLabel || ""} onChange={(e) => update(p.id, { sourceLabel: e.target.value })} className={`${input} mt-0.5`} />
                        </label>
                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 lg:col-span-2">
                          หมายเหตุ
                          <input value={p.note || ""} onChange={(e) => update(p.id, { note: e.target.value })} className={`${input} mt-0.5`} />
                        </label>
                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                          ลิงก์ที่มา
                          <span className="mt-0.5 flex items-center gap-1">
                            <input value={p.sourceUrl || ""} onChange={(e) => update(p.id, { sourceUrl: e.target.value })} placeholder="https://…" className={input} />
                            {p.sourceUrl && /^https?:\/\//i.test(p.sourceUrl) && (
                              <a href={p.sourceUrl} target="_blank" rel="noreferrer" aria-label="เปิดลิงก์ที่มา" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-sky-700 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-slate-800"><ExternalLink aria-hidden="true" className="h-4 w-4" /></a>
                            )}
                          </span>
                        </label>
                      </div>
                      <div className="mt-2 flex justify-end">
                        <button type="button" onClick={() => remove(p.id)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40">
                          <Trash2 aria-hidden="true" className="h-4 w-4" />
                          ลบช่วงนี้
                        </button>
                      </div>
                    </fieldset>
                  ))}
                </div>
                <datalist id="operator-names">
                  {operatorNames.map((n) => <option key={n} value={n} />)}
                </datalist>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Save bar */}
      {account && (
        <section className="glass-panel sticky bottom-4 z-10 space-y-2 p-4" aria-label="บันทึก">
          {problems.length > 0 && (
            <ul role="alert" className="space-y-1 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
              {problems.slice(0, 5).map((p) => (
                <li key={p} className="flex items-start gap-2"><TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />{p}</li>
              ))}
            </ul>
          )}
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900 dark:bg-red-950/50 dark:text-red-200">{error}</p>}
          {saved && (
            <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
              บันทึก {saved.count} รายการแล้ว · <a href={saved.url} target="_blank" rel="noreferrer" className="font-semibold underline">ดู commit</a> ·{" "}
              <a href={ACTIONS_URL} target="_blank" rel="noreferrer" className="font-semibold underline">ดูสถานะอัปเดตเว็บ</a> (ประมาณ 2 นาที)
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{dirty ? `ยังไม่ได้บันทึก ${diff.length} รายการ` : "ไม่มีการเปลี่ยนแปลง"}</span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เหตุผลการแก้ไข (ไม่บังคับ)" aria-label="เหตุผลการแก้ไข" className={`${input} min-w-60 flex-1`} />
            <button type="button" onClick={() => setDraft(base)} disabled={!dirty || saving} className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200">ยกเลิกการแก้ไข</button>
            <button type="button" onClick={save} disabled={!dirty || saving || problems.length > 0} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
              {saving ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Save aria-hidden="true" className="h-4 w-4" />}
              บันทึกขึ้น GitHub
            </button>
          </div>
        </section>
      )}

      {/* History */}
      <section className="glass-panel p-5">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
          <History aria-hidden="true" className="h-4 w-4 text-sky-600" />
          ประวัติการแก้ไข
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">เริ่มเก็บตั้งแต่การบันทึกครั้งแรกผ่านหน้านี้ · เข้าสู่ระบบเพื่อโหลดประวัติล่าสุด</p>
        {log.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">ยังไม่มีรายการ</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {log.toReversed().slice(0, 30).map((e, i) => (
              <li key={`${e.at}-${i}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
                <span className="w-44 shrink-0 text-xs text-slate-500 dark:text-slate-400">{new Date(e.at).toLocaleString("th-TH")} · @{e.by}</span>
                <span className="font-semibold text-slate-900 dark:text-white">{actionText[e.action]} · {e.field}</span>
                <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-300">
                  {e.before ? `${e.before.operator} (${ymText(e.before.from) || "ต้น"}–${ymText(e.before.to) || "ปัจจุบัน"})` : ""}
                  {e.before && e.after ? " → " : ""}
                  {e.after ? `${e.after.operator} (${ymText(e.after.from) || "ต้น"}–${ymText(e.after.to) || "ปัจจุบัน"})` : ""}
                  {e.reason ? ` · ${e.reason}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
