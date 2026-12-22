"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, BASE_PATH } from "@/lib/api";

/**
 * وضع الإنترنت الضعيف + المزامنة:
 * - الطالب بيفعّل الوضع، فبنخفّف الصور والحركات ونأجّل غير المهم.
 * - أي كتابة بتحصل وقت انقطاع النت بتتحفظ محليًا وتتبعت لما يرجع (بمفتاح منع تكرار).
 * - الامتحانات المؤقتة مستثناة: مفيش حفظ محلي لإجاباتها، السيرفر هو الحكم.
 */

type PendingOp = { id: string; path: string; method: string; body: any; at: number; tries: number };

type Ctx = {
  online: boolean;
  lowBandwidth: boolean;
  setLowBandwidth: (v: boolean) => void;
  pending: PendingOp[];
  syncState: "idle" | "syncing" | "error";
  enqueue: (op: { path: string; method?: string; body?: any }) => Promise<{ queued: boolean; data?: any }>;
  installable: boolean;
  promptInstall: () => Promise<void>;
  flush: () => Promise<void>;
};

const OfflineCtx = createContext<Ctx | null>(null);
const LB_KEY = "manhaj.lowbw";
const Q_KEY = "manhaj.queue";

function readQueue(): PendingOp[] {
  try {
    const raw = localStorage.getItem(Q_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeQueue(q: PendingOp[]) {
  try {
    localStorage.setItem(Q_KEY, JSON.stringify(q.slice(-50)));
  } catch {}
}

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [online, setOnline] = useState(true);
  const [lowBandwidth, setLowBandwidthState] = useState(false);
  const [pending, setPending] = useState<PendingOp[]>([]);
  const [syncState, setSyncState] = useState<"idle" | "syncing" | "error">("idle");
  const flushing = useRef(false);
  const installEvent = useRef<any>(null);
  const [installable, setInstallable] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine !== false);
    try {
      const lb = localStorage.getItem(LB_KEY) === "1";
      setLowBandwidthState(lb);
      document.documentElement.setAttribute("data-lowbw", lb ? "1" : "0");
    } catch {}
    setPending(readQueue());
    // لو الإعداد محفوظ محليًا، مفيش داعي نطلب الـAPI في كل تحميل
    let haveLocal = false;
    try { haveLocal = localStorage.getItem(LB_KEY) !== null; } catch {}
    if (!haveLocal) api<any>("/me/prefs").then((r) => {
      if (r?.prefs?.lowBandwidth !== undefined) {
        setLowBandwidthState(!!r.prefs.lowBandwidth);
        document.documentElement.setAttribute("data-lowbw", r.prefs.lowBandwidth ? "1" : "0");
        try { localStorage.setItem(LB_KEY, r.prefs.lowBandwidth ? "1" : "0"); } catch {}
      }
    }).catch(() => {});

    const onInstall = (e: any) => {
      e.preventDefault();
      installEvent.current = e;
      setInstallable(true);
    };
    window.addEventListener("beforeinstallprompt", onInstall);
    const onInstalled = () => { setInstallable(false); installEvent.current = null; };
    window.addEventListener("appinstalled", onInstalled);

    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      window.removeEventListener("beforeinstallprompt", onInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const setLowBandwidth = useCallback((v: boolean) => {
    setLowBandwidthState(v);
    document.documentElement.setAttribute("data-lowbw", v ? "1" : "0");
    try { localStorage.setItem(LB_KEY, v ? "1" : "0"); } catch {}
    api("/me/prefs", { method: "PATCH", body: { lowBandwidth: v } }).catch(() => {});
  }, []);

  const flush = useCallback(async () => {
    if (flushing.current) return;
    const q = readQueue();
    if (!q.length) { setPending([]); return; }
    flushing.current = true;
    setSyncState("syncing");
    const rest: PendingOp[] = [];
    for (const op of q) {
      try {
        await api(op.path, { method: op.method, body: op.body });
      } catch (e: any) {
        const msg = String(e?.message || "");
        // لو الرفض من السيرفر (4xx) بلاش نعيد المحاولة للأبد؛ لو شبكة، نحتفظ بيها
        if (/UNAUTHENTICATED|FORBIDDEN|VALIDATION|400|409|422/.test(msg)) continue;
        rest.push({ ...op, tries: op.tries + 1 });
      }
    }
    writeQueue(rest);
    setPending(rest);
    setSyncState(rest.length ? "error" : "idle");
    flushing.current = false;
  }, []);

  useEffect(() => {
    if (online && readQueue().length) flush();
  }, [online, flush]);

  const enqueue = useCallback(async (op: { path: string; method?: string; body?: any }) => {
    const item: PendingOp = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      path: op.path,
      method: op.method || "POST",
      body: op.body,
      at: Date.now(),
      tries: 0,
    };
    if (navigator.onLine !== false) {
      try {
        const data = await api(item.path, { method: item.method, body: item.body });
        return { queued: false, data };
      } catch {}
    }
    const q = [...readQueue(), item];
    writeQueue(q);
    setPending(q);
    return { queued: true };
  }, []);

  const promptInstall = useCallback(async () => {
    const ev = installEvent.current;
    if (!ev) return;
    try {
      ev.prompt();
      await ev.userChoice;
    } catch {}
    installEvent.current = null;
    setInstallable(false);
  }, []);

  const value = useMemo(
    () => ({ online, lowBandwidth, setLowBandwidth, pending, syncState, enqueue, flush, installable, promptInstall }),
    [online, lowBandwidth, setLowBandwidth, pending, syncState, enqueue, flush, installable, promptInstall],
  );

  return <OfflineCtx.Provider value={value}>{children}</OfflineCtx.Provider>;
}

export function useOffline() {
  const ctx = useContext(OfflineCtx);
  if (!ctx) throw new Error("useOffline must be used inside OfflineProvider");
  return ctx;
}

/** تسجيل service worker — مرة واحدة بعد التحميل */
export function ServiceWorker() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    const url = `${BASE_PATH}/sw.js`;
    const register = () => navigator.serviceWorker.register(url, { scope: `${BASE_PATH}/` }).catch(() => {});
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);
  return null;
}
