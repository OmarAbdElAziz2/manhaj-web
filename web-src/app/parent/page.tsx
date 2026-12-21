"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import {
  arDate,
  arDateTime,
  ENROLLMENT_STATUS_LABEL,
  money,
  num,
  PAYMENT_STATUS_LABEL,
  percent,
} from "@/lib/format";
import {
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
  Tabs,
} from "@/components/ui";
import { Guard } from "@/components/Guard";

type ChildTab = "progress" | "attendance" | "grades" | "payments";

const DAY = 864e5;

export default function ParentPage() {
  const { auth, ready, authed, denied } = useRequireAuth(["parent"]);
  const [data, setData] = useState<any>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [selectedChild, setSelectedChild] = useState("");
  const [tab, setTab] = useState<ChildTab>("progress");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [children, crs, ex] = await Promise.all([
        api<any>("/parents/children", { method: "POST", body: {} }),
        api<any>("/courses").catch(() => ({ courses: [] })),
        api<any>("/exams").catch(() => ({ exams: [] })),
      ]);
      setData(children);
      setCourses(crs.courses || []);
      setExams(ex.exams || []);
      const first = (children.children || [])[0];
      if (first) setSelectedChild((prev) => prev || String(first._id));
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const children: any[] = data?.children || [];
  const enrollments: any[] = data?.enrollments || [];
  const attempts: any[] = data?.attempts || [];
  const invoices: any[] = data?.invoices || [];

  const child = useMemo(
    () => children.find((c) => String(c._id) === selectedChild) || null,
    [children, selectedChild]
  );

  const childEnrollments = useMemo(
    () => enrollments.filter((e) => String(e.studentId) === String(selectedChild)),
    [enrollments, selectedChild]
  );
  const childAttempts = useMemo(
    () => attempts
      .filter((a) => String(a.studentId) === String(selectedChild))
      .sort((a, b) => new Date(b.submittedAt || b.startedAt || 0).getTime() - new Date(a.submittedAt || a.startedAt || 0).getTime()),
    [attempts, selectedChild]
  );
  const childInvoices = useMemo(
    () => invoices
      .filter((i) => String(i.studentId) === String(selectedChild))
      .sort((a, b) => new Date(b.createdAt || b.issuedAt || 0).getTime() - new Date(a.createdAt || a.issuedAt || 0).getTime()),
    [invoices, selectedChild]
  );

  const submittedAttempts = attempts.filter((a) => a.submittedAt && Number(a.maxScore) > 0);
  const avgScore = submittedAttempts.length
    ? Math.round(
        submittedAttempts.reduce((n, a) => n + (Number(a.score || 0) / Number(a.maxScore || 1)) * 100, 0) /
          submittedAttempts.length
      )
    : 0;
  const activeEnrollments = enrollments.filter((e) => e.paid === true || (e.paidTotal ?? 0) > 0);
  const openInvoices = invoices.filter((i) => i.status !== "paid");
  const outstanding = openInvoices.reduce((n, i) => n + Number(i.amount || 0), 0);

  const courseTitle = (id: any) =>
    courses.find((c: any) => String(c._id) === String(id))?.title || "كورس";
  const examTitle = (id: any) =>
    exams.find((e: any) => String(e._id) === String(id))?.title || "امتحان";

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel="ولي الأمر">{null}</Guard>;
  }
  if (loading) return <Loading text="بجيب بيانات الأبناء…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  if (children.length === 0) {
    return (
      <div className="stack">
        <PageHeader
          title="بوابة ولي الأمر"
          subtitle="تابع تقدم أبنائك ودرجاتهم ومدفوعاتهم من مكان واحد."
          actions={<Button variant="ghost" onClick={load}>تحديث</Button>}
        />
        <EmptyState
          title="مفيش أبناء مربوطين بحسابك لسه"
          action={<Link href="/me/" className="btn btn-primary btn-sm">الملف الشخصي</Link>}
        >
          اطلب من المدرس كود ولي الأمر الخاص بكل طالب، وسجّل بيه حساب ولي أمر تابع لنفس الأكاديمية. لو عندك كود جديد، سجّل بيه من صفحة الدخول.
        </EmptyState>
      </div>
    );
  }

  const lastSeen = child?.lastSeenAt ? new Date(child.lastSeenAt) : null;
  const lastSeenDays = lastSeen ? Math.floor((Date.now() - lastSeen.getTime()) / DAY) : null;
  const recentAttempts = childAttempts.filter((a) => {
    const t = new Date(a.submittedAt || a.startedAt || 0).getTime();
    return t && Date.now() - t < 7 * DAY;
  });
  const paidInvoices = childInvoices.filter((i) => i.status === "paid");
  const paidTotal = paidInvoices.reduce((n, i) => n + Number(i.amount || 0), 0);
  const childOutstanding = childInvoices
    .filter((i) => i.status !== "paid")
    .reduce((n, i) => n + Number(i.amount || 0), 0);

  return (
    <div className="stack">
      <PageHeader
        title={`أهلاً${auth?.name ? `، ${auth.name}` : ""}`}
        subtitle={`${auth?.tenantName || "أكاديمية"} · متابعة ${num(children.length)} ${children.length === 1 ? "طالب" : "طلاب"}`}
        actions={<Button variant="ghost" onClick={load}>تحديث</Button>}
      />

      <div className="stat-grid">
        <Stat label="عدد الأبناء" value={num(children.length)} hint="مربوطين بحسابك" accent />
        <Stat label="الاشتراكات النشطة" value={num(activeEnrollments.length)} hint={`${num(enrollments.length)} إجمالي الاشتراكات`} />
        <Stat label="متوسط الدرجات" value={percent(avgScore)} hint={`${num(submittedAttempts.length)} امتحان مسلّم`} />
        <Stat label="مستحق غير مدفوع" value={`${money(outstanding)} ج.م`} hint={`${num(openInvoices.length)} فاتورة مفتوحة`} />
      </div>

      <Card>
        <div className="row-between" style={{ marginBottom: ".7rem" }}>
          <h2 className="section-title">اختار الطالب</h2>
          <span className="tiny muted">اضغط على الابن لعرض تفاصيله</span>
        </div>
        <div className="row">
          {children.map((c) => {
            const active = String(c._id) === selectedChild;
            return (
              <button
                key={String(c._id)}
                type="button"
                className={`choice ${active ? "selected" : ""}`}
                style={{ padding: ".55rem .9rem", borderRadius: 999, cursor: "pointer", background: active ? "var(--brand-soft)" : "var(--surface)" }}
                onClick={() => { setSelectedChild(String(c._id)); setTab("progress"); }}
              >
                <span className="avatar" style={{ width: 28, height: 28, fontSize: ".8rem" }}>{c.name?.charAt(0) || "ط"}</span>
                <span className="bold small">{c.name || "طالب"}</span>
                {c.grade && <span className="tiny muted">{c.grade}</span>}
              </button>
            );
          })}
        </div>
      </Card>

      {child && (
        <>
          <Card>
            <div className="row-between" style={{ alignItems: "flex-start" }}>
              <div className="row" style={{ alignItems: "center" }}>
                <span className="avatar avatar-accent" style={{ width: 48, height: 48, fontSize: "1.2rem" }}>{child.name?.charAt(0) || "ط"}</span>
                <div>
                  <h2 className="section-title">{child.name || "طالب"}</h2>
                  <div className="small muted">
                    {child.grade || "بدون صف"} {child.phone ? `· ${child.phone}` : ""}
                  </div>
                </div>
              </div>
              <div className="row">
                <Badge tone="brand">XP {num(child.xp || 0)}</Badge>
                {lastSeenDays === null ? (
                  <Badge>مفيش نشاط مسجل</Badge>
                ) : lastSeenDays <= 1 ? (
                  <Badge tone="ok">نشط</Badge>
                ) : lastSeenDays <= 7 ? (
                  <Badge tone="warn">آخر ظهور من {num(lastSeenDays)} يوم</Badge>
                ) : (
                  <Badge tone="danger">غايب من {num(lastSeenDays)} يوم</Badge>
                )}
              </div>
            </div>
          </Card>

          <Tabs<ChildTab>
            active={tab}
            onChange={setTab}
            tabs={[
              { id: "progress", label: "التقدم والكورسات" },
              { id: "attendance", label: "الحضور والنشاط" },
              { id: "grades", label: "الدرجات" },
              { id: "payments", label: "المدفوعات" },
            ]}
          />

          {tab === "progress" && (
            <Card>
              <div className="row-between" style={{ marginBottom: ".6rem" }}>
                <h2 className="section-title">تقدم {child.name || "الطالب"} في الكورسات</h2>
                <Badge>{num(childEnrollments.length)} اشتراك</Badge>
              </div>
              {childEnrollments.length === 0 ? (
                <EmptyState title="مفيش اشتراكات لسه">
                  أول ما الطالب يشترك في كورس، هتلاقي نسبة التقدم والدروس المكتملة هنا.
                </EmptyState>
              ) : (
                <div className="stack-sm">
                  {childEnrollments.map((enr) => {
                    const paid = enr.paid === true || (enr.paidTotal ?? 0) > 0;
                    const parts: any[] = enr.installments || [];
                    const paidParts = parts.filter((p) => p.status === "paid").length;
                    const nextPart = parts.find((p) => p.status === "due");
                    const progress = Number(enr.progressPct || 0);
                    return (
                      <div key={String(enr._id)} className="card card-flat" style={{ padding: ".9rem" }}>
                        <div className="row-between">
                          <div>
                            <strong>{courseTitle(enr.courseId)}</strong>
                            <div className="tiny muted">
                              {num((enr.completedLessons || []).length)} درس مكتمل
                              {parts.length > 0 && ` · الأقساط: ${num(paidParts)} / ${num(parts.length)}`}
                            </div>
                          </div>
                          <Badge tone={paid ? "ok" : "warn"}>{paid ? "مشترك ومدفوع" : "بانتظار الدفع"}</Badge>
                        </div>
                        <div style={{ margin: ".7rem 0 .4rem" }}>
                          <div className="row-between tiny muted"><span>نسبة التقدم</span><span>{percent(progress)}</span></div>
                          <ProgressBar value={progress} />
                        </div>
                        {parts.length > 0 && (
                          <div className="row tiny muted" style={{ gap: ".5rem" }}>
                            {parts.map((p) => (
                              <Badge key={String(p._id || p.n)} tone={p.status === "paid" ? "ok" : "warn"}>
                                قسط {num(p.n)}: {money(p.amount)} ج — {ENROLLMENT_STATUS_LABEL[p.status] || p.status}
                                {p.dueAt ? ` (${arDate(p.dueAt)})` : ""}
                              </Badge>
                            ))}
                          </div>
                        )}
                        {nextPart && (
                          <div className="small" style={{ marginTop: ".5rem" }}>
                            القسط القادم: <strong>{money(nextPart.amount)} ج.م</strong>
                            {nextPart.dueAt ? ` — مستحق في ${arDate(nextPart.dueAt)}` : ""}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}

          {tab === "attendance" && (
            <div className="stack">
              <Notice tone={lastSeenDays !== null && lastSeenDays > 7 ? "warn" : "ok"}>
                {lastSeenDays === null
                  ? "الطالب لسه مسجّلش دخول على المنصة."
                  : lastSeenDays <= 1
                    ? `آخر ظهور للطالب ${arDateTime(child.lastSeenAt)} — نشط قريبًا.`
                    : `آخر ظهور للطالب ${arDateTime(child.lastSeenAt)} — من ${num(lastSeenDays)} يوم.`}
              </Notice>
              <div className="stat-grid">
                <Stat label="آخر ظهور" value={lastSeen ? arDate(lastSeen) : "—"} hint={lastSeen ? arDateTime(lastSeen) : "مفيش نشاط مسجل"} accent />
                <Stat label="امتحانات آخر ٧ أيام" value={num(recentAttempts.length)} hint="محاولات مسلّمة أو جارية" />
                <Stat label="إجمالي المحاولات" value={num(childAttempts.length)} hint="من بداية الاشتراك" />
                <Stat label="دروس مكتملة" value={num(childEnrollments.reduce((n, e) => n + (e.completedLessons || []).length, 0))} hint="على كل الكورسات" />
              </div>
              <Card>
                <h2 className="card-title">سجل النشاط الأخير</h2>
                <p className="card-sub" style={{ marginBottom: ".6rem" }}>
                  الحضور هنا بيتحسب من آخر ظهور على المنصة ومن تسليم الامتحانات. مفيش سجل حضور يدوي مربوط بحسابك حاليًا.
                </p>
                {childAttempts.length === 0 ? (
                  <EmptyState title="مفيش نشاط مسجل">أول ما الطالب يدخل ويبدأ امتحانات، النشاط هيظهر هنا.</EmptyState>
                ) : (
                  <div className="table-wrap">
                    <table className="table" style={{ minWidth: 460 }}>
                      <thead>
                        <tr><th>النشاط</th><th>التاريخ</th><th>الحالة</th></tr>
                      </thead>
                      <tbody>
                        {childAttempts.slice(0, 10).map((a) => (
                          <tr key={String(a._id)}>
                            <td>{examTitle(a.examId)}</td>
                            <td className="small muted">{arDateTime(a.submittedAt || a.startedAt)}</td>
                            <td>
                              <Badge tone={a.submittedAt ? "ok" : "warn"}>{a.submittedAt ? "امتحان مسلّم" : "امتحان جاري"}</Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          )}

          {tab === "grades" && (
            <Card>
              <div className="row-between" style={{ marginBottom: ".6rem" }}>
                <h2 className="section-title">درجات {child.name || "الطالب"}</h2>
                <Badge>{num(childAttempts.filter((a) => a.submittedAt).length)} امتحان</Badge>
              </div>
              {childAttempts.length === 0 ? (
                <EmptyState title="مفيش درجات لسه">أول ما الطالب يسلّم امتحان، الدرجة هتظهر هنا.</EmptyState>
              ) : (
                <div className="table-wrap">
                  <table className="table" style={{ minWidth: 520 }}>
                    <thead>
                      <tr><th>الامتحان</th><th>التاريخ</th><th>الدرجة</th><th>النسبة</th><th>ملاحظات</th></tr>
                    </thead>
                    <tbody>
                      {childAttempts.map((a) => {
                        const pct = Number(a.maxScore) > 0 ? Math.round((Number(a.score || 0) / Number(a.maxScore)) * 100) : 0;
                        return (
                          <tr key={String(a._id)}>
                            <td>{examTitle(a.examId)}</td>
                            <td className="small muted">{arDate(a.submittedAt || a.startedAt)}</td>
                            <td className="tabular bold">{a.submittedAt ? `${num(a.score || 0)} / ${num(a.maxScore || 0)}` : "—"}</td>
                            <td>
                              {a.submittedAt ? <Badge tone={pct >= 50 ? "ok" : "warn"}>{percent(pct)}</Badge> : <Badge>لم يسلّم</Badge>}
                            </td>
                            <td className="tiny muted">
                              {a.late ? "تسليم متأخر" : ""}
                              {a.tabSwitches ? ` · تبديل تبويب ${num(a.tabSwitches)}` : ""}
                              {!a.late && !a.tabSwitches ? "—" : ""}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {tab === "payments" && (
            <div className="stack">
              <div className="stat-grid">
                <Stat label="إجمالي المدفوع" value={`${money(paidTotal)} ج.م`} hint={`${num(paidInvoices.length)} فاتورة مدفوعة`} accent />
                <Stat label="المتبقي" value={`${money(childOutstanding)} ج.م`} hint={`${num(childInvoices.filter((i) => i.status !== "paid").length)} فاتورة مفتوحة`} />
                <Stat label="عدد الفواتير" value={num(childInvoices.length)} hint="كل الفواتير المسجلة" />
                <Stat label="اشتراكات نشطة" value={num(childEnrollments.filter((e) => e.paid === true || (e.paidTotal ?? 0) > 0).length)} hint="كورسات مفتوحة" />
              </div>
              <Card>
                <div className="row-between" style={{ marginBottom: ".6rem" }}>
                  <h2 className="section-title">فواتير {child.name || "الطالب"}</h2>
                  {childOutstanding > 0 && <Badge tone="warn">متبقي {money(childOutstanding)} ج.م</Badge>}
                </div>
                {childInvoices.length === 0 ? (
                  <EmptyState title="مفيش فواتير لسه">أول ما الطالب يشترك في كورس، الفواتير هتظهر هنا.</EmptyState>
                ) : (
                  <div className="table-wrap">
                    <table className="table" style={{ minWidth: 460 }}>
                      <thead>
                        <tr><th>التاريخ</th><th>البيان</th><th>المبلغ</th><th>الحالة</th></tr>
                      </thead>
                      <tbody>
                        {childInvoices.map((inv) => (
                          <tr key={String(inv._id)}>
                            <td className="small muted">{arDate(inv.createdAt || inv.issuedAt)}</td>
                            <td>{inv.title || "اشتراك كورس"}</td>
                            <td className="tabular bold">{money(inv.amount)} ج.م</td>
                            <td>
                              <Badge tone={inv.status === "paid" ? "ok" : "warn"}>
                                {PAYMENT_STATUS_LABEL[inv.status] || inv.status || "—"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          )}
        </>
      )}

      <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
        <p className="small muted">
          محتاج تشوف حسابك أو تعدّل بياناتك؟ <Link href="/me/" className="bold" style={{ color: "var(--brand)" }}>الملف الشخصي</Link>
        </p>
      </Card>
    </div>
  );
}
