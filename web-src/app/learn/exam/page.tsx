"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, go } from "@/lib/api";
import { arDateTime, clockLabel, num, percent } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader, ProgressBar } from "@/components/ui";
import { Guard } from "@/components/Guard";
import { useT } from "@/lib/i18n/provider";

type Runner = {
  examId: string;
  attemptId: string;
  questions: any[];
  deadlineAt: string | null;
  resumed?: boolean;
  tabSwitches: number;
};

function ExamInner() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const params = useSearchParams();
  const examId = params.get("id") || "";
  const courseId = params.get("course") || "";
  const { ready, authed, denied } = useRequireAuth(["student"]);

  const [exams, setExams] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [studentId, setStudentId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  const [runner, setRunner] = useState<Runner | null>(null);
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [warning, setWarning] = useState("");
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "warn"; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const startedRef = useRef("");
  const submittedRef = useRef(false);
  const runnerRef = useRef<Runner | null>(null);
  runnerRef.current = runner;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, profile] = await Promise.all([
        api<any>("/exams", { query: courseId ? { courseId } : undefined }),
        api<any>("/profile").catch(() => null),
      ]);
      setExams((res.exams || []).filter((e: any) => e.published));
      setAttempts(res.attempts || []);
      if (profile?.profile?.id) setStudentId(String(profile.profile.id));
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const startExam = useCallback(async (id: string) => {
    if (!id || startedRef.current === id) return;
    startedRef.current = id;
    setStarting(true);
    setNotice(null);
    setResult(null);
    setAnswers({});
    setWarning("");
    submittedRef.current = false;
    try {
      const res = await api<any>(`/exams/${id}/start`, { method: "POST", body: {} });
      setRunner({
        examId: id,
        attemptId: String(res.attemptId),
        questions: res.questions || [],
        deadlineAt: res.deadlineAt || null,
        resumed: !!res.resumed,
        tabSwitches: 0,
      });
      setNow(Date.now());
      if (res.resumed) setNotice({ tone: "warn", text: L("فيه محاولة مفتوحة قبل كده — كمّل من نفس المكان. الوقت محسوب من السيرفر.", "There's an open attempt already — continue where you left off. The time is counted on the server.") });
    } catch (e) {
      startedRef.current = "";
      setNotice({ tone: "error", text: errorMessage(e) });
      setError(e);
    } finally {
      setStarting(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed && examId) startExam(examId);
  }, [ready, authed, examId, startExam]);

  const submit = useCallback(async () => {
    const current = runnerRef.current;
    if (!current || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setNotice(null);
    try {
      const payload = current.questions
        .map((q, i) => ({ qIndex: i, value: answers[i] }))
        .filter((a) => a.value !== undefined && a.value !== null && a.value !== "");
      const res = await api<any>(`/exams/${current.examId}/submit`, {
        method: "POST",
        body: { answers: payload },
      });
      setResult(res);
      setRunner(null);
      await load();
    } catch (e) {
      submittedRef.current = false;
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  }, [answers, load]);

  useEffect(() => {
    if (!runner) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [runner]);

  const remaining = runner?.deadlineAt
    ? Math.max(0, Math.floor((new Date(runner.deadlineAt).getTime() - now) / 1000))
    : null;

  useEffect(() => {
    if (runner && remaining === 0 && !submitting && !submittedRef.current) {
      setNotice({ tone: "warn", text: L("الوقت خلص — بنسلّم إجاباتك تلقائيًا.", "Time's up — submitting your answers automatically.") });
      submit();
    }
  }, [runner, remaining, submitting, submit]);

  useEffect(() => {
    if (!runner) return;
    const onVisibility = () => {
      if (document.visibilityState !== "hidden" || submittedRef.current) return;
      const current = runnerRef.current;
      if (!current) return;
      api<any>(`/attempts/${current.attemptId}/tab-switch`, { method: "POST", body: {} })
        .then((res) => {
          setRunner((prev) => (prev ? { ...prev, tabSwitches: res.tabSwitches ?? prev.tabSwitches + 1 } : prev));
          setWarning(
            res.blocked
              ? L("تم رصد ٣ خروج من التبويب — المحاولة هتتسلم تلقائيًا.", "Three tab switches were recorded — this attempt will be submitted automatically.")
              : L(`تحذير: خرجت من تبويب الامتحان. ده اتسجل على السيرفر (${num(res.tabSwitches || 1)} مرة).`, `Warning: you left the exam tab. That was recorded on the server (${num(res.tabSwitches || 1)} time(s)).`)
          );
          if (res.blocked) submit();
        })
        .catch(() => {
          setWarning(L("خرجت من تبويب الامتحان — المحاولة مسجلة على السيرفر.", "You left the exam tab — that was recorded on the server."));
        });
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [runner, submit]);

  const setAnswer = (index: number, value: any) => {
    setAnswers((prev) => ({ ...prev, [index]: value }));
  };

  const answeredCount = runner
    ? runner.questions.filter((_, i) => answers[i] !== undefined && answers[i] !== null && answers[i] !== "").length
    : 0;

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("الطالب", "Student")}>{null}</Guard>;
  }

  if (loading) return <Loading text={L("بجيب امتحاناتك…", "Loading your exams…")} />;
  if (error && !runner) {
    return (
      <div className="stack">
        <PageHeader title={L("الامتحان", "Exam")} subtitle={L("امتحانات من السيرفر", "Exams from the server")} />
        <ErrorBox message={errorMessage(error)} onRetry={examId ? () => startExam(examId) : load} />
        <div className="row">
          <Link href="/learn/" className="btn btn-ghost">{L("رجوع لمساحتي", "Back to my space")}</Link>
          {examId && <Link href="/learn/exam/" className="btn btn-primary">{L("كل الامتحانات", "All exams")}</Link>}
        </div>
      </div>
    );
  }

  if (result) {
    const pct = Number(result.maxScore) > 0 ? Math.round((Number(result.score || 0) / Number(result.maxScore)) * 100) : 0;
    return (
      <div className="stack">
        <PageHeader title={L("نتيجة الامتحان", "Exam result")} subtitle={L("التصحيح حصل على السيرفر والدرجة اتسجلت.", "Marking ran on the server and your mark was recorded.")} />
        <Card>
          <div className="row-between" style={{ alignItems: "flex-start" }}>
            <div>
              <h2 className="section-title">{L("النتيجة:", "Result:")} {num(result.score)} {L("من", "of")} {num(result.maxScore)}</h2>
              <p className="small muted" style={{ marginTop: ".35rem" }}>
                {result.essayPending
                  ? L("الأسئلة الموضوعية اتصححت تلقائيًا، وفيه سؤال مقالي في انتظار تصحيح المدرس.", "The objective questions were graded automatically, and an essay question is waiting for your teacher to mark it.")
                  : L("كل الأسئلة اتصححت تلقائيًا.", "All questions were graded automatically.")}
              </p>
            </div>
            <Badge tone={pct >= 50 ? "ok" : "warn"}>{percent(pct)}</Badge>
          </div>
          <div style={{ marginTop: ".9rem" }}>
            <ProgressBar value={pct} />
          </div>
          <div className="row small muted" style={{ marginTop: ".9rem" }}>
            {result.late && <Badge tone="warn">{L("تسليم متأخر", "Late submission")}</Badge>}
            {Number(result.tabSwitches || 0) > 0 && <Badge tone="danger">{L("تبديل تبويب", "Tab switches")} {num(result.tabSwitches)}</Badge>}
            <span>{L("اتسلم في", "Submitted")} {arDateTime(new Date())}</span>
          </div>
          <div className="row" style={{ marginTop: "1rem" }}>
            <Link href="/learn/" className="btn btn-primary">{L("رجوع للكورسات", "Back to the courses")}</Link>
            <Link href="/learn/exam/" className="btn btn-ghost">{L("امتحان تاني", "Another exam")}</Link>
          </div>
        </Card>
      </div>
    );
  }

  if (runner) {
    const currentExam = exams.find((e) => String(e._id) === String(runner.examId));
    return (
      <div className="stack">
        <PageHeader
          title={currentExam?.title || L("امتحان", "Exam")}
          subtitle={L(`${num(runner.questions.length)} سؤال · الوقت محسوب من السيرفر`, `${num(runner.questions.length)} questions · time counted on the server`)}
          actions={
            <div className="row">
              <Badge tone={remaining !== null && remaining < 120 ? "danger" : "brand"}>
                {L("الوقت:", "Time:")} {remaining !== null ? clockLabel(remaining) : "—"}
              </Badge>
              <Badge tone={runner.tabSwitches > 0 ? "warn" : "default"}>{L("تبديل تبويب:", "Tab switches:")} {num(runner.tabSwitches)}</Badge>
            </div>
          }
        />

        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        {warning && <Notice tone="warn">{warning}</Notice>}

        <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
          <div className="row-between">
            <span className="small bold">{L("إجاباتك", "Your answers")}</span>
            <span className="small muted">{num(answeredCount)} / {num(runner.questions.length)}</span>
          </div>
          <div style={{ marginTop: ".5rem" }}>
            <ProgressBar value={runner.questions.length ? Math.round((answeredCount / runner.questions.length) * 100) : 0} />
          </div>
        </Card>

        <Card>
          {runner.questions.length === 0 ? (
            <EmptyState title={L("الامتحان بدون أسئلة", "The exam has no questions")}>{L("المدرس لسه مضافش أسئلة للامتحان ده.", "Your teacher hasn't added questions to this exam yet.")}</EmptyState>
          ) : (
            runner.questions.map((q, i) => {
              const type = q.type || (q.choices?.length ? "mcq" : "essay");
              const choices: string[] = q.choices || [];
              return (
                <div key={i} className="exam-question">
                  <div className="row-between" style={{ alignItems: "flex-start" }}>
                    <div className="small bold">{L("سؤال", "Question")} {num(i + 1)}</div>
                    <Badge>{type === "essay" ? L("مقالي", "Essay") : type === "tf" ? L("صح / غلط", "True / false") : L("اختيار من متعدد", "Multiple choice")} · {L(`${num(q.points || 1)} درجة`, `${num(q.points || 1)} marks`)}</Badge>
                  </div>
                  <p style={{ margin: ".5rem 0 .7rem" }}>{q.text || q.q || "—"}</p>
                  {type === "essay" ? (
                    <textarea
                      className="field"
                      rows={4}
                      placeholder={L("اكتب إجابتك...", "Write your answer...")}
                      value={answers[i] ?? ""}
                      onChange={(e) => setAnswer(i, e.target.value)}
                    />
                  ) : choices.length > 0 ? (
                    <div className="stack-sm">
                      {choices.map((c, ci) => (
                        <label
                          key={ci}
                          className="row card card-flat"
                          style={{
                            padding: ".55rem .75rem",
                            cursor: "pointer",
                            background: Number(answers[i]) === ci ? "var(--brand-soft)" : "var(--surface)",
                            borderColor: Number(answers[i]) === ci ? "var(--brand)" : "var(--line)",
                          }}
                        >
                          <input
                            type="radio"
                            name={`q-${i}`}
                            checked={Number(answers[i]) === ci}
                            onChange={() => setAnswer(i, ci)}
                          />
                          <span className="small">{c}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div className="row">
                      <label className="row small" style={{ cursor: "pointer" }}>
                        <input type="radio" name={`q-${i}`} checked={Number(answers[i]) === 0} onChange={() => setAnswer(i, 0)} />
                        {L("صح", "True")}
                      </label>
                      <label className="row small" style={{ cursor: "pointer" }}>
                        <input type="radio" name={`q-${i}`} checked={Number(answers[i]) === 1} onChange={() => setAnswer(i, 1)} />
                        {L("غلط", "False")}
                      </label>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </Card>

        <div className="row-between">
          <Button variant="ghost" onClick={() => { if (confirm(L("لو خرجت من الامتحان المحاولة هتفضل مفتوحة. تحب تخرج؟", "If you leave the exam, the attempt stays open. Leave anyway?"))) go("/learn/"); }}>
            {L("خروج", "Leave")}
          </Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? L("بيسلّم…", "Submitting…") : L("تسليم الامتحان", "Submit the exam")}
          </Button>
        </div>
      </div>
    );
  }

  const visible = exams.filter((e) => !courseId || String(e.courseId) === String(courseId));
  return (
    <div className="stack">
      <PageHeader
        title={L("الامتحانات", "Exams")}
        subtitle={courseId ? L("امتحانات الكورس المنشورة", "The course's published exams") : L("كل الامتحانات المنشورة في أكاديميتك", "Every published exam in your academy")}
        actions={<Link href="/learn/" className="btn btn-ghost btn-sm">{L("مساحتي", "My space")}</Link>}
      />

      {starting && <Loading text={L("بنجهز المحاولة على السيرفر…", "Preparing your attempt on the server…")} />}

      {visible.length === 0 ? (
        <EmptyState title={L("مفيش امتحانات منشورة", "No published exams")} action={<Link href="/learn/" className="btn btn-primary btn-sm">{L("رجوع لمساحتي", "Back to my space")}</Link>}>
          {L("أول ما المدرس ينشر امتحان في كورس مشترك فيه، هيظهر هنا جاهز تبدأه.", "As soon as your teacher publishes an exam in a course you're enrolled in, it shows up here ready to start.")}
        </EmptyState>
      ) : (
        <div className="grid-2">
          {visible.map((ex) => {
            const mine = attempts
              .filter((a) => String(a.examId) === String(ex._id) && (!studentId || String(a.studentId) === studentId))
              .sort((a, b) => new Date(b.startedAt || 0).getTime() - new Date(a.startedAt || 0).getTime());
            const last = mine[0];
            const open = mine.find((a) => !a.submittedAt);
            return (
              <Card key={String(ex._id)}>
                <div className="row-between" style={{ alignItems: "flex-start" }}>
                  <div>
                    <h3 className="card-title" style={{ marginBottom: ".25rem" }}>{ex.title}</h3>
                    <div className="tiny muted">
                      {L(`${num((ex.questions || []).length)} سؤال`, `${num((ex.questions || []).length)} questions`)} · {L(`${num(ex.durationMin || 20)} دقيقة`, `${num(ex.durationMin || 20)} min`)} · {L("نسخة", "version")} {num(ex.version || 1)}
                    </div>
                  </div>
                  <Badge tone={open ? "warn" : "ok"}>{open ? L("محاولة مفتوحة", "Open attempt") : L("متاح", "Available")}</Badge>
                </div>
                {last?.submittedAt && (
                  <div className="small muted" style={{ marginTop: ".5rem" }}>
                    {L("آخر نتيجة:", "Last result:")} <strong>{num(last.score)} / {num(last.maxScore)}</strong> · {arDateTime(last.submittedAt)}
                  </div>
                )}
                <div className="row" style={{ marginTop: ".8rem" }}>
                  <Button onClick={() => startExam(String(ex._id))} disabled={starting}>
                    {open ? L("كمّل المحاولة", "Continue the attempt") : last?.submittedAt ? L("حاول تاني", "Try again") : L("ابدأ الامتحان", "Start the exam")}
                  </Button>
                  <span className="tiny muted">{L("التصحيح آلي على السيرفر", "Marked automatically on the server")}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ExamPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  return (
    <Suspense fallback={<Loading text={L("بجيب الامتحان…", "Loading the exam…")} />}>
      <ExamInner />
    </Suspense>
  );
}
