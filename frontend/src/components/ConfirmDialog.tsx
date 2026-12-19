"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";

export type ConfirmRequest = {
  title: string;
  detail?: string;
  confirmLabel: string;
  /** Red confirm button for actions that delete or overwrite */
  destructive?: boolean;
};

/**
 * Native modal confirmation, following Modern Web Guidance "dialog" (Rule 1).
 * Replaces window.confirm: showModal() makes the page inert, Esc closes it,
 * and focus returns to the button that opened it. Cancel takes focus first.
 *
 *   const [confirm, confirmDialog] = useConfirm();
 *   if (!(await confirm({ title: "…", confirmLabel: "ลบ", destructive: true }))) return;
 *   … render {confirmDialog} once in the component.
 */
export function useConfirm() {
  const dialog = useRef<HTMLDialogElement>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const id = useId();

  const confirm = useCallback(
    (next: ConfirmRequest) =>
      // One question at a time: a second call while one is open (for example a
      // blur that follows Enter) answers "no" and leaves the open one alone
      resolver.current
        ? Promise.resolve(false)
        : new Promise<boolean>((resolve) => {
            resolver.current = resolve;
            setRequest(next);
          }),
    [],
  );

  // Open after the content has rendered, then put focus on the safe choice
  useEffect(() => {
    const d = dialog.current;
    if (!request || !d || d.open) return;
    d.showModal();
    d.querySelector<HTMLButtonElement>('button[value="cancel"]')?.focus();
  }, [request]);

  const onClose = () => {
    const d = dialog.current;
    if (!d) return;
    // Esc and other close requests leave returnValue empty: treat that as cancel
    const ok = d.returnValue === "confirm";
    d.returnValue = "";
    resolver.current?.(ok);
    resolver.current = null;
    setRequest(null);
  };

  const element = (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby={`${id}-title`}
      aria-describedby={request?.detail ? `${id}-detail` : undefined}
      className="ConfirmDialog no-print !m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
    >
      {request && (
        <form method="dialog">
          <h1 id={`${id}-title`} className="text-base font-extrabold">
            {request.title}
          </h1>
          {request.detail && (
            <p id={`${id}-detail`} className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {request.detail}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <button
              value="cancel"
              className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-900"
            >
              ยกเลิก
            </button>
            <button
              value="confirm"
              className={`min-h-11 rounded-xl px-4 text-sm font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                request.destructive ? "bg-red-700 hover:bg-red-800" : "bg-sky-700 hover:bg-sky-800"
              }`}
            >
              {request.confirmLabel}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );

  return [confirm, element] as const;
}
