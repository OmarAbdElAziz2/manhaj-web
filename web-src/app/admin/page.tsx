"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, errorMessage, getStoredAuth, setStoredAuth } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select } from "@/components/ui";
import { arDate, money, moneyLabel, num } from "@/lib/format";
import { useT } from "@/lib/i18n/provider";

type Any = any;

const TABS = [
  { id: "overview", ar: "نظرة عامة", en: "Overview" },
  { id: "teachers", ar: "المدرسون", en: "Teachers" },
  { id: "students", ar: "الطلاب", en: "Students" },
  { id: "subs", ar: "الاشتراكات", en: "Subscriptions" },
  { id: "money", ar: "الأرباح", en: "Revenue" },
] as const;

const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function monthLabel(key: string, locale = "ar") {
  const m = /^(\d{4})-(\d{2})$/.exec(String(key || ""));
  if (!m) return String(key || "—");
  const idx = Number(m[2]) - 1;
  const name = (locale === "ar" ? AR_MONTHS : EN_MONTHS)[idx] ?? m[2];
  return `${name} ${m[1].slice(2)}`;
}

export default function AdminConsole() {
  const { auth, ready, patchAuth } = useAuth();
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("overview");
  const [data, setData] = useState<{ teachers: Any; students: Any; revenue: Any; money: Any; payouts: Any }>({
    teachers: null, students: null, revenue: null, money: null, payouts: null,
  });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [login, setLogin] = useState({ email: "", password: "", setupKey: "", name: "" });
  const [mode, setMode] = useState<"login" | "setup">("login");
  const [authErr, setAuthErr] = useState("");
  const [newPass, setNewPass] = useState("");
  const [passMsg, setPassMsg] = useState("");

  const isAdmin = auth?.role === "platform_admin";

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErr("");
    // طلب واحد للوحة كلها
    let home: Any = null;
    try { home = await api<Any>("/admin/home"); } catch { home = null; }
    if (home) {
      setData({ teachers: home.teachers, students: home.students, revenue: home.revenue, money: home.money, payouts: home.payouts });
      setLoading(false);
      return;
    }
    const get = async (p: string) => { try { return await api<Any>(p); } catch { return null; } };
    const [teachers, students, revenue, money, payouts] = await Promise.all([
      get("/admin/teachers"), get("/admin/students"), get("/admin/revenue"), get("/admin/money"), get("/admin/payouts"),
    ]);
    setData({ teachers, students, revenue, money, payouts });
    setLoading(false);
  }, [isAdmin]);

  useEffect(() => { if (ready && isAdmin) load(); }, [ready, isAdmin, load]);

  // دور واحد لكل جلسة: مدرس أو طالب بيدخل /admin بيترفض، مش يشوف فورم الإدارة
  useEffect(() => {
    if (ready && auth && auth.role !== "platform_admin") {
      router.replace(`/auth/?blocked=${encodeURIComponent(auth.role)}`);
    }
  }, [ready, auth, router]);

  const doAuth = async () => {
    setAuthErr("");
    const domEmail = (document.getElementById("admin-email") as HTMLInputElement | null)?.value || "";
    const domPass = (document.getElementById("admin-password") as HTMLInputElement | null)?.value || "";
    const email = login.email || domEmail;
    const password = login.password || domPass;
    try {
      if (mode === "login") {
        const res = await api<Any>("/auth/login", { method: "POST", token: null, body: { email, password } });
        if (res.role !== "platform_admin") { setAuthErr(L("الحساب ده مش سوبر أدمن.", "That account isn't a platform admin.")); return; }
        const stored = { token: res.token, userId: res.userId, role: res.role, name: email };
        setStoredAuth(stored);
        patchAuth({ ...stored });
        window.location.reload();
      } else {
        const res = await api<Any>("/auth/signup", {
          method: "POST", token: null,
          body: { role: "platform_admin", name: login.name || "Omar", email, password, setupKey: login.setupKey },
        });
        const stored = { token: res.token, userId: res.userId, role: res.role, name: login.name || "Omar" };
        setStoredAuth(stored);
        patchAuth({ ...stored });
        window.location.reload();
      }
    } catch (e: any) {
      setAuthErr(errorMessage(e));
    }
  };

  const tenants: Any[] = data.teachers?.tenants || [];
  const teachers: Any[] = data.teachers?.teachers || [];
  const students: Any[] = data.students?.students || [];
  const totals = data.revenue?.totals || {};
  const months: Any[] = data.revenue?.months || [];

  const filteredStudents = useMemo(() => {
    const needle = q.trim();
    if (!needle) return students;
    return students.filter((s) => `${s.name} ${s.email} ${s.phone} ${s.tenantName}`.includes(needle));
  }, [students, q]);

  const setTenant = async (tenantId: string, patch: Any) => {
    try {
      await api("/admin/tenant", { method: "PATCH", body: { tenantId, ...patch } });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    }
  };

  if (!ready) return <Loading />;

  if (!isAdmin) {
    return (
      <div className="stack" style={{ maxWidth: 520, margin: "2rem auto" }}>
        <Card>
          <h1 style={{ fontSize: "1.3rem" }}>{L("مركز تحكم المنصة", "Platform control centre")}</h1>
          <p className="muted small">{L("الدخول هنا للسوبر أدمن بس — صاحب المنصة.", "Only the platform admin, the platform owner, signs in here.")}</p>
          <div className="tabs" style={{ margin: ".6rem 0" }}>
            <button className={`tab ${mode === "login" ? "active" : ""}`} onClick={() => setMode("login")}>{L("دخول", "Sign in")}</button>
            <button className={`tab ${mode === "setup" ? "active" : ""}`} onClick={() => setMode("setup")}>{L("إنشاء حساب أول مرة", "Create the first account")}</button>
          </div>
          {authErr && <ErrorBox message={authErr} />}
          {mode === "setup" && (
            <>
              <Field label={L("الاسم", "Name")}><Input value={login.name} onChange={(e) => setLogin({ ...login, name: e.target.value })} /></Field>
              <Field label={L("مفتاح التثبيت", "Setup key")} hint={L("ADMIN_SETUP_KEY اللي متسجل على سيرفر الـAPI", "the ADMIN_SETUP_KEY set on the API server")}>
                <Input dir="ltr" value={login.setupKey} onChange={(e) => setLogin({ ...login, setupKey: e.target.value })} />
              </Field>
            </>
          )}
          <Field label={L("البريد الإلكتروني", "Email")}><Input id="admin-email" dir="ltr" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} /></Field>
          <Field label={L("كلمة المرور", "Password")}><Input id="admin-password" dir="ltr" type="password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} /></Field>
          <Button className="btn-block" onClick={doAuth}>{L("دخول", "Sign in")}</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        title={L("مركز تحكم المنصة", "Platform control centre")}
        subtitle={L("كل المدرسين والطلاب والاشتراكات والأرباح — من شاشة واحدة.", "Every teacher, student, subscription and pound, from one screen.")}
        actions={<Button variant="ghost" size="sm" onClick={load}>{L("تحديث", "Refresh")}</Button>}
      />
      {err && <ErrorBox message={err} onRetry={load} />}
      {!data.revenue ? (
        loading ? <Loading text={L("بجيب أرقام المنصة…", "Loading the platform numbers…")} /> : <EmptyState title={L("مفيش بيانات لسه", "No data yet")}>{L("أول ما يبقى فيه مدرسين وطلاب الأرقام هتظهر هنا.", "As soon as there are teachers and students, the numbers show up here.")}</EmptyState>
      ) : null}

      <div className="kpi-grid" style={{ display: data.revenue ? undefined : "none" }}>
        <div className="kpi brand">
          <span className="k-label">{L("إجمالي المبيعات", "Total sales")}</span>
          <span className="k-value tabular">{moneyLabel(totals.gross || 0)}</span>
          <span className="k-hint">{num(totals.paidCount || 0)} {L("عملية مدفوعة", "paid transactions")}</span>
        </div>
        <div className="kpi">
          <span className="k-label">{L("عمولة المنصة", "Platform commission")}</span>
          <span className="k-value tabular">{moneyLabel(totals.commission || 0)}</span>
          <span className="k-hint">{L("صافي المدرسين:", "Teachers' net:")} {money(totals.net || 0)}</span>
        </div>
        <div className="kpi">
          <span className="k-label">{L("الأكاديميات", "Academies")}</span>
          <span className="k-value tabular">{num(totals.tenants || tenants.length)}</span>
          <span className="k-hint">{num(teachers.length)} {L("مدرس", "teachers")}</span>
        </div>
        <div className="kpi">
          <span className="k-label">{L("الطلاب", "Students")}</span>
          <span className="k-value tabular">{num(totals.students || students.length)}</span>
          <span className="k-hint">{num(totals.pendingCount || 0)} {L("دفعة معلقة", "pending payments")}</span>
        </div>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id)}>{L(t.ar, t.en)}</button>
        ))}
      </div>

      {data.revenue && tab === "overview" && (
        <div className="split">
          <Card>
            <h2 className="card-title">{L("الإيراد الشهري", "Monthly revenue")}</h2>
            {months.length === 0 ? (
              <EmptyState title={L("مفيش مدفوعات لسه", "No payments yet")}>{L("أول اشتراك مدفوع هيظهر هنا.", "The first paid subscription shows up here.")}</EmptyState>
            ) : (
              <div className="bars" style={{ marginBottom: "1.3rem" }}>
                {months.map((m) => {
                  const max = Math.max(...months.map((x) => x.gross || 1));
                  return (
                    <div key={m.month} className="bar" style={{ height: `${Math.max(4, ((m.gross || 0) / max) * 100)}%` }} title={`${m.month}: ${money(m.gross)}`}>
                      <span>{monthLabel(m.month, locale)}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="divider" />
            <h3 style={{ fontSize: ".95rem" }}>{L("أكبر الأكاديميات", "Biggest academies")}</h3>
            <div className="timeline" style={{ marginTop: ".5rem" }}>
              {[...tenants].sort((a, b) => b.revenue - a.revenue).slice(0, 5).map((t) => (
                <div className="t-item" key={t._id}>
                  <span className="t-dot" />
                  <span style={{ flex: 1 }}>{t.name} <span className="tiny muted">({t.students} {L("طالب", "students")})</span></span>
                  <span className="tabular small">{moneyLabel(t.revenue)}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <h2 className="card-title">{L("آخر المدفوعات", "Latest payments")}</h2>
            {(data.revenue?.recent || []).length === 0 ? (
              <p className="muted small">{L("مفيش مدفوعات.", "No payments.")}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>{L("الأكاديمية", "Academy")}</th><th>{L("المبلغ", "Amount")}</th><th>{L("الحالة", "Status")}</th><th>{L("التاريخ", "Date")}</th></tr></thead>
                  <tbody>
                    {(data.revenue?.recent || []).slice(0, 8).map((p: Any) => (
                      <tr key={p._id}>
                        <td>{p.tenantName}</td>
                        <td className="tabular">{money(p.amount)}</td>
                        <td><Badge tone={p.status === "paid" ? "ok" : p.status === "pending" ? "warn" : "default"}>{p.status}</Badge></td>
                        <td className="tiny">{p.at ? arDate(p.at) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === "teachers" && (
        <Card>
          <h2 className="card-title">{L("المدرسون والأكاديميات", "Teachers and academies")}</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>{L("المدرس", "Teacher")}</th><th>{L("الأكاديمية", "Academy")}</th><th>{L("الباقة", "Plan")}</th><th>{L("طلاب", "Students")}</th><th>{L("كورسات", "Courses")}</th><th>{L("إيراد", "Revenue")}</th><th>{L("تحكم", "Control")}</th></tr></thead>
              <tbody>
                {teachers.map((t: Any) => (
                  <tr key={t._id}>
                    <td><strong>{t.name}</strong><div className="tiny muted">{t.email || t.phone || "—"}</div></td>
                    <td>{t.tenantName}<div className="tiny muted">/{t.tenantSlug}</div></td>
                    <td>
                      <Select
                        value={t.plan}
                        onChange={(e) => setTenant(t.tenantId, { plan: e.target.value })}
                        style={{ minWidth: 110 }}
                      >
                        <option value="trial">trial</option>
                        <option value="basic">basic</option>
                        <option value="pro">pro</option>
                        <option value="center">center</option>
                      </Select>
                    </td>
                    <td className="tabular">{num(t.students)}</td>
                    <td className="tabular">{num(t.courses)}</td>
                    <td className="tabular">{money(t.revenue)}</td>
                    <td>
                      <Button size="sm" variant="ghost" onClick={() => setTenant(t.tenantId, { status: t.status === "active" ? "suspended" : "active" })}>
                        {t.status === "active" ? L("إيقاف", "Suspend") : L("تفعيل", "Activate")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {teachers.length === 0 && <EmptyState title={L("مفيش مدرسين", "No teachers")}>{L("لسه محدش عمل أكاديمية.", "Nobody has created an academy yet.")}</EmptyState>}
        </Card>
      )}

      {tab === "students" && (
        <Card>
          <div className="row-between">
            <h2 className="card-title">{L("كل الطلاب", "All students")} ({num(students.length)})</h2>
            <Input placeholder={L("دوّر بالاسم أو الإيميل…", "Search by name or email…")} value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 240 }} />
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>{L("الطالب", "Student")}</th><th>{L("الأكاديمية", "Academy")}</th><th>{L("الصف", "Grade")}</th><th>{L("كورسات", "Courses")}</th><th>{L("دفع", "Payment")}</th><th>{L("تقدم", "Progress")}</th></tr></thead>
              <tbody>
                {filteredStudents.slice(0, 100).map((s: Any) => (
                  <tr key={s._id}>
                    <td><strong>{s.name}</strong><div className="tiny muted">{s.email || s.phone || "—"}</div></td>
                    <td>{s.tenantName}</td>
                    <td>{s.grade || "—"}</td>
                    <td className="tabular">{num(s.courses)}</td>
                    <td className="tabular">{money(s.paidTotal)}</td>
                    <td className="tabular">{num(s.progress)}{L("٪", "%")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredStudents.length === 0 && <EmptyState title={L("مفيش طلاب مطابقين", "No matching students")} />}
        </Card>
      )}

      {tab === "subs" && (
        <Card>
          <h2 className="card-title">{L("اشتراكات الأكاديميات", "Academy subscriptions")}</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>{L("الأكاديمية", "Academy")}</th><th>{L("الباقة", "Plan")}</th><th>{L("الحالة", "Status")}</th><th>{L("حد الطلاب", "Student cap")}</th><th>{L("حد الكورسات", "Course cap")}</th><th>{L("المستخدم", "Used")}</th><th>{L("إيراد", "Revenue")}</th></tr></thead>
              <tbody>
                {tenants.map((t: Any) => (
                  <tr key={t._id}>
                    <td><strong>{t.name}</strong><div className="tiny muted">/{t.slug}</div></td>
                    <td><Badge tone="brand">{t.plan}</Badge></td>
                    <td><Badge tone={t.status === "active" ? "ok" : "warn"}>{t.status}</Badge></td>
                    <td className="tabular">{t.students} / {t.limits?.students ?? "—"}</td>
                    <td className="tabular">{t.courses} / {t.limits?.courses ?? "—"}</td>
                    <td>
                      <Input
                        defaultValue={String(t.limits?.students ?? 50)}
                        style={{ width: 80 }}
                        inputMode="numeric"
                        onBlur={(e) => setTenant(t._id, { limits: { students: Number(e.target.value) || 50 } })}
                      />
                    </td>
                    <td className="tabular">{money(t.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "money" && (
        <div className="split">
          <Card>
            <h2 className="card-title">{L("المحفظة والتحصيل", "Wallet and collection")}</h2>
            <div className="kpi-grid">
              <div className="kpi"><span className="k-label">{L("إجمالي المحصل", "Total collected")}</span><span className="k-value tabular">{money(data.money?.collected ?? totals.gross ?? 0)}</span></div>
              <div className="kpi"><span className="k-label">{L("عمولة المنصة", "Platform commission")}</span><span className="k-value tabular">{money(data.money?.commission ?? totals.commission ?? 0)}</span></div>
              <div className="kpi"><span className="k-label">{L("مستحق للمدرسين", "Owed to teachers")}</span><span className="k-value tabular">{money(data.money?.net ?? totals.net ?? 0)}</span></div>
            </div>
            <p className="tiny muted" style={{ marginTop: ".6rem" }}>
              {L("التحصيل الحقيقي (فوري/فودافون كاش/إنستاباي) محتاج مفاتيح تاجر. دلوقتي المنصة بتسجّل الطلبات والأكواد.", "Real collection (Fawry, Vodafone Cash, InstaPay) needs merchant keys. For now the platform records the requests and codes.")}
            </p>
          </Card>
          <Card>
            <h2 className="card-title">{L("طلبات السحب", "Withdrawal requests")}</h2>
            {(data.payouts?.payouts || []).length === 0 ? (
              <p className="muted small">{L("مفيش طلبات سحب.", "No withdrawal requests.")}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>{L("الأكاديمية", "Academy")}</th><th>{L("المبلغ", "Amount")}</th><th>{L("الحالة", "Status")}</th></tr></thead>
                  <tbody>
                    {(data.payouts?.payouts || []).map((p: Any) => (
                      <tr key={p._id}>
                        <td>{p.tenantName}</td>
                        <td className="tabular">{money(p.amountEgp)}</td>
                        <td><Badge tone={p.status === "paid" ? "ok" : "warn"}>{p.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      <Card>
        <h2 className="card-title">{L("كلمة سر حسابك", "Your account password")}</h2>
        <p className="tiny muted">{L("غيّرها من هنا في أي وقت.", "Change it here at any time.")}</p>
        {passMsg && <Notice tone={passMsg.includes("✓") ? "ok" : "error"}>{passMsg}</Notice>}
        <div className="row" style={{ gap: ".5rem", flexWrap: "wrap" }}>
          <Input
            id="admin-new-pass"
            dir="ltr"
            type="password"
            placeholder={L("كلمة السر الجديدة", "The new password")}
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            style={{ maxWidth: 280 }}
          />
          <Button
            size="sm"
            onClick={async () => {
              const dom = (document.getElementById("admin-new-pass") as HTMLInputElement | null)?.value || "";
              const value = newPass || dom;
              if (value.length < 6) { setPassMsg(L("٦ حروف على الأقل", "At least 6 characters")); return; }
              try {
                await api("/auth/password", { method: "POST", body: { password: value } });
                setPassMsg(L("اتغيرت ✓", "Changed ✓"));
                setNewPass("");
              } catch (e: any) {
                setPassMsg(errorMessage(e));
              }
            }}
          >
            {L("حفظ", "Save")}
          </Button>
        </div>
      </Card>

      <Notice tone="warn">
        {L("مركز التحكم ده للسوبر أدمن. أي تغيير في الباقة أو الحالة بيتطبق فورًا على الأكاديمية.", "This control centre is for the platform admin. Any change to a plan or status applies to the academy immediately.")}
      </Notice>
    </div>
  );
}
