"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { money, num } from "@/lib/format";
import { Badge, Card, EmptyState, ErrorBox, Loading, PageHeader, ProgressBar, Stat } from "@/components/ui";

export default function LearnHome() {
  const { auth, ready, authed } = useRequireAuth(["student"]);
  const [courses, setCourses] = useState<any[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, p, e] = await Promise.allSettled([api<any>("/courses"), api<any>("/profile"), api<any>("/exams")]);
      if (c.status !== "fulfilled") throw c.reason;
      setCourses(c.value.courses || []);
      setEnrollments(c.value.enrollments || []);
      if (p.status === "fulfilled") setProfile(p.value);
      if (e.status === "fulfilled") setExams((e.value.exams || []).filter((x: any) => x.published));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const rows = useMemo(() => {
    return enrollments.map((enr: any) => {
      const course = courses.find((c: any) => String(c._id) === String(enr.courseId));
      return { enr, course };
    }).filter((r: any) => r.course);
  }, [courses, enrollments]);

  const activeEnrollments = rows.filter((r: any) => r.enr.paid === true || (r.enr.paidTotal ?? 0) > 0);
  const allExams = exams;
  const prof = profile?.profile;

  if (!ready || !authed) return <Loading />;
  if (loading) return <Loading text="بجيب كورساتك…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  return (
    <div className="stack">
      <PageHeader
        title={`أهلاً بيك${prof?.name ? `، ${prof.name}` : ""}`}
        subtitle="مساحة الطالب — كورساتك، تقدمك، وامتحاناتك"
        actions={
          <>
            {auth?.tenantSlug && <Link href={`/s/${auth.tenantSlug}/`} className="btn btn-ghost">المتجر</Link>}
            <Link href="/me/" className="btn btn-primary">حسابي وكورساتي</Link>
          </>
        }
      />

      <div className="stat-grid">
        <Stat label="نقاط XP" value={num(prof?.xp || 0)} hint={`المستوى ${prof?.level || 1}`} accent />
        <Stat label="متوسط الدرجات" value={`${num(prof?.avgScore || 0)}%`} hint={`${profile?.attempts?.length || 0} محاولة`} />
        <Stat label="كورساتي المفتوحة" value={num(activeEnrollments.length)} hint={`${rows.length} اشتراك مسجّل`} />
        <Stat label="امتحانات متاحة" value={num(allExams.length)} hint="تصحيح آلي على السيرفر" />
      </div>

      <div className="grid-2">
        <div className="stack">
          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">كورساتي</h2>
              <span className="tiny muted">{rows.length} اشتراك</span>
            </div>
            {rows.length === 0 ? (
              <EmptyState
                title="مفيش كورسات مسجّلة لسه"
                action={auth?.tenantSlug ? <Link href={`/s/${auth.tenantSlug}/`} className="btn btn-primary btn-sm">روح للمتجر</Link> : <Link href="/me/" className="btn btn-primary btn-sm">استكشف الكورسات</Link>}
              >
                سجّل في كورس من متجر الأكاديمية، وبعد الدفع هتلاقي دروسك هنا.
              </EmptyState>
            ) : (
              <div className="stack-sm">
                {rows.map(({ enr, course }: any) => {
                  const paid = enr.paid === true || (enr.paidTotal ?? 0) > 0;
                  const lessons = (course.lessons || []).filter((l: any) => l.published);
                  const nextLesson = lessons.find((l: any) => !(enr.completedLessons || []).map(String).includes(String(l._id))) || lessons[0];
                  const progress = enr.progressPct ?? 0;
                  return (
                    <div key={String(enr._id)} className="card card-flat" style={{ padding: ".9rem" }}>
                      <div className="row-between">
                        <div>
                          <strong>{course.title}</strong>
                          <div className="tiny muted">
                            {lessons.length} درس · <span className="tabular">{money(course.price)} ج</span>
                          </div>
                        </div>
                        <Badge tone={paid ? "ok" : "warn"}>{paid ? "مشترك ومدفوع" : "بانتظار الدفع"}</Badge>
                      </div>
                      <div style={{ margin: ".7rem 0 .4rem" }}>
                        <div className="row-between tiny muted"><span>التقدم</span><span>{progress}%</span></div>
                        <ProgressBar value={progress} />
                      </div>
                      <div className="row">
                        {paid && nextLesson ? (
                          <Link href={`/learn/lesson/?id=${nextLesson._id}`} className="btn btn-primary btn-sm">كمّل الدرس</Link>
                        ) : !paid ? (
                          <Link href={`/me/?course=${course._id}`} className="btn btn-primary btn-sm">أكمل الدفع</Link>
                        ) : (
                          <span className="tiny muted">مفيش دروس منشورة لسه</span>
                        )}
                        {paid && (
                          <Link href={`/learn/exam/?course=${course._id}`} className="btn btn-ghost btn-sm">امتحانات الكورس</Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className="stack">
          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">امتحانات متاحة</h2>
              <Link href="/learn/exam/" className="small bold" style={{ color: "var(--brand)" }}>الكل</Link>
            </div>
            {allExams.length === 0 ? (
              <EmptyState title="مفيش امتحانات منشورة لسه">
                أول ما المدرس ينشر امتحان، هيظهر هنا جاهز تبدأه.
              </EmptyState>
            ) : (
              <div>
                {allExams.slice(0, 6).map((ex: any) => {
                  const c = courses.find((x: any) => String(x._id) === String(ex.courseId));
                  return (
                    <div key={ex._id} className="list-item">
                      <div>
                        <div className="bold small">{ex.title}</div>
                        <div className="tiny muted">
                          {c?.title || "كورس"} · {ex.durationMin || 20} دقيقة · {(ex.questions || []).length} سؤال
                        </div>
                      </div>
                      <Link href={`/learn/exam/?id=${ex._id}`} className="btn btn-soft btn-sm">ابدأ</Link>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="section-title" style={{ marginBottom: ".6rem" }}>لوحة الترتيب</h2>
            <div className="list-item">
              <div className="row">
                <span className="avatar">{prof?.name?.charAt(0) || auth?.name?.charAt(0) || "ط"}</span>
                <div>
                  <div className="bold small">{prof?.name || auth?.name || "أنت"} <Badge tone="brand">أنت</Badge></div>
                  <div className="tiny muted">مستوى {prof?.level || 1}</div>
                </div>
              </div>
              <strong className="tabular">{num(prof?.xp || 0)}</strong>
            </div>
            <p className="tiny muted" style={{ marginTop: ".5rem" }}>اجمع نقاط من الامتحانات والمسابقات عشان تطلع في الترتيب.</p>
            <Link href="/contests/" className="btn btn-ghost btn-sm" style={{ marginTop: ".5rem" }}>المسابقات المفتوحة</Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
