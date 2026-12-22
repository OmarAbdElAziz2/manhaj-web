"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, PageHeader, ProgressBar } from "@/components/ui";
import { arDate, money, moneyLabel, num } from "@/lib/format";
import { Course, courseStats, priceLabel, sortByOrder } from "@/lib/course";
import { useT } from "@/lib/i18n/provider";

type Any = any;

export default function TeacherHome() {
  const { auth, ready } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const P = (v: any) => (locale === "ar" ? `${v}٪` : `${v}%`);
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
      const label = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { month: "short" }).format(d);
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
  if (!data) return <ErrorBox message={err || L("مقدرناش نجيب البيانات", "We could not load the data")} />;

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
    { ok: courses.length > 0, label: L("فيه كورس واحد على الأقل", "At least one course"), href: "/dashboard/builder" },
    { ok: publishedCourses.length > 0, label: L("كورس منشور للطلاب", "A course published to students"), href: "/dashboard/builder" },
    { ok: totalLessons > 0, label: L("دروس جوه الكورسات", "Lessons inside the courses"), href: "/dashboard/builder" },
    { ok: students.length > 0, label: L("طلاب مسجلين", "Enrolled students"), href: "/dashboard/students" },
    { ok: !!data.tenant?.site?.published, label: L("صفحة الأكاديمية منشورة", "Academy page published"), href: "/dashboard/builder" },
  ];
  const readinessPct = Math.round((readiness.filter((r) => r.ok).length / readiness.length) * 100);

  return (
    <div className="stack">
      <PageHeader
        title={L(`أهلاً ${auth?.name || ""}`, `Welcome ${auth?.name || ""}`)}
        subtitle={data.tenant?.name ? `${data.tenant.name} — ${data.tenant.plan === "trial" ? L("باقة تجريبية", "trial plan") : data.tenant.plan}` : undefined}
        actions={<>
          <Link className="btn btn-ghost btn-sm" href="/dashboard/builder">{L("باني الكورسات", "Course builder")}</Link>
          <Link className="btn btn-primary btn-sm" href="/dashboard/meetings">{L("+ حصة مباشرة", "+ Live class")}</Link>
        </>}
      />

      <div className="kpi-grid">
        <div className="kpi brand">
          <span className="k-label">{L("إجمالي المبيعات", "Total sales")}</span>
          <span className="k-value tabular">{moneyLabel(wallet.grossSales || 0)}</span>
          <span className="k-hint">{L("بعد خصم عمولة المنصة:", "After the platform fee:")} {moneyLabel(wallet.commission || 0)}</span>
        </div>
        <div className="kpi">
          <span className="k-label">{L("الرصيد المتاح", "Available balance")}</span>
          <span className="k-value tabular">{moneyLabel(wallet.available || 0)}</span>
          <span className="k-hint">{wallet.held ? `${L("محجوز:", "On hold:")} ${moneyLabel(wallet.held)}` : L("جاهز للسحب", "Ready to withdraw")}</span>
        </div>
        <div className="kpi">
          <span className="k-label">{L("الطلاب", "Students")}</span>
          <span className="k-value tabular">{num(students.length)}</span>
          <span className="k-hint">{students.filter((s: Any) => s.paid).length} {L("مدفوع", "paid")}</span>
        </div>
        <div className="kpi">
          <span className="k-label">{L("الكورسات", "Courses")}</span>
          <span className="k-value tabular">{num(courses.length)}</span>
          <span className="k-hint">{publishedCourses.length} {L("منشور", "published")} • {num(totalLessons)} {L("درس", "lessons")}</span>
        </div>
      </div>

      <div className="split">
        <Card>
          <div className="row-between">
            <h2 className="card-title">{L("المبيعات آخر ٦ شهور", "Sales in the last 6 months")}</h2>
            <span className="tiny muted">{L("بالجنيه", "in EGP")}</span>
          </div>
          {months.every((m) => m.total === 0) ? (
            <EmptyState title={L("مفيش مبيعات لسه", "No sales yet")}>{L("أول ما حد يشترك، الأرقام هتظهر هنا.", "As soon as someone subscribes, the numbers appear here.")}</EmptyState>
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
            <span className="muted small">{L("جاهزية الأكاديمية", "Academy readiness")}</span>
            <span className="small tabular">{P(readinessPct)}</span>
          </div>
          <ProgressBar value={readinessPct} />
          <div className="timeline" style={{ marginTop: ".7rem" }}>
            {readiness.map((r) => (
              <div className="t-item" key={r.label}>
                <span className="t-dot" style={{ background: r.ok ? "var(--ok)" : "var(--line)" }} />
                <span style={{ color: r.ok ? "var(--ink)" : "var(--muted)" }}>{r.label}</span>
                {!r.ok && <Link href={r.href} className="tiny" style={{ color: "var(--brand)", marginInlineStart: "auto" }}>{L("افتح", "Open")}</Link>}
              </div>
            ))}
          </div>
        </Card>

        <div className="stack">
          <Card>
            <div className="row-between">
              <h2 className="card-title">{L("محتاج رد", "Needs an answer")}</h2>
              <Badge tone={escalated.length ? "danger" : "ok"}>{escalated.length}</Badge>
            </div>
            {escalated.length === 0 ? (
              <p className="muted small">{L("مفيش أسئلة مستنية — المساعد بيجاوب الطلاب من محتوى الكورس.", "No questions waiting — the assistant answers students from your course content.")}</p>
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
                <Link className="btn btn-soft btn-sm" href="/dashboard/questions">{L("افتح صندوق الأسئلة", "Open the questions inbox")}</Link>
              </div>
            )}
          </Card>

          <Card>
            <div className="row-between">
              <h2 className="card-title">{L("واجبات محتاجة تصحيح", "Assignments to grade")}</h2>
              <Badge tone={pendingSubs.length ? "warn" : "ok"}>{pendingSubs.length}</Badge>
            </div>
            {pendingSubs.length === 0 ? (
              <p className="muted small">{L("كل الواجبات مصححة.", "All assignments are graded.")}</p>
            ) : (
              <Link className="btn btn-soft btn-sm" href="/dashboard/assignments">{L("افتح الواجبات", "Open assignments")}</Link>
            )}
          </Card>

          <Card>
            <div className="row-between">
              <h2 className="card-title">{L("حصص قادمة", "Upcoming classes")}</h2>
              <Link className="tiny" style={{ color: "var(--brand)" }} href="/dashboard/meetings">{L("الكل", "All")}</Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="muted small">{L("مفيش حصص مجدولة. اعمل حصة زووم-ستايل من بانل المدرس.", "No classes scheduled. Create a Zoom-style class from the teacher panel.")}</p>
            ) : (
              <div className="stack-sm">
                {upcoming.map((m: Any) => (
                  <div className="list-item" key={m._id}>
                    <div>
                      <div className="small bold">{m.title}</div>
                      <div className="tiny muted">{arDate(m.startsAt)} • {m.courseTitle || L("كل الطلاب", "All students")}</div>
                    </div>
                    <Badge tone="brand">{m.attendanceCount || 0} {L("حاضر", "attended")}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card>
        <div className="row-between">
          <h2 className="card-title">{L("كورساتك", "Your courses")}</h2>
          <Link className="btn btn-ghost btn-sm" href="/dashboard/courses">{L("إدارة الكورسات", "Manage courses")}</Link>
        </div>
        {courses.length === 0 ? (
          <EmptyState title={L("ابدأ أول كورس", "Start your first course")} action={<Link className="btn btn-primary" href="/dashboard/builder">{L("افتح الباني", "Open the builder")}</Link>}>
            {L("الباني بيخليك تضيف أبواب ووحدات ودروس بالسحب.", "The builder lets you add chapters, units and lessons by drag and drop.")}
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>{L("الكورس", "Course")}</th><th>{L("الحالة", "Status")}</th><th>{L("الدروس", "Lessons")}</th><th>{L("السعر", "Price")}</th><th>{L("الطلاب", "Students")}</th><th /></tr>
              </thead>
              <tbody>
                {[...courses].sort((a, b) => String(a.title).localeCompare(String(b.title), "ar")).map((c: Course) => {
                  const st = courseStats(c);
                  const enrolled = students.filter((s: Any) => (s.courseIds || []).includes(c._id)).length;
                  return (
                    <tr key={c._id}>
                      <td><strong>{c.title}</strong><div className="tiny muted">{c.grade || "—"} • {c.subject || "—"}</div></td>
                      <td><Badge tone={c.published ? "ok" : "warn"}>{c.published ? L("منشور", "Published") : L("مسودة", "Draft")}</Badge></td>
                      <td className="tabular">{st.publishedLessons}/{st.lessons}</td>
                      <td className="tabular">{priceLabel(c, locale)}</td>
                      <td className="tabular">{enrolled || "—"}</td>
                      <td><Link className="btn btn-ghost btn-sm" href={`/dashboard/builder?course=${c._id}`}>{L("تحرير", "Edit")}</Link></td>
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
