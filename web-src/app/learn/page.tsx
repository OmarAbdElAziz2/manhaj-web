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
  const { t, locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  // التواريخ في الوضع الإنجليزي بتتكتب إنجليزي، وفي العربي بترجع للفورمات المصري
  const DT = (d: any) => (locale === "ar" ? arDateTime(d) : new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }));
  const { auth, ready } = useRequireAuth(["student"]);
  const [data, setData] = useState<{ courses: Course[]; enrollments: Any[]; meetings: Any[]; assignments: Any }>({
    courses: [], enrollments: [], meetings: [], assignments: null,
  });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [invite, setInvite] = useState<any>(null);
  const [newCodeBusy, setNewCodeBusy] = useState(false);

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
        title={L(`مساحتي${auth?.name ? " — " + auth.name : ""}`, `My space${auth?.name ? " — " + auth.name : ""}`)}
        subtitle={t("learn.sub")}
        actions={<>
          <Link className="btn btn-ghost btn-sm" href="/learn/ask">{L("اسأل المعلم", "Ask the teacher")}</Link>
          <Link className="btn btn-primary btn-sm" href="/learn/meetings">{L("حصصي", "My classes")}</Link>
        </>}
      />
      {err && <ErrorBox message={err} />}

      <div className="kpi-grid">
        <div className="kpi brand">
          <span className="k-label">{L("كورساتي", "My courses")}</span>
          <span className="k-value tabular">{num(enrolled.length)}</span>
          <span className="k-hint">{available.length} {L("كورس متاح للاشتراك", "courses available to join")}</span>
        </div>
        <div className="kpi">
          <span className="k-label">{L("واجبات مستنية", "Assignments waiting")}</span>
          <span className="k-value tabular">{num(pendingAssignments.length)}</span>
          <span className="k-hint">{data.assignments?.assignments?.length || 0} {L("إجمالي", "total")}</span>
        </div>
        <div className="kpi">
          <span className="k-label">{L("حصص قادمة", "Upcoming classes")}</span>
          <span className="k-value tabular">{num(upcoming.length)}</span>
          <span className="k-hint">{upcoming[0] ? DT(upcoming[0].startsAt) : t("learn.noMeeting")}</span>
        </div>
        <div className="kpi">
          <span className="k-label">{L("متوسط التقدم", "Average progress")}</span>
          <span className="k-value tabular">
            {enrolled.length ? `${Math.round(enrolled.reduce((n, x) => n + (x.enrollment.progressPct || 0), 0) / enrolled.length)}${locale === "ar" ? "٪" : "%"}` : "—"}
          </span>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <Card>
            <h2 className="card-title">{L("كمّل من حيث ما وقفت", "Pick up where you stopped")}</h2>
            {enrolled.length === 0 ? (
              <EmptyState title={t("learn.emptyCourses")} action={<Link className="btn btn-primary btn-sm" href={`/s/?t=${auth?.tenantSlug || ""}`}>{L("اتفرج على كورسات الأكاديمية", "Browse the academy courses")}</Link>}>
                {L("اختار كورس من متجر الأكاديمية واشترك.", "Pick a course from the academy store and join.")}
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
                              ? L(`${Math.round(enrollment.progressPct || 0)}٪ خلصت`, `${Math.round(enrollment.progressPct || 0)}% done`)
                              : t("learn.pendingNote")}
                        </div>
                      </div>
                      {refunded ? (
                        <Link className="btn btn-primary btn-sm" href={`/s/?t=${auth?.tenantSlug || ""}#courses`}>{L("اشترك تاني", "Join again")}</Link>
                      ) : !paid ? (
                        <Badge tone="warn">{L("بانتظار تأكيد الدفع", "Waiting for payment confirmation")}</Badge>
                      ) : nl ? (
                        <Link className="btn btn-primary btn-sm" href={`/learn/lesson/?id=${nl._id}`}>{L("كمّل", "Continue")}: {nl.title}</Link>
                      ) : Math.round(enrollment.progressPct || 0) >= 100 ? (
                        <Badge tone="ok">{L("خلصت الكورس", "Course completed")}</Badge>
                      ) : (
                        <Link className="btn btn-ghost btn-sm" href={`/learn/lesson/?id=${firstLessonId(course)}`}>{L("ابدأ من أول درس", "Start from the first lesson")}</Link>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card>
            <div className="row-between">
              <h2 className="card-title">{L("كورسات متاحة", "Available courses")}</h2>
              <Link className="tiny" style={{ color: "var(--brand)" }} href={`/s/?t=${auth?.tenantSlug || ""}`}>{L("المتجر", "Store")}</Link>
            </div>
            {available.length === 0 ? (
              <p className="muted small">{L("مفيش كورسات تانية منشورة دلوقتي.", "No other published courses right now.")}</p>
            ) : (
              <div className="meet-grid">
                {available.map((c) => (
                  <div className="meet-card" key={c._id}>
                    <strong>{c.title}</strong>
                    <div className="tiny muted">{c.lessons?.length || 0} {L("درس", "lessons")} • {priceLabel(c, locale)}</div>
                    <Link className="btn btn-soft btn-sm" href={`/course/?id=${c._id}`}>{L("التفاصيل والاشتراك", "Details & join")}</Link>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="stack">
          <Card>
            <h2 className="card-title">{L("حصص قادمة", "Upcoming classes")}</h2>
            {upcoming.length === 0 ? (
              <p className="muted small">{L("مفيش حصص مجدولة.", "No scheduled classes.")}</p>
            ) : (
              <div className="stack-sm">
                {upcoming.map((m: Any) => (
                  <div className="list-item" key={m._id}>
                    <div>
                      <div className="small bold">{m.title}</div>
                      <div className="tiny muted">{DT(m.startsAt)}</div>
                    </div>
                    <Link className="btn btn-primary btn-sm" href={`/meet/?id=${m._id}`}>{L("ادخل", "Join")}</Link>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="row-between">
              <h2 className="card-title">{L("واجبات", "Assignments")}</h2>
              <Link className="tiny" style={{ color: "var(--brand)" }} href="/learn/assignments">{L("الكل", "All")}</Link>
            </div>
            {pendingAssignments.length === 0 ? (
              <p className="muted small">{L("مفيش واجب مستني منك.", "Nothing waiting on you.")}</p>
            ) : (
              <div className="stack-sm">
                {pendingAssignments.slice(0, 3).map((a: Any) => (
                  <div className="list-item" key={a._id}>
                    <div>
                      <div className="small bold">{a.title}</div>
                      <div className="tiny muted">{a.dueAt ? L(`تسليم قبل ${DT(a.dueAt)}`, `Due ${DT(a.dueAt)}`) : L("بلا موعد", "No deadline")}</div>
                    </div>
                    <Link className="btn btn-ghost btn-sm" href="/learn/assignments">{L("سلّم", "Submit")}</Link>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {invite?.code && (
            <Card>
              <h2 className="card-title">{L("اربط ولي أمرك", "Link your parent")}</h2>
              <p className="muted small">{L("ابعت الكود ده لولي أمرك — بيعمل بيه حساب ولي أمر ويشوف تقدمك ودرجاتك.", "Send this code to your parent — they use it to create a parent account and follow your progress and grades.")}</p>
              <div className="code-big" dir="ltr" style={{ margin: ".5rem 0" }}>{invite.code}</div>
              <Button size="sm" variant="ghost" onClick={() => navigator.clipboard?.writeText(invite.code)}>{L("انسخ الكود", "Copy the code")}</Button>
            </Card>
          )}

          {invite?.linked && !invite?.code && (
            <Card>
              <h2 className="card-title">{L("ربط ولي أمر تاني", "Link another parent")}</h2>
              <p className="muted small">
                {L("الكود القديم اتستخدم ومابقاش شغال. لو عايز تربط ولي أمر تاني (أم أو أب مثلًا)، اعمل كود جديد وابعتهوله.",
                   "The old code was used and no longer works. To link another parent (a mother or a father), create a new code and send it to them.")}
              </p>
              <Button
                size="sm"
                disabled={newCodeBusy}
                onClick={async () => {
                  setNewCodeBusy(true);
                  try {
                    const r = await api<any>("/parents/invite", { method: "POST" });
                    setInvite(r);
                  } catch { /* بيسيب الكارت زي ما هو */ } finally { setNewCodeBusy(false); }
                }}
              >
                {newCodeBusy ? L("بيجهّز…", "Creating…") : L("اعمل كود جديد", "Create a new code")}
              </Button>
            </Card>
          )}

          <Card>
            <h2 className="card-title">{L("محتاج مساعدة؟", "Need help?")}</h2>
            <p className="muted small">{L("اسأل المساعد من محتوى الدرس، ولو مش لاقي إجابة بيتبعت للمدرس.", "Ask the assistant from the lesson content; if it cannot answer, the question goes to your teacher.")}</p>
            <Link className="btn btn-primary btn-sm" href="/learn/ask">{L("اسأل المعلم", "Ask the teacher")}</Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
