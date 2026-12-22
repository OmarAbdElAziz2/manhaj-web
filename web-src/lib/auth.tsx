"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, getStoredAuth, setStoredAuth, type StoredAuth } from "./api";

type AuthContextValue = {
  auth: StoredAuth | null;
  ready: boolean;
  login: (body: any) => Promise<StoredAuth>;
  signup: (body: any) => Promise<StoredAuth>;
  logout: () => Promise<void>;
  refreshTenant: () => Promise<void>;
  patchAuth: (patch: Partial<StoredAuth>) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setAuth(getStoredAuth());
    setReady(true);
  }, []);

  const patchAuth = useCallback((patch: Partial<StoredAuth>) => {
    setAuth((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      setStoredAuth(next);
      return next;
    });
  }, []);

  const refreshTenant = useCallback(async () => {
    const stored = getStoredAuth();
    if (!stored?.token) return;
    try {
      const res = await api<{ tenant: any }>("/tenant", { token: stored.token });
      if (res?.tenant) {
        patchAuth({
          tenantName: res.tenant.name || stored.tenantName,
          tenantSlug: res.tenant.slug || stored.tenantSlug,
        });
      }
    } catch {
      // ignore; keep whatever we have locally
    }
  }, [patchAuth]);

  useEffect(() => {
    if (!ready || !auth?.token) return;
    // Refresh tenant name/slug once per session (non-blocking).
    refreshTenant();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, auth?.token]);

  const finishAuth = useCallback((res: any, extra?: Partial<StoredAuth>): StoredAuth => {
    const next: StoredAuth = {
      token: res.token,
      userId: res.userId,
      tenantId: res.tenantId ?? null,
      role: res.role,
      ...extra,
    };
    setStoredAuth(next);
    setAuth(next);
    return next;
  }, []);

  const login = useCallback(async (body: any) => {
    const res = await api<any>("/auth/login", { method: "POST", body, token: null });
    const stored = finishAuth(res);
    // الاسم الحقيقي من البروفايل — من غير ما نستنى الرد عشان الدخول مايتأخرش
    api<any>("/profile", { token: res.token })
      .then((p) => {
        const name = p?.user?.name || p?.name || "";
        if (name) {
          setStoredAuth({ ...stored, name });
          setAuth({ ...stored, name });
        }
      })
      .catch(() => {});
    return stored;
  }, [finishAuth]);

  const signup = useCallback(async (body: any) => {
    const res = await api<any>("/auth/signup", { method: "POST", body, token: null });
    return finishAuth(res, { tenantSlug: body?.tenantSlug });
  }, [finishAuth]);

  /** الخروج لازم يمسح الجلسة فورًا — السيرفر بيتنادى بعدها من غير ما نستناه */
  const logout = useCallback(async () => {
    setStoredAuth(null);
    setAuth(null);
    try {
      await api("/auth/logout", { method: "POST", body: {}, token: null });
    } catch {
      // السيرفر مش متاح؟ الجلسة المحلية اتقفلت خلاص
    }
  }, []);

  const value = useMemo(
    () => ({ auth, ready, login, signup, logout, refreshTenant, patchAuth }),
    [auth, ready, login, signup, logout, refreshTenant, patchAuth]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Client-side guard: redirects to /auth when no token, or to / when role is not allowed. */
export function useRequireAuth(roles?: string[]) {
  const { auth, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!auth) {
      const next = encodeURIComponent(pathname || "/");
      // مسارات الإدارة ليها بوابة دخول خاصة — مانوديهاش لفورم المدرسين
      const p = pathname || "/";
      const loginPath = p.startsWith("/admin") ? "/admin/" : "/auth/";
      router.replace(`${loginPath}?next=${next}`);
      return;
    }
    if (roles && roles.length && auth.role && !roles.includes(auth.role)) {
      setDenied(true);
      // دور واحد بس لكل جلسة: بنرفض الصفحة وبنسيب له الخروج من صفحة الدخول
      router.replace(`/auth/?blocked=${encodeURIComponent(auth.role)}&next=${encodeURIComponent(pathname || "/")}`);
    } else {
      setDenied(false);
    }
  }, [ready, auth, roles, router, pathname]);

  return { auth, ready, denied, authed: !!auth && !(roles && roles.length && auth.role && !roles.includes(auth.role)) };
}
