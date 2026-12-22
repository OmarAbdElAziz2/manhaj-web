"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, errorMessage, getStoredAuth, setStoredAuth } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select } from "@/components/ui";
import { arDate, money, num } from "@/lib/format";

type Any = any;

const TABS = [
  { id: "overview", label: "نظرة عامة" },
  { id: "teachers", label: "المدرسون" },
  { id: "students", label: "الطلاب" },
  { id: "subs", label: "الاشتراكات" },
  { id: "money", label: "الأرباح" },
] as const;

const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
function monthLabel(key: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(key || ""));
  if (!m) return String(key || "—");
  const idx = Number(m[2]) - 1;
  return `${AR_MONTHS[idx] ?? m[2]} ${m[1].slice(2)}`;
}

export default function AdminConsole() {
  const { auth, ready, patchAuth } = useAuth();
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
        if (res.role !== "platform_admin") { setAuthErr("الحساب ده مش سوبر أدمن."); return; }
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
          <h1 style={{ fontSize: "1.3rem" }}>مركز تحكم المنصة</h1>
          <p className="muted small">الدخول هنا للسوبر أدمن بس — صاحب المنصة.</p>
          <div className="tabs" style={{ margin: ".6rem 0" }}>
            <button className={`tab ${mode === "login" ? "active" : ""}`} onClick={() => setMode("login")}>دخول</button>
            <button className={`tab ${mode === "setup" ? "active" : ""}`} onClick={() => setMode("setup")}>إنشاء حساب أول مرة</button>
          </div>
          {authErr && <ErrorBox message={authErr} />}
          {mode === "setup" && (
            <>
              <Field label="الاسم"><Input value={login.name} onChange={(e) => setLogin({ ...login, name: e.target.value })} /></Field>
              <Field label="مفتاح التثبيت" hint="ADMIN_SETUP_KEY اللي متسجل على سيرفر الـAPI">
                <Input dir="ltr" value={login.setupKey} onChange={(e) => setLogin({ ...login, setupKey: e.target.value })} />
              </Field>
            </>
          )}
          <Field label="الإيميل"><Input id="admin-email" dir="ltr" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} /></Field>
          <Field label="الباسورد"><Input id="admin-password" dir="ltr" type="password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} /></Field>
          <Button className="btn-block" onClick={doAuth}>دخول</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        title="مركز تحكم المنصة"
        subtitle="كل المدرسين والطلاب والاشتراكات والأرباح — من شاشة واحدة."
        actions={<Button variant="ghost" size="sm" onClick={load}>تحديث</Button>}
      />
      {err && <ErrorBox message={err} onRetry={load} />}
      {loading && !data.revenue && <Loading />}

      <div className="kpi-grid">
        <div className="kpi brand">
          <span className="k-label">إجمالي المبيعات</span>
          <span className="k-value tabular">{money(totals.gross || 0)} ج.م</span>
          <span className="k-hint">{num(totals.paidCount || 0)} عملية مدفوعة</span>
        </div>
        <div className="kpi">
          <span className="k-label">عمولة المنصة</span>
          <span className="k-value tabular">{money(totals.commission || 0)} ج.م</span>
          <span className="k-hint">صافي المدرسين: {money(totals.net || 0)}</span>
        </div>
        <div className="kpi">
          <span className="k-label">الأكاديميات</span>
          <span className="k-value tabular">{num(totals.tenants || tenants.length)}</span>
          <span className="k-hint">{num(teachers.length)} مدرس</span>
        </div>
        <div className="kpi">
          <span className="k-label">الطلاب</span>
          <span className="k-value tabular">{num(totals.students || students.length)}</span>
          <span className="k-hint">{num(totals.pendingCount || 0)} دفعة معلقة</span>
        </div>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {loading && !data.revenue && (
        <Card><Loading text="بجيب أرقام المنصة…" /></Card>
      )}
      {!loading && !data.revenue && !err && (
        <Card><EmptyState title="مفيش بيانات لسه">أول ما يبقى فيه مدرسين وطلاب الأرقام هتظهر هنا.</EmptyState></Card>
      )}
      {data.revenue && tab === "overview" && (
        <div className="split">
          <Card>
            <h2 className="card-title">الإيراد الشهري</h2>
            {months.length === 0 ? (
              <EmptyState title="مفيش مدفوعات لسه">أول اشتراك مدفوع هيظهر هنا.</EmptyState>
            ) : (
              <div className="bars" style={{ marginBottom: "1.3rem" }}>
                {months.map((m) => {
                  const max = Math.max(...months.map((x) => x.gross || 1));
                  return (
                    <div key={m.month} className="bar" style={{ height: `${Math.max(4, ((m.gross || 0) / max) * 100)}%` }} title={`${m.month}: ${money(m.gross)}`}>
                      <span>{monthLabel(m.month)}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="divider" />
            <h3 style={{ fontSize: ".95rem" }}>أكبر الأكاديميات</h3>
            <div className="timeline" style={{ marginTop: ".5rem" }}>
              {[...tenants].sort((a, b) => b.revenue - a.revenue).slice(0, 5).map((t) => (
                <div className="t-item" key={t._id}>
                  <span className="t-dot" />
                  <span style={{ flex: 1 }}>{t.name} <span className="tiny muted">({t.students} طالب)</span></span>
                  <span className="tabular small">{money(t.revenue)} ج.م</span>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <h2 className="card-title">آخر المدفوعات</h2>
            {(data.revenue?.recent || []).length === 0 ? (
              <p className="muted small">مفيش مدفوعات.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>الأكاديمية</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th></tr></thead>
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
          <h2 className="card-title">المدرسون والأكاديميات</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>المدرس</th><th>الأكاديمية</th><th>الباقة</th><th>طلاب</th><th>كورسات</th><th>إيراد</th><th>تحكم</th></tr></thead>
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
                        {t.status === "active" ? "إيقاف" : "تفعيل"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {teachers.length === 0 && <EmptyState title="مفيش مدرسين">لسه محدش عمل أكاديمية.</EmptyState>}
        </Card>
      )}

      {tab === "students" && (
        <Card>
          <div className="row-between">
            <h2 className="card-title">كل الطلاب ({num(students.length)})</h2>
            <Input placeholder="دوّر بالاسم أو الإيميل…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 240 }} />
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>الطالب</th><th>الأكاديمية</th><th>الصف</th><th>كورسات</th><th>دفع</th><th>تقدم</th></tr></thead>
              <tbody>
                {filteredStudents.slice(0, 100).map((s: Any) => (
                  <tr key={s._id}>
                    <td><strong>{s.name}</strong><div className="tiny muted">{s.email || s.phone || "—"}</div></td>
                    <td>{s.tenantName}</td>
                    <td>{s.grade || "—"}</td>
                    <td className="tabular">{num(s.courses)}</td>
                    <td className="tabular">{money(s.paidTotal)}</td>
                    <td className="tabular">{num(s.progress)}٪</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredStudents.length === 0 && <EmptyState title="مفيش طلاب مطابقين" />}
        </Card>
      )}

      {tab === "subs" && (
        <Card>
          <h2 className="card-title">اشتراكات الأكاديميات</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>الأكاديمية</th><th>الباقة</th><th>الحالة</th><th>حد الطلاب</th><th>حد الكورسات</th><th>المستخدم</th><th>إيراد</th></tr></thead>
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
            <h2 className="card-title">المحفظة والتحصيل</h2>
            <div className="kpi-grid">
              <div className="kpi"><span className="k-label">إجمالي المحصل</span><span className="k-value tabular">{money(data.money?.collected ?? totals.gross ?? 0)}</span></div>
              <div className="kpi"><span className="k-label">عمولة المنصة</span><span className="k-value tabular">{money(data.money?.commission ?? totals.commission ?? 0)}</span></div>
              <div className="kpi"><span className="k-label">مستحق للمدرسين</span><span className="k-value tabular">{money(data.money?.net ?? totals.net ?? 0)}</span></div>
            </div>
            <p className="tiny muted" style={{ marginTop: ".6rem" }}>
              التحصيل الحقيقي (فوري/فودافون كاش/إنستاباي) محتاج مفاتيح تاجر. دلوقتي المنصة بتسجّل الطلبات والأكواد.
            </p>
          </Card>
          <Card>
            <h2 className="card-title">طلبات السحب</h2>
            {(data.payouts?.payouts || []).length === 0 ? (
              <p className="muted small">مفيش طلبات سحب.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>الأكاديمية</th><th>المبلغ</th><th>الحالة</th></tr></thead>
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
        <h2 className="card-title">كلمة سر حسابك</h2>
        <p className="tiny muted">غيّرها من هنا في أي وقت.</p>
        {passMsg && <Notice tone={passMsg.includes("✓") ? "ok" : "error"}>{passMsg}</Notice>}
        <div className="row" style={{ gap: ".5rem", flexWrap: "wrap" }}>
          <Input
            id="admin-new-pass"
            dir="ltr"
            type="password"
            placeholder="كلمة السر الجديدة"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            style={{ maxWidth: 280 }}
          />
          <Button
            size="sm"
            onClick={async () => {
              const dom = (document.getElementById("admin-new-pass") as HTMLInputElement | null)?.value || "";
              const value = newPass || dom;
              if (value.length < 6) { setPassMsg("٦ حروف على الأقل"); return; }
              try {
                await api("/auth/password", { method: "POST", body: { password: value } });
                setPassMsg("اتغيرت ✓");
                setNewPass("");
              } catch (e: any) {
                setPassMsg(errorMessage(e));
              }
            }}
          >
            حفظ
          </Button>
        </div>
      </Card>

      <Notice tone="warn">
        مركز التحكم ده للسوبر أدمن. أي تغيير في الباقة أو الحالة بيتطبق فورًا على الأكاديمية.
      </Notice>
    </div>
  );
}
