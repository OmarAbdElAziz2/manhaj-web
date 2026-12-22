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
import { useT } from "@/lib/i18n/provider";

export default function TeacherHome() {
  const { auth, ready, authed, denied } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const PAY_LABEL: Record<string, string> = { paid: L("مدفوع", "Paid"), pending: L("بانتظار الدفع", "Awaiting payment"), failed: L("فشل", "Failed"), refunded: L("مسترجع", "Refunded"), open: L("مفتوحة", "Open") };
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
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("المدرس", "Teacher")}>{null}</Guard>;
  }
  if (loading) return <Loading text={L("بجيب بيانات أكاديميتك…", "Loading your academy's data…")} />;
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
        title={L(`أهلاً، ${auth?.name || "أستاذ"}`, `Hello, ${auth?.name || "there"}`)}
        subtitle={`${tenant?.name || auth?.tenantName || L("أكاديميتك", "your academy")}${slug ? ` · ${slug}.minhaj.app` : ""}`}
        actions={
          <>
            <Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>
            <Link href="/dashboard/" className="btn btn-primary">{L("لوحة التحكم", "Dashboard")}</Link>
          </>
        }
      />

      {tenant && (tenant.status === "trial" || tenant.plan === "trial") && (
        <Notice tone="warn">
          {L("إنت حاليًا على الباقة التجريبية. تقدر تستخدم كل الأدوات الأساسية، وترقّي لباقة أكبر في أي وقت.", "You're on the trial plan. You can use every core tool, and move to a bigger plan any time.")}
          {" "}
          <Link href="/plans/" className="bold" style={{ color: "inherit", textDecoration: "underline" }}>{L("شوف الباقات", "See the plans")}</Link>
        </Notice>
      )}

      <div className="stat-grid">
        <Stat label={L("الكورسات", "Courses")} value={num(courses.length)} hint={L(`${num(published)} كورس منشور`, `${num(published)} published`)} accent />
        <Stat label={L("الطلاب", "Students")} value={num(students.length)} hint={L(`${num(paidStudents)} مشترك مدفوع`, `${num(paidStudents)} paying`)} />
        <Stat label={L("الرصيد المتاح", "Available balance")} value={`${moneyLabel(wallet.available)}`} hint={L(`محجوز: ${moneyLabel(wallet.held)}`, `held: ${moneyLabel(wallet.held)}`)} />
        <Stat label={L("إجمالي المبيعات", "Total sales")} value={`${moneyLabel(wallet.grossSales)}`} hint={L(`عمولة المنصة: ${moneyLabel(Math.abs(Number(wallet.commission || 0)))}م`, `platform commission: ${moneyLabel(Math.abs(Number(wallet.commission || 0)))}`)} />
      </div>

      <div className="grid-2">
        <div className="stack">
          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">{L("كورساتي", "My courses")}</h2>
              <Link href="/dashboard/courses/" className="small bold" style={{ color: "var(--brand)" }}>{L("إدارة كل الكورسات", "Manage all courses")}</Link>
            </div>
            {courses.length === 0 ? (
              <EmptyState
                title={L("مفيش كورسات لسه", "No courses yet")}
                action={<Link href="/dashboard/courses/" className="btn btn-primary btn-sm">{L("ابدأ أول كورس", "Start your first course")}</Link>}
              >
                {L("أنشئ كورس، ضيف الدروس، وانشره للطلاب عشان تبدأ تبيع.", "Create a course, add the lessons, and publish it to students to start selling.")}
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
                            {L(`${(c.units?.length || 0)} وحدة`, `${(c.units?.length || 0)} units`)} · {L(`${(c.lessons?.length || 0)} درس`, `${(c.lessons?.length || 0)} lessons`)} · {moneyLabel(c.price)}
                          </div>
                        </div>
                      </div>
                      <div className="row">
                        <Badge tone={c.published ? "ok" : "default"}>{c.published ? L("منشور", "Published") : L("مسودة", "Draft")}</Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">{L("طلابي", "My students")}</h2>
              <Link href="/dashboard/students/" className="small bold" style={{ color: "var(--brand)" }}>{L("كل الطلاب", "All students")}</Link>
            </div>
            {students.length === 0 ? (
              <EmptyState title={L("مفيش طلاب مسجلين لسه", "No students enrolled yet")}>
                {L("أول ما الطلاب يسجلوا في أكاديميتك هتلاقيهم هنا مع تقدمهم ودرجاتهم.", "As soon as students enrol in your academy you'll find them here with their progress and marks.")}
              </EmptyState>
            ) : (
              <div>
                {recentStudents.map((s) => (
                  <div key={String(s.id || s._id)} className="list-item">
                    <div className="row" style={{ minWidth: 0 }}>
                      <Avatar name={s.name} />
                      <div style={{ minWidth: 0 }}>
                        <Link href={`/dashboard/students/detail/?id=${s.id || s._id}`} className="bold small">{s.name || L("طالب", "Student")}</Link>
                        <div className="tiny muted">
                          {s.grade || L("بدون صف", "no grade")} · {L(`${num(s.courses || 0)} كورس`, `${num(s.courses || 0)} courses`)} · {L(`متوسط ${num(s.avgScore || 0)}%`, `average ${num(s.avgScore || 0)}%`)}
                        </div>
                      </div>
                    </div>
                    <div className="row">
                      <Badge tone={s.paid ? "ok" : "warn"}>{s.paid ? L("مدفوع", "Paid") : L("بانتظار الدفع", "Awaiting payment")}</Badge>
                      <span className="tiny muted">{s.lastSeenAt ? arDate(s.lastSeenAt) : L("لسه يدخلش", "Never signed in")}</span>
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
              <h2 className="section-title">{L("الأرباح والمحفظة", "Earnings and wallet")}</h2>
              <Link href="/dashboard/money/" className="small bold" style={{ color: "var(--brand)" }}>{L("المحفظة", "Wallet")}</Link>
            </div>
            <div className="stack-sm">
              <div className="row-between">
                <span className="small muted">{L("المتاح للتحويل", "Available to transfer")}</span>
                <strong className="tabular">{moneyLabel(wallet.available)}</strong>
              </div>
              <ProgressBar value={Number(wallet.balance) > 0 ? Math.min(100, (Number(wallet.available) / Number(wallet.balance)) * 100) : 0} />
              <div className="row-between small">
                <span className="muted">{L("الرصيد الكلي", "Total balance")}</span>
                <span className="tabular">{moneyLabel(wallet.balance)}</span>
              </div>
              <div className="row-between small">
                <span className="muted">{L("محجوز في طلبات", "Held for requests")}</span>
                <span className="tabular">{moneyLabel(wallet.held)}</span>
              </div>
              <div className="row-between small">
                <span className="muted">{L("صافي المبيعات", "Net sales")}</span>
                <span className="tabular">{moneyLabel(wallet.grossSales)}</span>
              </div>
            </div>
            {wallet.transferConnected === false && (
              <p className="tiny muted" style={{ marginTop: ".6rem" }}>
                {L("التحويل التلقائي غير موصول؛ طلبات التحويل بتتراجع من فريق المنصة.", "Automatic transfers aren't connected, so transfer requests are reviewed by the platform team.")}
              </p>
            )}
            <div className="row" style={{ marginTop: ".8rem" }}>
              <Link href="/dashboard/money/" className="btn btn-primary btn-sm">{L("طلب تحويل", "Request a transfer")}</Link>
              <Link href="/dashboard/money/" className="btn btn-ghost btn-sm">{L("الكوبونات", "Coupons")}</Link>
            </div>
          </Card>

          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">{L("آخر المدفوعات", "Latest payments")}</h2>
              <Link href="/dashboard/money/" className="small bold" style={{ color: "var(--brand)" }}>{L("الفواتير", "Invoices")}</Link>
            </div>
            {recentInvoices.length === 0 ? (
              <EmptyState title={L("مفيش مدفوعات لسه", "No payments yet")}>{L("أول ما الطلاب يشتركوا في كورس، الدفعات هتظهر هنا.", "As soon as students enrol in a course, the payments show up here.")}</EmptyState>
            ) : (
              <div>
                {recentInvoices.map((inv) => (
                  <div key={String(inv._id)} className="list-item">
                    <div>
                      <div className="bold small">{inv.title || L("اشتراك كورس", "Course enrolment")}</div>
                      <div className="tiny muted">{arDate(inv.createdAt || inv.issuedAt)}</div>
                    </div>
                    <div className="row">
                      <span className="tabular bold small">{moneyLabel(inv.amount)}</span>
                      <Badge tone={inv.status === "paid" ? "ok" : "warn"}>{PAY_LABEL[inv.status] || inv.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="section-title" style={{ marginBottom: ".6rem" }}>{L("نشاط الطلاب", "Student activity")}</h2>
            <div className="stat-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              <Stat label={L("نشطين آخر ٧ أيام", "Active in the last 7 days")} value={num(activeStudents)} hint={L("من إجمالي الطلاب", "of all students")} />
              <Stat label={L("امتحانات", "Exams")} value={num(exams.length)} hint={L(`${num(attempts.length)} محاولة`, `${num(attempts.length)} attempts`)} />
              <Stat label={L("تحصيل الفواتير", "Invoice collection")} value={`${num(collectionRate)}%`} hint={`${num(paidInvoices.length)} / ${num(invoices.length)}`} />
              <Stat label={L("متوسط تقدم الكورسات", "Average course progress")} value={`${num(avgProgress)}%`} hint={L("على كل الكورسات", "across all courses")} />
            </div>
          </Card>
        </div>
      </div>

      <Card className="row-between">
        <div>
          <h2 className="card-title">{L("متجر أكاديميتك", "Your academy's store")}</h2>
          <p className="small muted">
            {slug ? L("شوف الصفحة العامة بتاعتك من «المتجر» في القائمة وشاركها مع الطلاب.", "Open your public page from «Store» in the menu and share it with students.") : L("خُد كود الأكاديمية من إعدادات حسابك عشان تفتح المتجر.", "Get your academy code from your account settings to open the store.")}
          </p>
        </div>
        <div className="row">
          <Link href="/dashboard/builder/" className="btn btn-ghost btn-sm">{L("باني الموقع", "Site builder")}</Link>
          {slug ? (
            <Link href={`/s/?t=${slug}`} className="btn btn-primary btn-sm" target="_blank">{L("فتح المتجر", "Open the store")}</Link>
          ) : (
            <Link href="/dashboard/settings/" className="btn btn-primary btn-sm">{L("الإعدادات", "Settings")}</Link>
          )}
        </div>
      </Card>
    </div>
  );
}
