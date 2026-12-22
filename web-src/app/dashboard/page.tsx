"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, PageHeader, ProgressBar } from "@/components/ui";
import { arDate, money, moneyLabel, num } from "@/lib/format";
import { Course, courseStats, priceLabel, sortByOrder } from "@/lib/course";

type Any = any;

export default function TeacherHome() {
  const { auth, ready } = useRequireAuth(["teacher"]);
  const [data, setData] = useState<{
    courses: Course[]; students: Any[]; wallet: Any; exams: Any[]; tenant: Any;
    invoices: Any[]; contests: Any[]; insights: Any; meetings: Any[]; assignments: Any;
  } | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ready || !auth) return;
    (async () => {
      // طلب واحد بيجيب كل حاجة — بدل ١٠ طلبات
      let home: Any = null;
      try { home = await api<Any>("/home"); } catch { home = null; }
      if (home) {
        setData({
          courses: home.courses || [],
          students: home.students || [],
          wallet: home.wallet || {},
          exams: home.exams || [],
          tenant: home.tenant || null,
          invoices: home.invoices || [],
          contests: home.contests || [],
          insights: home.insights || null,
          meetings: home.meetings || [],
          assignments: home.assignments || null,
        });
        setLoading(false);
        return;
      }
      const get = async (path: string) => {
        try { return await api<Any>(path); } catch { return null; }
      };
      const [courses, students, wallet, exams, tenant, invoices, contests, insights, meetings, assignments] =
        await Promise.all([
          get("/courses"), get("/students"), get("/wallet"), get("/exams"), get("/tenant"),
          get("/invoices"), get("/contests"), get("/tutor/insights"), get("/meetings"), get("/assignments"),
        ]);
      setData({
        courses: courses?.courses || [],
        students: students?.students || [],
        wallet: wallet || {},
        exams: exams?.exams || [],
        tenant: tenant?.tenant || null,
        invoices: invoices?.invoices || [],
        contests: contests?.contests || [],
        insights: insights || null,
        meetings: meetings?.meetings || [],
        assignments: assignments || null,
      });
      setLoading(false);
    })();
  }, [ready, auth]);

  const months = useMemo(() => {
    const entries: Any[] = data?.wallet?.entries || [];
    const now = new Date();
    const out = [] as { label: string; total: number }[];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = new Intl.DateTimeFormat("ar-EG", { month: "short" }).format(d);
      const total = entries
        .filter((e) => e.type === "sale")
        .filter((e) => {
          const at = new Date(e.at);
          return at.getFullYear() === d.getFullYear() && at.getMonth() === d.getMonth();
        })
        .reduce((n, e) => n + Math.abs(Number(e.amountEgp ?? e.amount ?? 0)), 0);
      out.push({ label, total });
    }
    return out;
  }, [data]);

  if (!ready || (loading && !data)) return <Loading />;
  if (!data) return <ErrorBox message={err || "مقدرناش نجيب البيانات"} />;

  const { courses, students, wallet, meetings, insights, assignments } = data;
  const publishedCourses = courses.filter((c) => c.published);
  const totalLessons = courses.reduce((n, c) => n + (c.lessons?.length || 0), 0);
  const escalated: Any[] = insights?.queue || [];
  const pendingSubs: Any[] = (assignments?.submissions || []).filter((s: Any) => s.status === "pending");
  const upcoming = meetings
    .filter((m: Any) => m.status !== "ended" && new Date(m.startsAt).getTime() > Date.now() - 3600_000)
    .sort((a: Any, b: Any) => +new Date(a.startsAt) - +new Date(b.startsAt))
    .slice(0, 3);
  const maxMonth = Math.max(1, ...months.map((m) => m.total));

  const readiness = [
    { ok: courses.length > 0, label: "فيه كورس واحد على الأقل", href: "/dashboard/builder" },
    { ok: publishedCourses.length > 0, label: "كورس منشور للطلاب", href: "/dashboard/builder" },
    { ok: totalLessons > 0, label: "دروس جوه الكورسات", href: "/dashboard/builder" },
    { ok: students.length > 0, label: "طلاب مسجلين", href: "/dashboard/students" },
    { ok: !!data.tenant?.site?.published, label: "صفحة الأكاديمية منشورة", href: "/dashboard/builder" },
  ];
  const readinessPct = Math.round((readiness.filter((r) => r.ok).length / readiness.length) * 100);

  return (
    <div className="stack">
      <PageHeader
        title={`أهلاً ${auth?.name || ""}`}
        subtitle={data.tenant?.name ? `${data.tenant.name} — ${data.tenant.plan === "trial" ? "باقة تجريبية" : data.tenant.plan}` : undefined}
        actions={<>
          <Link className="btn btn-ghost btn-sm" href="/dashboard/builder">باني الكورسات</Link>
          <Link className="btn btn-primary btn-sm" href="/dashboard/meetings">+ حصة مباشرة</Link>
        </>}
      />

      <div className="kpi-grid">
        <div className="kpi brand">
          <span className="k-label">إجمالي المبيعات</span>
          <span className="k-value tabular">{moneyLabel(wallet.grossSales || 0)}</span>
          <span className="k-hint">بعد خصم عمولة المنصة: {moneyLabel(wallet.commission || 0)}</span>
        </div>
        <div className="kpi">
          <span className="k-label">الرصيد المتاح</span>
          <span className="k-value tabular">{moneyLabel(wallet.available || 0)}</span>
          <span className="k-hint">{wallet.held ? `محجوز: ${moneyLabel(wallet.held)}` : "جاهز للسحب"}</span>
        </div>
        <div className="kpi">
          <span className="k-label">الطلاب</span>
          <span className="k-value tabular">{num(students.length)}</span>
          <span className="k-hint">{students.filter((s: Any) => s.paid).length} مدفوع</span>
        </div>
        <div className="kpi">
          <span className="k-label">الكورسات</span>
          <span className="k-value tabular">{num(courses.length)}</span>
          <span className="k-hint">{publishedCourses.length} منشور • {num(totalLessons)} درس</span>
        </div>
      </div>

      <div className="split">
        <Card>
          <div className="row-between">
            <h2 className="card-title">المبيعات آخر ٦ شهور</h2>
            <span className="tiny muted">بالجنيه</span>
          </div>
          {months.every((m) => m.total === 0) ? (
            <EmptyState title="مفيش مبيعات لسه">أول ما حد يشترك، الأرقام هتظهر هنا.</EmptyState>
          ) : (
            <div className="bars" style={{ marginBottom: "1.3rem" }}>
              {months.map((m) => (
                <div key={m.label} className="bar" style={{ height: `${Math.max(4, (m.total / maxMonth) * 100)}%` }} title={`${m.label}: ${money(m.total)}`}>
                  <span>{m.label}</span>
                </div>
              ))}
            </div>
          )}
          <div className="divider" />
          <div className="row-between">
            <span className="muted small">جاهزية الأكاديمية</span>
            <span className="small tabular">{readinessPct}٪</span>
          </div>
          <ProgressBar value={readinessPct} />
          <div className="timeline" style={{ marginTop: ".7rem" }}>
            {readiness.map((r) => (
              <div className="t-item" key={r.label}>
                <span className="t-dot" style={{ background: r.ok ? "var(--ok)" : "var(--line)" }} />
                <span style={{ color: r.ok ? "var(--ink)" : "var(--muted)" }}>{r.label}</span>
                {!r.ok && <Link href={r.href} className="tiny" style={{ color: "var(--brand)", marginInlineStart: "auto" }}>افتح</Link>}
              </div>
            ))}
          </div>
        </Card>

        <div className="stack">
          <Card>
            <div className="row-between">
              <h2 className="card-title">محتاج رد</h2>
              <Badge tone={escalated.length ? "danger" : "ok"}>{escalated.length}</Badge>
            </div>
            {escalated.length === 0 ? (
              <p className="muted small">مفيش أسئلة مستنية — المساعد بيجاوب الطلاب من محتوى الكورس.</p>
            ) : (
              <div className="stack-sm">
                {escalated.slice(0, 3).map((q: Any) => (
                  <div className="list-item" key={q._id}>
                    <div>
                      <div className="small bold">{q.question}</div>
                      <div className="tiny muted">{q.studentName} • {q.lessonTitle}</div>
                    </div>
                  </div>
                ))}
                <Link className="btn btn-soft btn-sm" href="/dashboard/questions">افتح صندوق الأسئلة</Link>
              </div>
            )}
          </Card>

          <Card>
            <div className="row-between">
              <h2 className="card-title">واجبات محتاجة تصحيح</h2>
              <Badge tone={pendingSubs.length ? "warn" : "ok"}>{pendingSubs.length}</Badge>
            </div>
            {pendingSubs.length === 0 ? (
              <p className="muted small">كل الواجبات مصححة.</p>
            ) : (
              <Link className="btn btn-soft btn-sm" href="/dashboard/assignments">افتح الواجبات</Link>
            )}
          </Card>

          <Card>
            <div className="row-between">
              <h2 className="card-title">حصص قادمة</h2>
              <Link className="tiny" style={{ color: "var(--brand)" }} href="/dashboard/meetings">الكل</Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="muted small">مفيش حصص مجدولة. اعمل حصة زووم-ستايل من بانل المدرس.</p>
            ) : (
              <div className="stack-sm">
                {upcoming.map((m: Any) => (
                  <div className="list-item" key={m._id}>
                    <div>
                      <div className="small bold">{m.title}</div>
                      <div className="tiny muted">{arDate(m.startsAt)} • {m.courseTitle || "كل الطلاب"}</div>
                    </div>
                    <Badge tone="brand">{m.attendanceCount || 0} حاضر</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card>
        <div className="row-between">
          <h2 className="card-title">كورساتك</h2>
          <Link className="btn btn-ghost btn-sm" href="/dashboard/courses">إدارة الكورسات</Link>
        </div>
        {courses.length === 0 ? (
          <EmptyState title="ابدأ أول كورس" action={<Link className="btn btn-primary" href="/dashboard/builder">افتح الباني</Link>}>
            الباني بيخليك تضيف أبواب ووحدات ودروس بالسحب.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>الكورس</th><th>الحالة</th><th>الدروس</th><th>السعر</th><th>الطلاب</th><th /></tr>
              </thead>
              <tbody>
                {[...courses].sort((a, b) => String(a.title).localeCompare(String(b.title), "ar")).map((c: Course) => {
                  const st = courseStats(c);
                  const enrolled = students.filter((s: Any) => (s.courseIds || []).includes(c._id)).length;
                  return (
                    <tr key={c._id}>
                      <td><strong>{c.title}</strong><div className="tiny muted">{c.grade || "—"} • {c.subject || "—"}</div></td>
                      <td><Badge tone={c.published ? "ok" : "warn"}>{c.published ? "منشور" : "مسودة"}</Badge></td>
                      <td className="tabular">{st.publishedLessons}/{st.lessons}</td>
                      <td className="tabular">{priceLabel(c)}</td>
                      <td className="tabular">{enrolled || "—"}</td>
                      <td><Link className="btn btn-ghost btn-sm" href={`/dashboard/builder?course=${c._id}`}>تحرير</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
