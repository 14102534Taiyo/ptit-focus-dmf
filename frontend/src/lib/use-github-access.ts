"use client";

import { useCallback, useEffect, useState } from "react";
import { checkAccess, loadToken, storeToken } from "@/lib/github";

export interface GithubAccount {
  login: string;
  canWrite: boolean;
}

/** Connects with the admin's own GitHub token (kept only in this browser) and checks write access. */
export function useGithubAccess() {
  const [token, setToken] = useState("");
  const [account, setAccount] = useState<GithubAccount | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async (value: string, remember = true) => {
    const clean = value.trim();
    if (!clean) return;
    setConnecting(true);
    setError(null);
    try {
      const info = await checkAccess(clean);
      if (!info.canWrite) throw new Error(`บัญชี @${info.login} ไม่มีสิทธิ์เขียนข้อมูลของเว็บนี้`);
      setAccount(info);
      setToken(clean);
      if (remember) storeToken(clean);
    } catch (e) {
      setError(`เชื่อมต่อไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setConnecting(false);
    }
  }, []);

  useEffect(() => {
    const stored = loadToken();
    if (stored) connect(stored);
  }, [connect]);

  const disconnect = () => {
    storeToken(null);
    setAccount(null);
    setToken("");
  };

  return { token, setToken, account, connecting, error, connect, disconnect };
}
