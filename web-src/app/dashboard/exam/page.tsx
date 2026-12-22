"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

function ExamBuilderInner() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
      setNotice({ tone: "ok", text: newVersion ? L("نسخة جديدة اتنشرت.", "A new version was published.") : L("الامتحان اتنشر.", "The exam was published.") });
      await load();
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    }
  };

  if (!ready || !authed) return <Loading />;
  if (!id) {
    return <EmptyState title={L("اختار امتحان", "Pick an exam")} action={<Link href="/dashboard/exams/" className="btn btn-primary">{L("رجوع للامتحانات", "Back to the exams")}</Link>} />;
  }
  if (loading) return <Loading text={L("بجيب الامتحان…", "Loading the exam…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;
  if (!exam) {
    return (
      <div className="stack">
        <ErrorBox message={L("الامتحان غير موجود.", "The exam doesn't exist.")} />
        <div><Link href="/dashboard/exams/" className="btn btn-ghost">{L("ارجع للامتحانات", "Back to the exams")}</Link></div>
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
        subtitle={`${course?.title || L("بدون كورس", "no course")} · ${exam.scope === "lesson" ? L("درس", "lesson") : exam.scope === "unit" ? L("وحدة", "unit") : L("باب", "chapter")} · ${exam.durationMin || 20} ${L("دقيقة", "min")}`}
        actions={
          <>
            <Link href="/dashboard/exams/" className="btn btn-ghost btn-sm">{L("رجوع", "Back")}</Link>
            <Button variant="soft" size="sm" onClick={() => setPreview((v) => !v)}>{preview ? L("إخفاء المعاينة", "Hide the preview") : L("معاينة كطالب", "Preview as a student")}</Button>
            {!exam.published && <Button size="sm" onClick={() => publish(false)}>{L("نشر", "Publish")}</Button>}
            {exam.published && <Button size="sm" variant="ghost" onClick={() => publish(true)}>{L("نسخة جديدة", "New version")}</Button>}
          </>
        }
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="stat-grid">
        <div className="stat-card"><div className="label">{L("الحالة", "Status")}</div><div className="value" style={{ fontSize: "1.25rem" }}>{exam.published ? L("منشور", "Published") : L("مسودة", "Draft")}</div><div className="hint">{L("نسخة", "version")} {exam.version || 1}</div></div>
        <div className="stat-card"><div className="label">{L("الأسئلة", "Questions")}</div><div className="value tabular">{questions.length}</div><div className="hint">{L("الدرجة الكلية", "total marks")} {totalPoints}</div></div>
        <div className="stat-card"><div className="label">{L("التسليمات", "Submissions")}</div><div className="value tabular">{num(exAttempts.length)}</div><div className="hint">{L("من الطلاب", "from students")}</div></div>
        <div className="stat-card"><div className="label">{L("المتوسط", "Average")}</div><div className="value tabular">{avg}%</div><div className="hint">{L("على التسليمات", "across submissions")}</div></div>
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card>
          <div className="row-between" style={{ marginBottom: ".7rem" }}>
            <h2 className="section-title">{L("الأسئلة", "Questions")}</h2>
            <div className="row">
              <Badge tone={exam.shuffle ? "accent" : "default"}>{exam.shuffle ? L("ترتيب عشوائي", "Shuffled") : L("ترتيب ثابت", "Fixed order")}</Badge>
              <Badge tone={exam.tabSwitchBlock ? "brand" : "default"}>{exam.tabSwitchBlock ? L("رصد التبويب", "Tab switching tracked") : L("بدون رصد", "Not tracked")}</Badge>
            </div>
          </div>
          {questions.length === 0 ? (
            <EmptyState title={L("الامتحان فاضي", "The exam is empty")}>{L("الامتحان ده اتعمل من غير أسئلة. اعمل امتحان جديد بأسئلة من صفحة الامتحانات.", "This exam was created without questions. Create a new exam with questions from the exams page.")}</EmptyState>
          ) : (
            <div>
              {questions.map((q, i) => (
                <div key={i} className="exam-question">
                  <div className="row-between">
                    <strong className="small">{L("سؤال", "Question")} {i + 1} · {q.text}</strong>
                    <Badge>{q.type === "mcq" ? L("اختيار متعدد", "Multiple choice") : q.type === "tf" ? L("صح/خطأ", "True/false") : L("مقالي", "Essay")} · {q.points || 1} {L("درجة", "marks")}</Badge>
                  </div>
                  {q.type !== "essay" && (
                    <div className="stack-sm" style={{ marginTop: ".5rem" }}>
                      {(q.choices || []).map((c: any, ci: number) => (
                        <div key={ci} className={`choice ${Number(q.answer) === ci ? "selected" : ""}`} style={{ cursor: "default", marginTop: 0 }}>
                          <span className="small">{c}</span>
                          {Number(q.answer) === ci && <Badge tone="ok">{L("صح", "Correct")}</Badge>}
                        </div>
                      ))}
                    </div>
                  )}
                  {q.type === "essay" && <p className="tiny muted" style={{ marginTop: ".4rem" }}>{L("سؤال مقالي — بيتصحح يدويًا بعد التسليم.", "An essay question — marked by hand after submission.")}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="stack">
          {preview && (
            <Card>
              <div className="row-between" style={{ marginBottom: ".5rem" }}>
                <h2 className="section-title">{L("شكل الامتحان للطالب", "The exam as the student sees it")}</h2>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreview(false)}>{L("إغلاق", "Close")}</button>
              </div>
              <div className="stack-sm">
                {questions.map((q, i) => (
                  <div key={i} className="card card-flat" style={{ padding: ".7rem" }}>
                    <div className="small bold">{i + 1}. {q.text}</div>
                    {q.type === "essay" ? (
                      <textarea className="field" style={{ marginTop: ".4rem" }} placeholder={L("إجابة الطالب...", "The student's answer...")} readOnly />
                    ) : (
                      (q.type === "tf" ? [L("صح", "True"), L("خطأ", "False")] : q.choices || []).map((c: any, ci: number) => (
                        <div key={ci} className="choice"><input type="radio" disabled name={`preview-${i}`} /> <span className="small">{c}</span></div>
                      ))
                    )}
                  </div>
                ))}
                <Button disabled>{L("تسليم الامتحان", "Submit the exam")}</Button>
              </div>
            </Card>
          )}

          <Card>
            <h2 className="section-title" style={{ marginBottom: ".6rem" }}>{L("آخر التسليمات", "Latest submissions")}</h2>
            {exAttempts.length === 0 ? (
              <p className="small muted">{L("مفيش تسليمات لسه.", "No submissions yet.")}</p>
            ) : (
              exAttempts.slice(0, 8).map((a: any) => (
                <div key={a._id} className="list-item">
                  <div>
                    <div className="small bold tabular">{a.score ?? 0} / {a.maxScore ?? 0}</div>
                    <div className="tiny muted">{arDateTimeSafe(a.submittedAt || a.startedAt)} · {a.status}</div>
                  </div>
                  <Badge tone={a.late ? "warn" : a.status === "graded" ? "ok" : "default"}>
                    {a.late ? L("متأخر", "Late") : a.status === "graded" ? L("مصحح", "Marked") : a.status === "pending_review" ? L("مراجعة", "In review") : L("جاري", "In progress")}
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
