"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, money, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader, Stat } from "@/components/ui";
import { Guard } from "@/components/Guard";

export default function AdminHome() {
  const { ready, authed, denied } = useRequireAuth(["platform_admin"]);
  const [overview, setOverview] = useState<any[]>([]);
  const [moneyData, setMoneyData] = useState<any>(null);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [o, m, p] = await Promise.all([
        api<any>("/admin/overview"),
        api<any>("/admin/money"),
        api<any>("/admin/payouts"),
      ]);
      setOverview(o.tenants || []);
      setMoneyData(m);
      setPayouts(p.payouts || []);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const totals = useMemo(() => {
    return overview.reduce(
      (acc, row) => {
        acc.students += Number(row.students || 0);
        acc.courses += Number(row.courses || 0);
        acc.revenue += Number(row.revenue || 0);
        return acc;
      },
      { students: 0, courses: 0, revenue: 0 }
    );
  }, [overview]);

  const pendingPayouts = payouts.filter((p) => p.status === "requested" || p.status === "approved");

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel="أدمن المنصة">{null}</Guard>;
  }
  if (loading) return <Loading text="بجيب بيانات المنصة…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  return (
    <div className="stack">
      <PageHeader
        title="مركز التحكم"
        subtitle="كل المستأجرين، الاستخدام، والإيراد في مكان واحد."
        actions={
          <>
            <Button variant="ghost" onClick={load}>تحديث</Button>
            <Link href="/admin/billing/" className="btn btn-soft btn-sm">الاشتراكات</Link>
          </>
        }
      />

      <Notice tone="warn">
        حسابك أدمن منصة — بيشوف كل المستأجرين من غير فلتر العزل. كل عملية كتابة لازم تكون مقصودة،
        وده البايباس الوحيد الموجود في طبقة العزل.
      </Notice>

      <div className="stat-grid">
        <Stat label="مستأجرين نشطين" value={num(overview.length)} hint="أكاديميات على المنصة" accent />
        <Stat label="إجمالي الطلاب" value={num(totals.students)} hint="على كل الأكاديميات" />
        <Stat label="إجمالي الكورسات" value={num(totals.courses)} hint="منشورة ومسودات" />
        <Stat label="إيراد مسجّل" value={`${money(totals.revenue)} ج.م`} hint="من دفتر المدفوعات" />
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card>
          <div className="row-between" style={{ marginBottom: ".6rem" }}>
            <h2 className="section-title">المستأجرين والاستخدام</h2>
            <Link href="/admin/tenants/" className="small bold" style={{ color: "var(--brand)" }}>التفاصيل</Link>
          </div>
          {overview.length === 0 ? (
            <EmptyState title="مفيش أكاديميات لسه">أول ما مدرس يسجّل، الأكاديمية هتظهر هنا.</EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table" style={{ minWidth: 520 }}>
                <thead>
                  <tr><th>الأكاديمية</th><th>الباقة</th><th>طلاب</th><th>كورسات</th><th>إيراد</th></tr>
                </thead>
                <tbody>
                  {overview.slice(0, 8).map((row) => (
                    <tr key={String(row.tenant?._id || row.tenant?.slug)}>
                      <td>
                        <strong className="small">{row.tenant?.name || "—"}</strong>
                        <div className="tiny muted" dir="ltr">{row.tenant?.slug || "—"}</div>
                      </td>
                      <td><Badge tone={row.tenant?.plan === "trial" ? "warn" : "brand"}>{row.tenant?.plan || "trial"}</Badge></td>
                      <td className="tabular">{num(row.students)}</td>
                      <td className="tabular">{num(row.courses)}</td>
                      <td className="tabular bold">{money(row.revenue)} ج.م</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="stack">
          <Card>
            <h2 className="card-title">أموال المنصة</h2>
            <div className="stack-sm" style={{ marginTop: ".6rem" }}>
              <div className="row-between"><span className="small muted">إجمالي التحصيل</span><strong className="tabular">{money(moneyData?.totals?.gross)} ج.م</strong></div>
              <div className="row-between"><span className="small muted">عمولة المنصة</span><strong className="tabular">{money(moneyData?.totals?.commission)} ج.م</strong></div>
              <div className="row-between"><span className="small muted">مستحق للمدرسين</span><strong className="tabular">{money(moneyData?.totals?.owed)} ج.م</strong></div>
            </div>
            <Link href="/admin/billing/" className="btn btn-ghost btn-sm btn-block" style={{ marginTop: ".8rem" }}>كل الفواتير والتحويلات</Link>
          </Card>

          <Card>
            <div className="row-between">
              <h2 className="card-title" style={{ marginBottom: 0 }}>طلبات التحويل</h2>
              <Badge tone={pendingPayouts.length ? "warn" : "ok"}>{num(pendingPayouts.length)} معلّق</Badge>
            </div>
            {pendingPayouts.length === 0 ? (
              <p className="small muted" style={{ marginTop: ".5rem" }}>مفيش طلبات تحويل معلقة.</p>
            ) : (
              <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                {pendingPayouts.slice(0, 4).map((p) => (
                  <div key={String(p._id)} className="row-between small">
                    <span>{p.tenantName || "أكاديمية"}</span>
                    <span className="tabular bold">{money(p.amountEgp)} ج.م</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
        <div className="row-between">
          <div>
            <strong className="small">آخر فحص للمنصة</strong>
            <div className="tiny muted">الحالة والاختبارات على السيرفر من صفحة الحالة.</div>
          </div>
          <Link href="/status/" className="btn btn-ghost btn-sm">حالة المنصة</Link>
        </div>
        <div className="tiny muted" style={{ marginTop: ".5rem" }}>تاريخ التحميل: {arDate(new Date())}</div>
      </Card>
    </div>
  );
}
