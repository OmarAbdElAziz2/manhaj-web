"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { errorMessage, fieldError, type ApiError } from "@/lib/api";
import { Button, Card, ErrorBox, Field, Input, Loading } from "@/components/ui";

type Mode = "login" | "signup";
type Role = "teacher" | "student" | "parent";

function landingFor(role?: string) {
  if (role === "teacher") return "/dashboard/";
  if (role === "student") return "/learn/";
  if (role === "parent") return "/parent/";
  if (role === "platform_admin") return "/admin/";
  return "/";
}

function AuthInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { login, signup, auth } = useAuth();
  const nextPar = params.get("next");
  const safeNext = nextPar && nextPar.startsWith("/") && !nextPar.startsWith("//") ? nextPar : null;
  const initialRole = (params.get("role") as Role) || "student";
  const initialMode = (params.get("mode") as Mode) || "login";

  const [mode, setMode] = useState<Mode>(initialMode === "signup" ? "signup" : "login");
  const [role, setRole] = useState<Role>(["teacher", "student", "parent"].includes(initialRole) ? initialRole : "student");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<any>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    tenantSlug: "",
    academyName: "",
    code: "",
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "login") {
        const res = await login({
          email: form.email.trim(),
          password: form.password,
          ...(form.tenantSlug.trim() ? { tenantSlug: form.tenantSlug.trim() } : {}),
        });
        router.replace(safeNext || landingFor(res.role));
      } else {
        const payload: any = {
          role,
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || undefined,
          password: form.password,
        };
        if (role === "teacher") {
          payload.tenantSlug = form.tenantSlug.trim();
          payload.academyName = form.academyName.trim() || form.name.trim();
        } else {
          payload.tenantSlug = form.tenantSlug.trim();
        }
        if (role === "parent") payload.code = form.code.trim();
        const res = await signup(payload);
        router.replace(safeNext || landingFor(res.role));
      }
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pub-shell">
      <header className="pub-header">
        <div className="pub-header-inner">
          <Link href="/" className="row" style={{ gap: ".55rem" }}>
            <span className="logo-mark">م</span>
            <strong>منهاج</strong>
          </Link>
          <Link href="/" className="small muted">← الرئيسية</Link>
        </div>
      </header>
      <main className="pub-main" style={{ display: "grid", placeItems: "center", paddingTop: "2rem", paddingBottom: "3rem" }}>
        <Card style={{ width: "100%", maxWidth: 460 }}>
          <div className="row-between" style={{ marginBottom: "1rem" }}>
            <div>
              <h1 style={{ fontSize: "1.35rem" }}>{mode === "login" ? "دخول" : "حساب جديد"}</h1>
              <p className="small muted">{mode === "login" ? "ادخل بكود الأكاديمية بتاعتك" : "اختار نوع الحساب وابدأ"}</p>
            </div>
            <span className="badge badge-brand">على السيرفر</span>
          </div>

          <div className="tabs" style={{ marginBottom: "1rem" }}>
            <button type="button" className={`tab ${mode === "login" ? "active" : ""}`} onClick={() => { setMode("login"); setError(null); }}>دخول</button>
            <button type="button" className={`tab ${mode === "signup" ? "active" : ""}`} onClick={() => { setMode("signup"); setError(null); }}>حساب جديد</button>
          </div>

          {auth && (
            <div className="ok-box" style={{ marginBottom: ".8rem" }}>
              أنت داخل بالفعل كـ {auth.role}. <Link href={landingFor(auth.role)} className="bold">ادخل حسابك</Link>
            </div>
          )}
          {error && <div style={{ marginBottom: ".9rem" }}><ErrorBox message={errorMessage(error)} /></div>}

          <form onSubmit={submit} className="stack" noValidate>
            {mode === "signup" && (
              <div className="tabs" style={{ marginBottom: 0 }}>
                {([
                  { id: "student", label: "طالب" },
                  { id: "teacher", label: "مدرس" },
                  { id: "parent", label: "ولي أمر" },
                ] as { id: Role; label: string }[]).map((r) => (
                  <button key={r.id} type="button" className={`tab ${role === r.id ? "active" : ""}`} onClick={() => setRole(r.id)}>
                    {r.label}
                  </button>
                ))}
              </div>
            )}

            {mode === "signup" && (
              <>
                <Field label="الاسم" error={fieldError(error, "name")}>
                  <Input value={form.name} onChange={set("name")} placeholder={role === "teacher" ? "أ. محمود عبد الرحمن" : "اسمك"} autoComplete="name" />
                </Field>
                {role === "teacher" && (
                  <Field label="اسم الأكاديمية" error={fieldError(error, "academyName")} hint="يظهر في الهيدر وفي دومين الأكاديمية">
                    <Input value={form.academyName} onChange={set("academyName")} placeholder="مثال: أكاديمية النور" />
                  </Field>
                )}
              </>
            )}

            <Field label="البريد الإلكتروني" error={fieldError(error, "email")}>
              <Input value={form.email} onChange={set("email")} placeholder="you@example.com" type="email" autoComplete="email" />
            </Field>

            {mode === "signup" && (
              <Field label="رقم الموبايل" error={fieldError(error, "phone")}>
                <Input value={form.phone} onChange={set("phone")} placeholder="01xxxxxxxxx" inputMode="tel" autoComplete="tel" />
              </Field>
            )}

            <Field label="الباسورد" hint="٦ حروف على الأقل" error={fieldError(error, "password")}>
              <Input value={form.password} onChange={set("password")} type="password" placeholder="••••••••" autoComplete={mode === "login" ? "current-password" : "new-password"} />
            </Field>

            <Field
              label={role === "teacher" && mode === "signup" ? "كود الأكاديمية (الدومين الفرعي)" : "كود الأكاديمية"}
              hint={role === "teacher" && mode === "signup" ? "حروف إنجليزية وأرقام بدون مسافات — مثال: mahmoud" : "مثال: mahmoud"}
              error={fieldError(error, "tenantSlug")}
            >
              <Input
                value={form.tenantSlug}
                onChange={(e) => setForm((f) => ({ ...f, tenantSlug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))}
                placeholder="mahmoud"
                dir="ltr"
                autoComplete="off"
              />
            </Field>

            {mode === "signup" && role === "parent" && (
              <Field label="كود ولي الأمر" hint="الكود اللي المدرس بيديه للطالب/ولي الأمر" error={fieldError(error, "code")}>
                <Input value={form.code} onChange={set("code")} placeholder="PRT-XXXX" dir="ltr" />
              </Field>
            )}

            <Button type="submit" disabled={loading} className="btn-block">
              {loading ? "بيحمّل…" : mode === "login" ? "دخول" : role === "teacher" ? "أنشئ الأكاديمية" : "أنشئ الحساب"}
            </Button>
          </form>

          <p className="small muted" style={{ marginTop: "1rem" }}>
            {mode === "login" ? "معندكش حساب؟ " : "عندك حساب؟ "}
            <button type="button" className="bold" style={{ background: "none", border: 0, cursor: "pointer", color: "var(--brand)" }} onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); }}>
              {mode === "login" ? "سجّل هنا" : "ادخل من هنا"}
            </button>
          </p>
          <hr className="divider" />
          <div className="row" style={{ justifyContent: "space-between" }}>
            <Link href="/start/" className="small muted">تسجيل مدرس خطوة بخطوة</Link>
            <Link href="/status/" className="small muted">حالة المنصة</Link>
          </div>
        </Card>
      </main>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AuthInner />
    </Suspense>
  );
}
