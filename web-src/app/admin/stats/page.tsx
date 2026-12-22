"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { moneyLabel, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Input, Loading, Notice, PageHeader, Stat } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;

export default function AdminStatsPage() {
  const { ready, authed } = useRequireAuth(["platform_admin"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
  if (loading) return <Loading text={L("بجمع الإحصائيات…", "Gathering the statistics…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const t = data?.totals || {};
  const days: Any[] = data?.days || [];
  const maxDay = Math.max(1, ...days.map((d) => d.signups + d.students));
  const tenants: Any[] = data?.tenants || [];
  const maxRev = Math.max(1, ...tenants.map((x) => x.revenue));

  return (
    <div className="stack">
      <PageHeader title={L("إحصائيات المنصة", "Platform statistics")} subtitle={L("أرقام كلية ونشاط آخر ٣٠ يوم — من السيرفر مباشرة", "Totals and the last 30 days of activity, straight from the server")} actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>} />

      <div className="stat-grid">
        <Stat label={L("المدرسون", "Teachers")} value={num(t.teachers)} hint={L(`${num(t.academies)} أكاديمية · ${num(t.teamMembers)} عضو فريق`, `${num(t.academies)} academies · ${num(t.teamMembers)} team members`)} accent />
        <Stat label={L("الطلاب", "Students")} value={num(t.students)} hint={L(`${num(t.last30Students)} انضموا آخر ٣٠ يوم`, `${num(t.last30Students)} joined in the last 30 days`)} />
        <Stat label={L("الكورسات", "Courses")} value={num(t.courses)} hint={L(`${num(t.publishedCourses)} منشور`, `${num(t.publishedCourses)} published`)} />
        <Stat label={L("الاشتراكات", "Enrolments")} value={num(t.enrollments)} hint={L(`${num(t.contests)} مسابقة · ${num(t.meetings)} حصة`, `${num(t.contests)} contests · ${num(t.meetings)} classes`)} />
        <Stat label={L("الإيراد المحصّل", "Collected revenue")} value={`${moneyLabel(t.revenue)}`} hint={L("مدفوعات مؤكدة", "confirmed payments")} />
        <Stat label={L("مستحق معلّق", "Pending")} value={`${moneyLabel(t.pending)}`} hint={L("فواتير مستنية تأكيد", "invoices awaiting confirmation")} />
        <Stat label={L("حسابات جديدة", "New accounts")} value={num(t.last30Signups)} hint={L("آخر ٣٠ يوم", "last 30 days")} />
        <Stat label={L("أولياء أمور", "Parents")} value={num(t.parents)} hint={L("على المنصة", "on the platform")} />
      </div>

      <Card>
        <h3 style={{ marginTop: 0 }}>{L("النشاط اليومي (٣٠ يوم)", "Daily activity (30 days)")}</h3>
        <div className="row" style={{ gap: 3, alignItems: "flex-end", height: 120, overflowX: "auto", paddingBottom: 4 }}>
          {days.map((d) => {
            const h = Math.round(((d.signups + d.students) / maxDay) * 100);
            return (
              <div key={d.date} title={L(`${d.date} — حسابات: ${d.signups} · طلاب: ${d.students} · إيراد: ${d.revenue}`, `${d.date} — accounts: ${d.signups} · students: ${d.students} · revenue: ${d.revenue}`)} style={{ flex: "1 0 12px", display: "flex", flexDirection: "column", justifyContent: "flex-end", height: "100%" }}>
                <div style={{ height: `${Math.max(3, h)}%`, background: h ? "var(--brand)" : "var(--line)", borderRadius: 4 }} />
              </div>
            );
          })}
        </div>
        <div className="row-between" style={{ marginTop: ".4rem" }}>
          <span className="tiny muted">{days[0]?.date}</span>
          <span className="tiny muted">{L("حسابات وطلاب جدد لكل يوم", "new accounts and students per day")}</span>
          <span className="tiny muted">{days[days.length - 1]?.date}</span>
        </div>
      </Card>

      <Card>
        <h3 style={{ marginTop: 0 }}>{L("الأكاديميات", "Academies")}</h3>
        {tenants.length === 0 ? <EmptyState title={L("مفيش أكاديميات", "No academies")} /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{L("الأكاديمية", "Academy")}</th><th>{L("الباقة", "Plan")}</th><th>{L("طلاب", "Students")}</th><th>{L("كورسات", "Courses")}</th><th>{L("إيراد", "Revenue")}</th><th></th></tr></thead>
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
