"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader } from "@/components/ui";

function ExamBuilderInner() {
  const params = useSearchParams();
  const id = params.get("id") || "";
  const { ready, authed } = useRequireAuth(["teacher"]);
  const [exams, setExams] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [preview, setPreview] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [e, c] = await Promise.all([api<any>("/exams"), api<any>("/courses")]);
      setExams(e.exams || []);
      setAttempts(e.attempts || []);
      setCourses(c.courses || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const exam = exams.find((x) => String(x._id) === String(id));
  const course = exam ? courses.find((c) => String(c._id) === String(exam.courseId)) : null;
  const exAttempts = exam ? attempts.filter((a) => String(a.examId) === String(exam._id)) : [];

  const publish = async (newVersion = false) => {
    if (!exam) return;
    setNotice(null);
    try {
      await api(`/exams/${exam._id}/publish`, { method: "POST", body: newVersion ? { newVersion: true } : {} });
      setNotice({ tone: "ok", text: newVersion ? "نسخة جديدة اتنشرت." : "الامتحان اتنشر." });
      await load();
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    }
  };

  if (!ready || !authed) return <Loading />;
  if (!id) {
    return <EmptyState title="اختار امتحان" action={<Link href="/dashboard/exams/" className="btn btn-primary">رجوع للامتحانات</Link>} />;
  }
  if (loading) return <Loading text="بجيب الامتحان…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;
  if (!exam) {
    return (
      <div className="stack">
        <ErrorBox message="الامتحان غير موجود." />
        <div><Link href="/dashboard/exams/" className="btn btn-ghost">ارجع للامتحانات</Link></div>
      </div>
    );
  }

  const questions: any[] = exam.questions || [];
  const totalPoints = questions.reduce((n, q) => n + (q.points || 1), 0);
  const avg = exAttempts.length
    ? Math.round(exAttempts.reduce((n, a) => n + (a.maxScore ? (a.score / a.maxScore) * 100 : 0), 0) / exAttempts.length)
    : 0;

  return (
    <div className="stack">
      <PageHeader
        title={exam.title}
        subtitle={`${course?.title || "بدون كورس"} · ${exam.scope === "lesson" ? "درس" : exam.scope === "unit" ? "وحدة" : "باب"} · ${exam.durationMin || 20} دقيقة`}
        actions={
          <>
            <Link href="/dashboard/exams/" className="btn btn-ghost btn-sm">رجوع</Link>
            <Button variant="soft" size="sm" onClick={() => setPreview((v) => !v)}>{preview ? "إخفاء المعاينة" : "معاينة كطالب"}</Button>
            {!exam.published && <Button size="sm" onClick={() => publish(false)}>نشر</Button>}
            {exam.published && <Button size="sm" variant="ghost" onClick={() => publish(true)}>نسخة جديدة</Button>}
          </>
        }
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="stat-grid">
        <div className="stat-card"><div className="label">الحالة</div><div className="value" style={{ fontSize: "1.25rem" }}>{exam.published ? "منشور" : "مسودة"}</div><div className="hint">نسخة {exam.version || 1}</div></div>
        <div className="stat-card"><div className="label">الأسئلة</div><div className="value tabular">{questions.length}</div><div className="hint">الدرجة الكلية {totalPoints}</div></div>
        <div className="stat-card"><div className="label">التسليمات</div><div className="value tabular">{num(exAttempts.length)}</div><div className="hint">من الطلاب</div></div>
        <div className="stat-card"><div className="label">المتوسط</div><div className="value tabular">{avg}%</div><div className="hint">على التسليمات</div></div>
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card>
          <div className="row-between" style={{ marginBottom: ".7rem" }}>
            <h2 className="section-title">الأسئلة</h2>
            <div className="row">
              <Badge tone={exam.shuffle ? "accent" : "default"}>{exam.shuffle ? "ترتيب عشوائي" : "ترتيب ثابت"}</Badge>
              <Badge tone={exam.tabSwitchBlock ? "brand" : "default"}>{exam.tabSwitchBlock ? "رصد التبويب" : "بدون رصد"}</Badge>
            </div>
          </div>
          {questions.length === 0 ? (
            <EmptyState title="الامتحان فاضي">الامتحان ده اتعمل من غير أسئلة. اعمل امتحان جديد بأسئلة من صفحة الامتحانات.</EmptyState>
          ) : (
            <div>
              {questions.map((q, i) => (
                <div key={i} className="exam-question">
                  <div className="row-between">
                    <strong className="small">سؤال {i + 1} · {q.text}</strong>
                    <Badge>{q.type === "mcq" ? "اختيار متعدد" : q.type === "tf" ? "صح/خطأ" : "مقالي"} · {q.points || 1} درجة</Badge>
                  </div>
                  {q.type !== "essay" && (
                    <div className="stack-sm" style={{ marginTop: ".5rem" }}>
                      {(q.choices || []).map((c: any, ci: number) => (
                        <div key={ci} className={`choice ${Number(q.answer) === ci ? "selected" : ""}`} style={{ cursor: "default", marginTop: 0 }}>
                          <span className="small">{c}</span>
                          {Number(q.answer) === ci && <Badge tone="ok">صح</Badge>}
                        </div>
                      ))}
                    </div>
                  )}
                  {q.type === "essay" && <p className="tiny muted" style={{ marginTop: ".4rem" }}>سؤال مقالي — بيتصحح يدويًا بعد التسليم.</p>}
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="stack">
          {preview && (
            <Card>
              <div className="row-between" style={{ marginBottom: ".5rem" }}>
                <h2 className="section-title">شكل الامتحان للطالب</h2>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreview(false)}>إغلاق</button>
              </div>
              <div className="stack-sm">
                {questions.map((q, i) => (
                  <div key={i} className="card card-flat" style={{ padding: ".7rem" }}>
                    <div className="small bold">{i + 1}. {q.text}</div>
                    {q.type === "essay" ? (
                      <textarea className="field" style={{ marginTop: ".4rem" }} placeholder="إجابة الطالب..." readOnly />
                    ) : (
                      (q.type === "tf" ? ["صح", "خطأ"] : q.choices || []).map((c: any, ci: number) => (
                        <div key={ci} className="choice"><input type="radio" disabled name={`preview-${i}`} /> <span className="small">{c}</span></div>
                      ))
                    )}
                  </div>
                ))}
                <Button disabled>تسليم الامتحان</Button>
              </div>
            </Card>
          )}

          <Card>
            <h2 className="section-title" style={{ marginBottom: ".6rem" }}>آخر التسليمات</h2>
            {exAttempts.length === 0 ? (
              <p className="small muted">مفيش تسليمات لسه.</p>
            ) : (
              exAttempts.slice(0, 8).map((a: any) => (
                <div key={a._id} className="list-item">
                  <div>
                    <div className="small bold tabular">{a.score ?? 0} / {a.maxScore ?? 0}</div>
                    <div className="tiny muted">{arDateTimeSafe(a.submittedAt || a.startedAt)} · {a.status}</div>
                  </div>
                  <Badge tone={a.late ? "warn" : a.status === "graded" ? "ok" : "default"}>
                    {a.late ? "متأخر" : a.status === "graded" ? "مصحح" : a.status === "pending_review" ? "مراجعة" : "جاري"}
                  </Badge>
                </div>
              ))
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function arDateTimeSafe(v: any) {
  return arDate(v);
}

export default function ExamBuilderPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ExamBuilderInner />
    </Suspense>
  );
}
