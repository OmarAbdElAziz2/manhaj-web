"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, errorMessage, getStoredAuth, setStoredAuth, BASE_PATH } from "@/lib/api";
import { Button, Card, Field, Input, Logo, Notice } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;

const ROLE_HOME: Record<string, string> = {
  teacher: "/dashboard",
  student: "/learn",
  parent: "/parent",
  platform_admin: "/admin",
};

export default function AuthPage() {
  const router = useRouter();
  const { t } = useT();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [next, setNext] = useState("");
  const [expired, setExpired] = useState(false);
  const [form, setForm] = useState({
    name: "", academyName: "", slug: "", email: "", phone: "", password: "", tenantSlug: "",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [blocked, setBlocked] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search);
    setNext(q.get("next") || "");
    if (q.get("expired") === "1") setExpired(true);
    const as = q.get("as");
    if (as === "signup") setMode("signup");
    setBlocked(q.get("blocked") || "");
  }, []);

  const go = (role?: string) => {
    const target = next || ROLE_HOME[role || ""] || "/dashboard/";
    // نقلة كاملة: الجلسة بتتقرأ من التخزين من أول وجديد، فالواجهة مبتفضلش على حالة قديمة
    window.location.href = `${BASE_PATH}${target}`;
  };

  const submit = async () => {
    setBusy(true);
    setErr("");
    const domEmail = (document.getElementById("auth-email") as HTMLInputElement | null)?.value || "";
    const domPass = (document.getElementById("auth-password") as HTMLInputElement | null)?.value || "";
    const email = form.email || domEmail;
    const password = form.password || domPass;
    try {
      if (mode === "signup") {
        const body = {
          role: "teacher",
          name: form.name,
          academyName: form.academyName || form.name,
          tenantSlug: (form.slug || form.academyName || form.name).trim().toLowerCase().replace(/\s+/g, "-"),
          email,
          phone: form.phone,
          password,
        };
        const res = await api<Any>("/auth/signup", { method: "POST", body, token: null });
        setStoredAuth({
          token: res.token, userId: res.userId, tenantId: res.tenantId, role: res.role,
          name: form.name, tenantName: form.academyName || form.name, tenantSlug: body.tenantSlug,
        });
        go(res.role);
      } else {
        const body: Any = { email, password };
        if (form.tenantSlug.trim()) body.tenantSlug = form.tenantSlug.trim();
        const res = await api<Any>("/auth/login", { method: "POST", body, token: null });
        if (res.role === "student") {
          setErr("الحساب ده حساب طالب — ادخل من صفحة أكاديميتك.");
          setBusy(false);
          return;
        }
        setStoredAuth({ token: res.token, userId: res.userId, tenantId: res.tenantId, role: res.role, name: form.email });
        go(res.role);
      }
    } catch (e: any) {
      if (e?.code === "AMBIGUOUS_EMAIL") {
        setNeedCode(true);
        setErr("الإيميل ده متسجل في أكتر من أكاديمية — اكتب كود الأكاديمية.");
      } else if (e?.code === "WRONG_TENANT") {
        setErr("الحساب ده مش تابع للأكاديمية دي.");
      } else {
        setErr(errorMessage(e));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <Card className="auth-card">
        <div className="row-between">
          <Logo />
          <Link className="btn btn-ghost btn-sm" href="/">{t("auth.home")}</Link>
        </div>

        <div style={{ margin: "1rem 0 .3rem" }}>
          <h1 style={{ fontSize: "1.35rem" }}>{mode === "login" ? t("auth.loginTitle") : t("auth.signupTitle")}</h1>
          <p className="muted small">
            {mode === "login"
              ? t("auth.loginSub")
              : t("auth.signupSub")}
          </p>
        </div>

        <div className="tabs" style={{ margin: ".4rem 0 .8rem" }}>
          <button className={`tab ${mode === "login" ? "active" : ""}`} onClick={() => { setMode("login"); setErr(""); }}>{t("auth.tabLogin")}</button>
          <button className={`tab ${mode === "signup" ? "active" : ""}`} onClick={() => { setMode("signup"); setErr(""); }}>{t("auth.tabSignup")}</button>
        </div>

        {blocked && (
          <Notice tone="warn">
            {t("auth.blockedRole")} «{blocked === "teacher" ? t("auth.roleTeacher") : blocked === "student" ? t("auth.roleStudent") : blocked === "platform_admin" ? t("auth.roleAdmin") : blocked}».
            {" "}{t("auth.blockedBody")}
            <div style={{ marginTop: ".5rem" }}>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => { setStoredAuth(null); window.location.href = `${BASE_PATH}/auth/`; }}
              >
                {t("auth.logoutCurrent")}
              </Button>
            </div>
          </Notice>
        )}
        {expired && !err && (
          <Notice tone="warn">{t("auth.expired")}</Notice>
        )}
        {err && <Notice tone="error">{err}</Notice>}

        {mode === "signup" && (
          <>
            <Field label={t("auth.name")}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("auth.namePh")} /></Field>
            <Field label={t("auth.academyName")} hint={t("auth.academyNameHint")}>
              <Input value={form.academyName} onChange={(e) => setForm({ ...form, academyName: e.target.value })} placeholder={t("auth.academyNamePh")} />
            </Field>
            <Field label={t("auth.slug")} hint={t("auth.slugHint")}>
              <Input dir="ltr" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="el-nour" />
            </Field>
          </>
        )}

        <Field label={t("auth.email")}><Input id="auth-email" dir="ltr" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>

        {mode === "signup" && (
          <Field label={t("auth.phone")}><Input dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        )}

        <Field label={t("auth.password")} hint={t("auth.passwordHint")}>
          <Input id="auth-password" dir="ltr" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>

        {(mode === "signup" || needCode) && (
          <Field label={t("auth.tenantCode")} hint={mode === "login" ? t("auth.tenantCodeHintLogin") : t("auth.tenantCodeHintSignup")}>
            <Input dir="ltr" value={form.tenantSlug} onChange={(e) => setForm({ ...form, tenantSlug: e.target.value })} placeholder="el-nour" />
          </Field>
        )}

        <Button className="btn-block" onClick={submit} disabled={busy || !form.email || !form.password || (mode === "signup" && !form.name)}>
          {busy ? t("auth.busy") : mode === "login" ? t("auth.submitLogin") : t("auth.submitSignup")}
        </Button>

        <div className="auth-alt">
          <span className="tiny muted">{t("auth.studentQ")}</span>
          <span className="tiny">{t("auth.studentNote")} <code className="code-inline">/s/?t=el-nour</code>{t("auth.studentNote2")}</span>
        </div>
        <div className="auth-alt">
          <Link className="tiny" style={{ color: "var(--brand)" }} href="/admin">{t("auth.platformAdmin")}</Link>
          <Link className="tiny muted" href="/parent">{t("auth.parentPortal")}</Link>
        </div>
      </Card>
    </div>
  );
}
