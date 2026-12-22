"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { moneyLabel, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Input, Loading, Notice, PageHeader, Stat } from "@/components/ui";

type Any = any;

export default function AdminStatsPage() {
  const { ready, authed } = useRequireAuth(["platform_admin"]);
  const [data, setData] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Any>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await api<Any>("/admin/stats")); }
    catch (e) { setError(e); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);

  if (!ready || !authed) return <Loading />;
  if (loading) return <Loading text="بجمع الإحصائيات…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const t = data?.totals || {};
  const days: Any[] = data?.days || [];
  const maxDay = Math.max(1, ...days.map((d) => d.signups + d.students));
  const tenants: Any[] = data?.tenants || [];
  const maxRev = Math.max(1, ...tenants.map((x) => x.revenue));

  return (
    <div className="stack">
      <PageHeader title="إحصائيات المنصة" subtitle="أرقام كلية ونشاط آخر ٣٠ يوم — من السيرفر مباشرة" actions={<Button variant="ghost" onClick={load}>تحديث</Button>} />

      <div className="stat-grid">
        <Stat label="المدرسون" value={num(t.teachers)} hint={`${num(t.academies)} أكاديمية · ${num(t.teamMembers)} عضو فريق`} accent />
        <Stat label="الطلاب" value={num(t.students)} hint={`${num(t.last30Students)} انضموا آخر ٣٠ يوم`} />
        <Stat label="الكورسات" value={num(t.courses)} hint={`${num(t.publishedCourses)} منشور`} />
        <Stat label="الاشتراكات" value={num(t.enrollments)} hint={`${num(t.contests)} مسابقة · ${num(t.meetings)} حصة`} />
        <Stat label="الإيراد المحصّل" value={`${moneyLabel(t.revenue)}م`} hint="مدفوعات مؤكدة" />
        <Stat label="مستحق معلّق" value={`${moneyLabel(t.pending)}م`} hint="فواتير مستنية تأكيد" />
        <Stat label="حسابات جديدة" value={num(t.last30Signups)} hint="آخر ٣٠ يوم" />
        <Stat label="أولياء أمور" value={num(t.parents)} hint="على المنصة" />
      </div>

      <Card>
        <h3 style={{ marginTop: 0 }}>النشاط اليومي (٣٠ يوم)</h3>
        <div className="row" style={{ gap: 3, alignItems: "flex-end", height: 120, overflowX: "auto", paddingBottom: 4 }}>
          {days.map((d) => {
            const h = Math.round(((d.signups + d.students) / maxDay) * 100);
            return (
              <div key={d.date} title={`${d.date} — حسابات: ${d.signups} · طلاب: ${d.students} · إيراد: ${d.revenue}`} style={{ flex: "1 0 12px", display: "flex", flexDirection: "column", justifyContent: "flex-end", height: "100%" }}>
                <div style={{ height: `${Math.max(3, h)}%`, background: h ? "var(--brand)" : "var(--line)", borderRadius: 4 }} />
              </div>
            );
          })}
        </div>
        <div className="row-between" style={{ marginTop: ".4rem" }}>
          <span className="tiny muted">{days[0]?.date}</span>
          <span className="tiny muted">حسابات وطلاب جدد لكل يوم</span>
          <span className="tiny muted">{days[days.length - 1]?.date}</span>
        </div>
      </Card>

      <Card>
        <h3 style={{ marginTop: 0 }}>الأكاديميات</h3>
        {tenants.length === 0 ? <EmptyState title="مفيش أكاديميات" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>الأكاديمية</th><th>الباقة</th><th>طلاب</th><th>كورسات</th><th>إيراد</th><th></th></tr></thead>
              <tbody>
                {tenants.map((x) => (
                  <tr key={x.id}>
                    <td className="small bold">{x.name}<div className="tiny muted" dir="ltr">{x.slug}</div></td>
                    <td><Badge tone="brand">{x.plan}</Badge></td>
                    <td className="tabular">{num(x.students)}</td>
                    <td className="tabular">{num(x.courses)}</td>
                    <td className="tabular">{num(x.revenue)}</td>
                    <td style={{ minWidth: 90 }}>
                      <div style={{ height: 6, background: "var(--line)", borderRadius: 4 }}>
                        <div style={{ width: `${Math.round((x.revenue / maxRev) * 100)}%`, height: 6, background: "var(--brand)", borderRadius: 4 }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
