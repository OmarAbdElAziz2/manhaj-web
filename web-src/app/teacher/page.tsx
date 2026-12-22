"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { PAYMENT_STATUS_LABEL, arDate, money, moneyLabel, num } from "@/lib/format";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  Loading,
  Notice,
  PageHeader,
  ProgressBar,
  Stat,
} from "@/components/ui";
import { Guard } from "@/components/Guard";

export default function TeacherHome() {
  const { auth, ready, authed, denied } = useRequireAuth(["teacher"]);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, s, w, inv, ex, tenant] = await Promise.allSettled([
        api<any>("/courses"),
        api<any>("/students"),
        api<any>("/wallet"),
        api<any>("/invoices"),
        api<any>("/exams"),
        api<any>("/tenant"),
      ]);
      if (c.status === "rejected") throw c.reason;
      if (s.status === "rejected") throw s.reason;
      if (w.status === "rejected") throw w.reason;
      const pick = (r: any, fallback: any) => (r.status === "fulfilled" ? r.value : fallback);
      setData({
        courses: c.value.courses || [],
        students: s.value.students || [],
        wallet: w.value || {},
        invoices: pick(inv, { invoices: [] }).invoices || [],
        exams: pick(ex, { exams: [], attempts: [] }) || { exams: [], attempts: [] },
        tenant: pick(tenant, { tenant: null }).tenant || null,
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

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel="المدرس">{null}</Guard>;
  }
  if (loading) return <Loading text="بجيب بيانات أكاديميتك…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const courses: any[] = data?.courses || [];
  const students: any[] = data?.students || [];
  const wallet = data?.wallet || {};
  const invoices: any[] = data?.invoices || [];
  const exams: any[] = data?.exams?.exams || [];
  const attempts: any[] = data?.exams?.attempts || [];
  const tenant = data?.tenant || null;

  const paidStudents = students.filter((s) => s.paid).length;
  const activeStudents = students.filter(
    (s) => s.lastSeenAt && Date.now() - new Date(s.lastSeenAt).getTime() < 7 * 864e5
  ).length;
  const published = courses.filter((c) => c.published).length;
  const avgProgress = courses.length
    ? Math.round(courses.reduce((n, c) => n + (Number(c.progressPct) || 0), 0) / courses.length)
    : 0;
  const paidInvoices = invoices.filter((i) => i.status === "paid");
  const collectionRate = paidInvoices.length + invoices.filter((i) => ["open","pending"].includes(String(i.status || "open"))).length > 0
    ? Math.round((paidInvoices.length / invoices.length) * 100)
    : 0;
  const recentStudents = [...students]
    .sort((a, b) => new Date(b.lastSeenAt || 0).getTime() - new Date(a.lastSeenAt || 0).getTime())
    .slice(0, 5);
  const recentInvoices = [...invoices]
    .sort((a, b) => new Date(b.createdAt || b.issuedAt || 0).getTime() - new Date(a.createdAt || a.issuedAt || 0).getTime())
    .slice(0, 5);
  const slug = tenant?.slug || auth?.tenantSlug || "";

  return (
    <div className="stack">
      <PageHeader
        title={`أهلاً، ${auth?.name || "أستاذ"}`}
        subtitle={`${tenant?.name || auth?.tenantName || "أكاديميتك"}${slug ? ` · ${slug}.minhaj.app` : ""}`}
        actions={
          <>
            <Button variant="ghost" onClick={load}>تحديث</Button>
            <Link href="/dashboard/" className="btn btn-primary">لوحة التحكم</Link>
          </>
        }
      />

      {tenant && (tenant.status === "trial" || tenant.plan === "trial") && (
        <Notice tone="warn">
          إنت حاليًا على الباقة التجريبية. تقدر تستخدم كل الأدوات الأساسية، وترقّي لباقة أكبر في أي وقت.
          {" "}
          <Link href="/plans/" className="bold" style={{ color: "inherit", textDecoration: "underline" }}>شوف الباقات</Link>
        </Notice>
      )}

      <div className="stat-grid">
        <Stat label="الكورسات" value={num(courses.length)} hint={`${num(published)} كورس منشور`} accent />
        <Stat label="الطلاب" value={num(students.length)} hint={`${num(paidStudents)} مشترك مدفوع`} />
        <Stat label="الرصيد المتاح" value={`${moneyLabel(wallet.available)}`} hint={`محجوز: ${moneyLabel(wallet.held)}`} />
        <Stat label="إجمالي المبيعات" value={`${moneyLabel(wallet.grossSales)}`} hint={`عمولة المنصة: ${moneyLabel(Math.abs(Number(wallet.commission || 0)))}م`} />
      </div>

      <div className="grid-2">
        <div className="stack">
          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">كورساتي</h2>
              <Link href="/dashboard/courses/" className="small bold" style={{ color: "var(--brand)" }}>إدارة كل الكورسات</Link>
            </div>
            {courses.length === 0 ? (
              <EmptyState
                title="مفيش كورسات لسه"
                action={<Link href="/dashboard/courses/" className="btn btn-primary btn-sm">ابدأ أول كورس</Link>}
              >
                أنشئ كورس، ضيف الدروس، وانشره للطلاب عشان تبدأ تبيع.
              </EmptyState>
            ) : (
              <div className="stack-sm">
                {courses.slice(0, 5).map((c) => (
                  <div key={String(c._id)} className="card card-flat" style={{ padding: ".85rem" }}>
                    <div className="row-between">
                      <div className="row" style={{ minWidth: 0 }}>
                        <Avatar name={c.title} />
                        <div style={{ minWidth: 0 }}>
                          <Link href={`/dashboard/course/?id=${c._id}`} className="bold">{c.title}</Link>
                          <div className="tiny muted">
                            {(c.units?.length || 0)} وحدة · {(c.lessons?.length || 0)} درس · {moneyLabel(c.price)}
                          </div>
                        </div>
                      </div>
                      <div className="row">
                        <Badge tone={c.published ? "ok" : "default"}>{c.published ? "منشور" : "مسودة"}</Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">طلابي</h2>
              <Link href="/dashboard/students/" className="small bold" style={{ color: "var(--brand)" }}>كل الطلاب</Link>
            </div>
            {students.length === 0 ? (
              <EmptyState title="مفيش طلاب مسجلين لسه">
                أول ما الطلاب يسجلوا في أكاديميتك هتلاقيهم هنا مع تقدمهم ودرجاتهم.
              </EmptyState>
            ) : (
              <div>
                {recentStudents.map((s) => (
                  <div key={String(s.id || s._id)} className="list-item">
                    <div className="row" style={{ minWidth: 0 }}>
                      <Avatar name={s.name} />
                      <div style={{ minWidth: 0 }}>
                        <Link href={`/dashboard/students/detail/?id=${s.id || s._id}`} className="bold small">{s.name || "طالب"}</Link>
                        <div className="tiny muted">
                          {s.grade || "بدون صف"} · {num(s.courses || 0)} كورس · متوسط {num(s.avgScore || 0)}%
                        </div>
                      </div>
                    </div>
                    <div className="row">
                      <Badge tone={s.paid ? "ok" : "warn"}>{s.paid ? "مدفوع" : "بانتظار الدفع"}</Badge>
                      <span className="tiny muted">{s.lastSeenAt ? arDate(s.lastSeenAt) : "لسه يدخلش"}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="stack">
          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">الأرباح والمحفظة</h2>
              <Link href="/dashboard/money/" className="small bold" style={{ color: "var(--brand)" }}>المحفظة</Link>
            </div>
            <div className="stack-sm">
              <div className="row-between">
                <span className="small muted">المتاح للتحويل</span>
                <strong className="tabular">{moneyLabel(wallet.available)}</strong>
              </div>
              <ProgressBar value={Number(wallet.balance) > 0 ? Math.min(100, (Number(wallet.available) / Number(wallet.balance)) * 100) : 0} />
              <div className="row-between small">
                <span className="muted">الرصيد الكلي</span>
                <span className="tabular">{moneyLabel(wallet.balance)}</span>
              </div>
              <div className="row-between small">
                <span className="muted">محجوز في طلبات</span>
                <span className="tabular">{moneyLabel(wallet.held)}</span>
              </div>
              <div className="row-between small">
                <span className="muted">صافي المبيعات</span>
                <span className="tabular">{moneyLabel(wallet.grossSales)}</span>
              </div>
            </div>
            {wallet.transferConnected === false && (
              <p className="tiny muted" style={{ marginTop: ".6rem" }}>
                التحويل التلقائي غير موصول؛ طلبات التحويل بتتراجع من فريق المنصة.
              </p>
            )}
            <div className="row" style={{ marginTop: ".8rem" }}>
              <Link href="/dashboard/money/" className="btn btn-primary btn-sm">طلب تحويل</Link>
              <Link href="/dashboard/money/" className="btn btn-ghost btn-sm">الكوبونات</Link>
            </div>
          </Card>

          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">آخر المدفوعات</h2>
              <Link href="/dashboard/money/" className="small bold" style={{ color: "var(--brand)" }}>الفواتير</Link>
            </div>
            {recentInvoices.length === 0 ? (
              <EmptyState title="مفيش مدفوعات لسه">أول ما الطلاب يشتركوا في كورس، الدفعات هتظهر هنا.</EmptyState>
            ) : (
              <div>
                {recentInvoices.map((inv) => (
                  <div key={String(inv._id)} className="list-item">
                    <div>
                      <div className="bold small">{inv.title || "اشتراك كورس"}</div>
                      <div className="tiny muted">{arDate(inv.createdAt || inv.issuedAt)}</div>
                    </div>
                    <div className="row">
                      <span className="tabular bold small">{moneyLabel(inv.amount)}</span>
                      <Badge tone={inv.status === "paid" ? "ok" : "warn"}>{PAYMENT_STATUS_LABEL[inv.status] || inv.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="section-title" style={{ marginBottom: ".6rem" }}>نشاط الطلاب</h2>
            <div className="stat-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              <Stat label="نشطين آخر ٧ أيام" value={num(activeStudents)} hint="من إجمالي الطلاب" />
              <Stat label="امتحانات" value={num(exams.length)} hint={`${num(attempts.length)} محاولة`} />
              <Stat label="تحصيل الفواتير" value={`${num(collectionRate)}%`} hint={`${num(paidInvoices.length)} / ${num(invoices.length)}`} />
              <Stat label="متوسط تقدم الكورسات" value={`${num(avgProgress)}%`} hint="على كل الكورسات" />
            </div>
          </Card>
        </div>
      </div>

      <Card className="row-between">
        <div>
          <h2 className="card-title">متجر أكاديميتك</h2>
          <p className="small muted">
            {slug ? `شوف الصفحة العامة بتاعتك من «المتجر» في القائمة وشاركها مع الطلاب.` : "خُد كود الأكاديمية من إعدادات حسابك عشان تفتح المتجر."}
          </p>
        </div>
        <div className="row">
          <Link href="/dashboard/builder/" className="btn btn-ghost btn-sm">باني الموقع</Link>
          {slug ? (
            <Link href={`/s/?t=${slug}`} className="btn btn-primary btn-sm" target="_blank">فتح المتجر</Link>
          ) : (
            <Link href="/dashboard/settings/" className="btn btn-primary btn-sm">الإعدادات</Link>
          )}
        </div>
      </Card>
    </div>
  );
}
