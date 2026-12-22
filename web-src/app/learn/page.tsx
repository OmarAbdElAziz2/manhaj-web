"use client";

import { useT } from "@/lib/i18n/provider";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, PageHeader, ProgressBar } from "@/components/ui";
import { arDateTime, num } from "@/lib/format";
import { Course, lessonsOf, priceLabel, sortByOrder } from "@/lib/course";

type Any = any;

function firstLessonId(course: Any): string {
  const lessons = (course?.lessons || []) as Any[];
  if (!lessons.length) return "";
  const sorted = [...lessons].sort((a, b) => (a.order || 0) - (b.order || 0));
  return String(sorted[0]?._id || "");
}

export default function LearnHome() {
  const { t } = useT();
  const { auth, ready } = useRequireAuth(["student"]);
  const [data, setData] = useState<{ courses: Course[]; enrollments: Any[]; meetings: Any[]; assignments: Any }>({
    courses: [], enrollments: [], meetings: [], assignments: null,
  });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [invite, setInvite] = useState<any>(null);

  useEffect(() => {
    if (!ready || !auth) return;
    (async () => {
      const get = async (p: string) => { try { return await api<Any>(p); } catch { return null; } };
      const [c, m, a, inv] = await Promise.all([get("/courses"), get("/meetings"), get("/assignments"), get("/parents/invite")]);
      setInvite(inv);
      setData({
        courses: c?.courses || [],
        enrollments: c?.enrollments || [],
        meetings: m?.meetings || [],
        assignments: a || null,
      });
      setLoading(false);
    })();
  }, [ready, auth]);

  const enrolled = useMemo(() => {
    return data.enrollments
      .map((e) => ({ enrollment: e, course: data.courses.find((c) => String(c._id) === String(e.courseId)) }))
      .filter((x) => x.course);
  }, [data]);

  const available = data.courses.filter(
    (c) => !data.enrollments.some((e) => String(e.courseId) === String(c._id))
  );

  const nextLesson = (course: Course, e: Any) => {
    const done: string[] = (e.completedLessons || []).map(String);
    return sortByOrder(course.lessons).find((l) => !done.includes(String(l._id)));
  };

  const upcoming = data.meetings.filter((m: Any) => m.status !== "ended").slice(0, 3);
  const pendingAssignments = (data.assignments?.assignments || []).filter(
    (a: Any) => !(data.assignments?.submissions || []).some((s: Any) => String(s.assignmentId) === String(a._id))
  );

  if (!ready || loading) return <Loading />;

  return (
    <div className="stack">
      <PageHeader
        title={`مساحتي${auth?.name ? " — " + auth.name : ""}`}
        subtitle={t("learn.sub")}
        actions={<>
          <Link className="btn btn-ghost btn-sm" href="/learn/ask">اسأل المعلم</Link>
          <Link className="btn btn-primary btn-sm" href="/learn/meetings">حصصي</Link>
        </>}
      />
      {err && <ErrorBox message={err} />}

      <div className="kpi-grid">
        <div className="kpi brand">
          <span className="k-label">كورساتي</span>
          <span className="k-value tabular">{num(enrolled.length)}</span>
          <span className="k-hint">{available.length} كورس متاح للاشتراك</span>
        </div>
        <div className="kpi">
          <span className="k-label">واجبات مستنية</span>
          <span className="k-value tabular">{num(pendingAssignments.length)}</span>
          <span className="k-hint">{data.assignments?.assignments?.length || 0} إجمالي</span>
        </div>
        <div className="kpi">
          <span className="k-label">حصص قادمة</span>
          <span className="k-value tabular">{num(upcoming.length)}</span>
          <span className="k-hint">{upcoming[0] ? arDateTime(upcoming[0].startsAt) : t("learn.noMeeting")}</span>
        </div>
        <div className="kpi">
          <span className="k-label">متوسط التقدم</span>
          <span className="k-value tabular">
            {enrolled.length ? `${Math.round(enrolled.reduce((n, x) => n + (x.enrollment.progressPct || 0), 0) / enrolled.length)}٪` : "—"}
          </span>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <Card>
            <h2 className="card-title">كمّل من حيث ما وقفت</h2>
            {enrolled.length === 0 ? (
              <EmptyState title={t("learn.emptyCourses")} action={<Link className="btn btn-primary btn-sm" href={`/s/?t=${auth?.tenantSlug || ""}`}>اتفرج على كورسات الأكاديمية</Link>}>
                اختار كورس من متجر الأكاديمية واشترك.
              </EmptyState>
            ) : (
              <div className="stack">
                {enrolled.map(({ course, enrollment }) => {
                  const nl = nextLesson(course, enrollment);
                  const refunded = !!enrollment.refunded || !!enrollment.refundedAt;
                  const paid = !refunded && (enrollment.paid === true || (enrollment.paidTotal ?? 0) > 0);
                  return (
                    <div className="list-item" key={course._id}>
                      <div style={{ flex: 1 }}>
                        <strong className="small">{course.title}</strong>
                        <div style={{ margin: ".35rem 0" }}><ProgressBar value={paid ? enrollment.progressPct || 0 : 0} /></div>
                        <div className="tiny muted">
                          {refunded
                            ? t("learn.refunded")
                            : paid
                              ? `${Math.round(enrollment.progressPct || 0)}٪ خلصت`
                              : t("learn.pendingNote")}
                        </div>
                      </div>
                      {refunded ? (
                        <Link className="btn btn-primary btn-sm" href={`/s/?t=${auth?.tenantSlug || ""}#courses`}>اشترك تاني</Link>
                      ) : !paid ? (
                        <Badge tone="warn">بانتظار تأكيد الدفع</Badge>
                      ) : nl ? (
                        <Link className="btn btn-primary btn-sm" href={`/learn/lesson/?id=${nl._id}`}>كمّل: {nl.title}</Link>
                      ) : Math.round(enrollment.progressPct || 0) >= 100 ? (
                        <Badge tone="ok">خلصت الكورس</Badge>
                      ) : (
                        <Link className="btn btn-ghost btn-sm" href={`/learn/lesson/?id=${firstLessonId(course)}`}>ابدأ من أول درس</Link>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card>
            <div className="row-between">
              <h2 className="card-title">كورسات متاحة</h2>
              <Link className="tiny" style={{ color: "var(--brand)" }} href={`/s/?t=${auth?.tenantSlug || ""}`}>المتجر</Link>
            </div>
            {available.length === 0 ? (
              <p className="muted small">مفيش كورسات تانية منشورة دلوقتي.</p>
            ) : (
              <div className="meet-grid">
                {available.map((c) => (
                  <div className="meet-card" key={c._id}>
                    <strong>{c.title}</strong>
                    <div className="tiny muted">{c.lessons?.length || 0} درس • {priceLabel(c)}</div>
                    <Link className="btn btn-soft btn-sm" href={`/course/?id=${c._id}`}>التفاصيل والاشتراك</Link>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="stack">
          <Card>
            <h2 className="card-title">حصص قادمة</h2>
            {upcoming.length === 0 ? (
              <p className="muted small">مفيش حصص مجدولة.</p>
            ) : (
              <div className="stack-sm">
                {upcoming.map((m: Any) => (
                  <div className="list-item" key={m._id}>
                    <div>
                      <div className="small bold">{m.title}</div>
                      <div className="tiny muted">{arDateTime(m.startsAt)}</div>
                    </div>
                    <Link className="btn btn-primary btn-sm" href={`/meet/?id=${m._id}`}>ادخل</Link>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="row-between">
              <h2 className="card-title">واجبات</h2>
              <Link className="tiny" style={{ color: "var(--brand)" }} href="/learn/assignments">الكل</Link>
            </div>
            {pendingAssignments.length === 0 ? (
              <p className="muted small">مفيش واجب مستني منك.</p>
            ) : (
              <div className="stack-sm">
                {pendingAssignments.slice(0, 3).map((a: Any) => (
                  <div className="list-item" key={a._id}>
                    <div>
                      <div className="small bold">{a.title}</div>
                      <div className="tiny muted">{a.dueAt ? `تسليم قبل ${arDateTime(a.dueAt)}` : "بلا موعد"}</div>
                    </div>
                    <Link className="btn btn-ghost btn-sm" href="/learn/assignments">سلّم</Link>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {invite?.code && (
            <Card>
              <h2 className="card-title">اربط ولي أمرك</h2>
              <p className="muted small">ابعت الكود ده لولي أمرك — بيعمل بيه حساب ولي أمر ويشوف تقدمك ودرجاتك.</p>
              <div className="code-big" dir="ltr" style={{ margin: ".5rem 0" }}>{invite.code}</div>
              <Button size="sm" variant="ghost" onClick={() => navigator.clipboard?.writeText(invite.code)}>انسخ الكود</Button>
            </Card>
          )}

          <Card>
            <h2 className="card-title">محتاج مساعدة؟</h2>
            <p className="muted small">اسأل المساعد من محتوى الدرس، ولو مش لاقي إجابة بيتبعت للمدرس.</p>
            <Link className="btn btn-primary btn-sm" href="/learn/ask">اسأل المعلم</Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
