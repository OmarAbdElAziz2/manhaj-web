"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { money, num, arDate, PAYMENT_STATUS_LABEL } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, PageHeader, ProgressBar, Stat } from "@/components/ui";

export default function DashboardHome() {
  const { auth, ready, authed } = useRequireAuth(["teacher"]);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [courses, students, wallet, exams, tenant, invoices, contests] = await Promise.allSettled([
        api("/courses"),
        api("/students"),
        api("/wallet"),
        api("/exams"),
        api("/tenant"),
        api("/invoices"),
        api("/contests"),
      ]);
      const pick = (r: any, fallback: any) => (r.status === "fulfilled" ? r.value : fallback);
      const firstErr = [courses, students, wallet].find((r) => r.status === "rejected") as any;
      if (firstErr) throw firstErr.reason;
      setData({
        courses: pick(courses, { courses: [] }).courses || [],
        students: pick(students, { students: [] }).students || [],
        wallet: pick(wallet, {}) || {},
        exams: pick(exams, { exams: [], attempts: [] }) || {},
        tenant: pick(tenant, { tenant: null }).tenant || null,
        invoices: pick(invoices, { invoices: [] }).invoices || [],
        contests: pick(contests, { contests: [] }).contests || [],
      });
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  if (!ready || !authed) return <Loading />;
  if (loading) return <Loading text="بجيب بيانات أكاديميتك…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;
  const { courses, students, wallet, exams, tenant, invoices, contests } = data;
  const paidInvoices = invoices.filter((i: any) => i.status === "paid");
  const avgProgress = courses.length
    ? Math.round(courses.reduce((n: number, c: any) => n + (Number(c.progressPct) || 0), 0) / courses.length)
    : 0;
  const attemptsCount = (exams.attempts || []).length;
  const tenantName = tenant?.name || auth?.tenantName || "أكاديميتك";

  return (
    <div className="stack">
      <PageHeader
        title={`أهلاً، ${auth?.name || "أستاذ"}`}
        subtitle={`${tenantName}${tenant?.slug ? ` · ${tenant.slug}.minhaj.app` : ""}`}
        actions={
          <>
            <Link href="/dashboard/exams/" className="btn btn-ghost">ولّد امتحان</Link>
            <Link href="/dashboard/courses/" className="btn btn-primary">كورس جديد</Link>
          </>
        }
      />

      <div className="stat-grid">
        <Stat label="الكورسات" value={num(courses.length)} hint={`${courses.filter((c: any) => c.published).length} منشور`} accent />
        <Stat label="الطلاب" value={num(students.length)} hint="مسجلين في الأكاديمية" />
        <Stat label="الرصيد المتاح" value={`${money(wallet.available)} ج`} hint={`محجوز: ${money(wallet.held)} ج`} />
        <Stat label="إجمالي المبيعات" value={`${money(wallet.grossSales)} ج`} hint={`عمولة المنصة: ${money(Math.abs(wallet.commission || 0))} ج`} />
      </div>

      <div className="grid-2">
        <Card>
          <div className="row-between" style={{ marginBottom: ".6rem" }}>
            <h2 className="section-title">الكورسات</h2>
            <Link href="/dashboard/courses/" className="small bold" style={{ color: "var(--brand)" }}>إدارة الكل</Link>
          </div>
          {courses.length === 0 ? (
            <EmptyState title="مفيش كورسات لسه" action={<Link href="/dashboard/courses/" className="btn btn-primary btn-sm">ابدأ بكورس جديد</Link>}>
              أنشئ أول كورس، ضيف أبواب ووحدات ودروس، وبعدين انشره للطلاب.
            </EmptyState>
          ) : (
            <div>
              {courses.slice(0, 5).map((c: any) => (
                <div key={c._id} className="list-item">
                  <div className="row" style={{ minWidth: 0 }}>
                    <span className="avatar">{c.title?.charAt(0) || "ك"}</span>
                    <div style={{ minWidth: 0 }}>
                      <Link href={`/dashboard/course/?id=${c._id}`} className="bold">{c.title}</Link>
                      <div className="tiny muted">
                        {(c.units?.length || 0)} وحدة · {(c.lessons?.length || 0)} درس · {money(c.price)} ج
                      </div>
                    </div>
                  </div>
                  <div className="row">
                    <Badge tone={c.published ? "ok" : "default"}>{c.published ? "منشور" : "مسودة"}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="row-between" style={{ marginBottom: ".6rem" }}>
            <h2 className="section-title">آخر المدفوعات</h2>
            <Link href="/dashboard/money/" className="small bold" style={{ color: "var(--brand)" }}>الكل</Link>
          </div>
          {paidInvoices.length === 0 ? (
            <EmptyState title="مفيش فواتير لسه">
              أول ما الطلاب يشتركوا في الكورسات، الفواتير والمدفوعات هتظهر هنا.
            </EmptyState>
          ) : (
            <div>
              {paidInvoices.slice(0, 5).map((inv: any) => (
                <div key={inv._id} className="list-item">
                  <div>
                    <div className="bold small">{inv.title || "اشتراك كورس"}</div>
                    <div className="tiny muted">{arDate(inv.createdAt || inv.issuedAt)}</div>
                  </div>
                  <div className="row">
                    <span className="tabular bold">{money(inv.amount)} ج</span>
                    <Badge tone={inv.status === "paid" ? "ok" : "warn"}>{PAYMENT_STATUS_LABEL[inv.status] || inv.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid-3">
        <Card>
          <h2 className="card-title">الباقة الحالية</h2>
          <div className="row" style={{ margin: ".4rem 0" }}>
            <Badge tone="brand">{tenant?.plan || "trial"}</Badge>
            <Badge tone={tenant?.status === "active" ? "ok" : "warn"}>{tenant?.status || "نشط"}</Badge>
          </div>
          <div className="small muted" style={{ lineHeight: 1.9 }}>
            حد الكورسات: {tenant?.limits?.courses ?? "—"} · حد الطلاب: {tenant?.limits?.students ?? "—"}<br />
            التخزين: {tenant?.limits?.storageGb ?? "—"} جيجا
          </div>
          <Link href="/plans/" className="btn btn-soft btn-sm" style={{ marginTop: ".7rem" }}>ترقية الباقة</Link>
        </Card>

        <Card>
          <h2 className="card-title">الامتحانات والتسليمات</h2>
          <div className="value tabular" style={{ fontSize: "1.8rem", fontWeight: 800 }}>{num((exams.exams || []).length)}</div>
          <p className="small muted">امتحان · {num(attemptsCount)} تسليم</p>
          <div className="row" style={{ marginTop: ".7rem" }}>
            <Link href="/dashboard/exams/" className="btn btn-soft btn-sm">إدارة الامتحانات</Link>
            <Link href="/dashboard/exam/" className="btn btn-ghost btn-sm">باني الامتحان</Link>
          </div>
        </Card>

        <Card>
          <h2 className="card-title">المسابقات والنشاط</h2>
          <div className="value tabular" style={{ fontSize: "1.8rem", fontWeight: 800 }}>{num(contests.length)}</div>
          <p className="small muted">مسابقة · متوسط التقدم {avgProgress}%</p>
          <ProgressBar value={avgProgress} />
          <div className="row" style={{ marginTop: ".7rem" }}>
            <Link href="/dashboard/contests/" className="btn btn-soft btn-sm">المسابقات</Link>
            <Link href="/dashboard/students/" className="btn btn-ghost btn-sm">الطلاب</Link>
          </div>
        </Card>
      </div>

      {tenant?.slug && (
        <Card className="row-between">
          <div>
            <h2 className="card-title">معاينة المتجر</h2>
            <p className="small muted">شوف متجر أكاديميتك زي ما الطلاب بيشوفوه.</p>
          </div>
          <Link href={`/s/${tenant.slug}/`} className="btn btn-primary" target="_blank">افتح المتجر</Link>
        </Card>
      )}
    </div>
  );
}
