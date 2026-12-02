"use client";

import React, { useState } from "react";
import { CheckCircle2, ExternalLink, KeyRound, Loader2, LogOut, TriangleAlert } from "lucide-react";
import { NEW_TOKEN_URL, REPO } from "@/lib/github";
import { useGithubAccess } from "@/lib/use-github-access";

type Access = ReturnType<typeof useGithubAccess>;

/** Sign-in strip shared by the admin pages. */
export function GithubAccessPanel({ access }: { access: Access }) {
  const { token, setToken, account, connecting, error, connect, disconnect } = access;
  const [remember, setRemember] = useState(true);

  return (
    <section aria-label="เข้าสู่ระบบผู้ดูแล" className="glass-panel space-y-3 p-4">
      {account ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
            เข้าสู่ระบบแล้วในชื่อ @{account.login} · แก้ไขได้
          </span>
          <button type="button" onClick={disconnect} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900">
            <LogOut aria-hidden="true" className="h-4 w-4" />
            ออกจากระบบ
          </button>
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            <KeyRound aria-hidden="true" className="mr-1 inline h-4 w-4" />
            ใส่ <b>GitHub token</b> ที่มีสิทธิ์ <b>Contents: Read and write</b> เฉพาะ {REPO.owner}/{REPO.name} ·{" "}
            <a href={NEW_TOKEN_URL} target="_blank" rel="noreferrer" className="font-semibold text-sky-700 underline dark:text-sky-300">
              สร้าง token <ExternalLink aria-hidden="true" className="inline h-3 w-3" />
            </a>{" "}
            · เก็บไว้ในเบราว์เซอร์นี้เท่านั้น
          </p>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              connect(token, remember);
            }}
          >
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="github_pat_…"
              aria-label="GitHub token"
              autoComplete="off"
              className="min-h-11 min-w-64 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <label className="inline-flex min-h-11 items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4" />
              จำไว้ในเบราว์เซอร์นี้
            </label>
            <button type="submit" disabled={connecting || !token.trim()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50">
              {connecting && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
              เข้าสู่ระบบ
            </button>
          </form>
          <p className="text-xs text-slate-500 dark:text-slate-400">ยังไม่เข้าสู่ระบบ: ดูข้อมูลได้ แต่แก้ไขไม่ได้</p>
        </>
      )}
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      )}
    </section>
  );
}
