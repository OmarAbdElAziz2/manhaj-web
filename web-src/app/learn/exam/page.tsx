"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDateTime, clockLabel, num, percent } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader, ProgressBar } from "@/components/ui";
import { Guard } from "@/components/Guard";

type Runner = {
  examId: string;
  attemptId: string;
  questions: any[];
  deadlineAt: string | null;
  resumed?: boolean;
  tabSwitches: number;
};

function ExamInner() {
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
      if (res.resumed) setNotice({ tone: "warn", text: "فيه محاولة مفتوحة قبل كده — كمّل من نفس المكان. الوقت محسوب من السيرفر." });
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
      setNotice({ tone: "warn", text: "الوقت خلص — بنسلّم إجاباتك تلقائيًا." });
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
              ? "تم رصد ٣ خروج من التبويب — المحاولة هتتسلم تلقائيًا."
              : `تحذير: خرجت من تبويب الامتحان. ده اتسجل على السيرفر (${num(res.tabSwitches || 1)} مرة).`
          );
          if (res.blocked) submit();
        })
        .catch(() => {
          setWarning("خرجت من تبويب الامتحان — المحاولة مسجلة على السيرفر.");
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
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel="الطالب">{null}</Guard>;
  }

  if (loading) return <Loading text="بجيب امتحاناتك…" />;
  if (error && !runner) {
    return (
      <div className="stack">
        <PageHeader title="الامتحان" subtitle="امتحانات من السيرفر" />
        <ErrorBox message={errorMessage(error)} onRetry={examId ? () => startExam(examId) : load} />
        <div className="row">
          <Link href="/learn/" className="btn btn-ghost">رجوع لمساحتي</Link>
          {examId && <Link href="/learn/exam/" className="btn btn-primary">كل الامتحانات</Link>}
        </div>
      </div>
    );
  }

  if (result) {
    const pct = Number(result.maxScore) > 0 ? Math.round((Number(result.score || 0) / Number(result.maxScore)) * 100) : 0;
    return (
      <div className="stack">
        <PageHeader title="نتيجة الامتحان" subtitle="التصحيح حصل على السيرفر والدرجة اتسجلت." />
        <Card>
          <div className="row-between" style={{ alignItems: "flex-start" }}>
            <div>
              <h2 className="section-title">النتيجة: {num(result.score)} من {num(result.maxScore)}</h2>
              <p className="small muted" style={{ marginTop: ".35rem" }}>
                {result.essayPending
                  ? "الأسئلة الموضوعية اتصححت تلقائيًا، وفيه سؤال مقالي في انتظار تصحيح المدرس."
                  : "كل الأسئلة اتصححت تلقائيًا."}
              </p>
            </div>
            <Badge tone={pct >= 50 ? "ok" : "warn"}>{percent(pct)}</Badge>
          </div>
          <div style={{ marginTop: ".9rem" }}>
            <ProgressBar value={pct} />
          </div>
          <div className="row small muted" style={{ marginTop: ".9rem" }}>
            {result.late && <Badge tone="warn">تسليم متأخر</Badge>}
            {Number(result.tabSwitches || 0) > 0 && <Badge tone="danger">تبديل تبويب {num(result.tabSwitches)}</Badge>}
            <span>اتسلم في {arDateTime(new Date())}</span>
          </div>
          <div className="row" style={{ marginTop: "1rem" }}>
            <Link href="/learn/" className="btn btn-primary">رجوع للكورسات</Link>
            <Link href="/learn/exam/" className="btn btn-ghost">امتحان تاني</Link>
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
          title={currentExam?.title || "امتحان"}
          subtitle={`${num(runner.questions.length)} سؤال · الوقت محسوب من السيرفر`}
          actions={
            <div className="row">
              <Badge tone={remaining !== null && remaining < 120 ? "danger" : "brand"}>
                الوقت: {remaining !== null ? clockLabel(remaining) : "—"}
              </Badge>
              <Badge tone={runner.tabSwitches > 0 ? "warn" : "default"}>تبديل تبويب: {num(runner.tabSwitches)}</Badge>
            </div>
          }
        />

        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        {warning && <Notice tone="warn">{warning}</Notice>}

        <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
          <div className="row-between">
            <span className="small bold">إجاباتك</span>
            <span className="small muted">{num(answeredCount)} / {num(runner.questions.length)}</span>
          </div>
          <div style={{ marginTop: ".5rem" }}>
            <ProgressBar value={runner.questions.length ? Math.round((answeredCount / runner.questions.length) * 100) : 0} />
          </div>
        </Card>

        <Card>
          {runner.questions.length === 0 ? (
            <EmptyState title="الامتحان بدون أسئلة">المدرس لسه مضافش أسئلة للامتحان ده.</EmptyState>
          ) : (
            runner.questions.map((q, i) => {
              const type = q.type || (q.choices?.length ? "mcq" : "essay");
              const choices: string[] = q.choices || [];
              return (
                <div key={i} className="exam-question">
                  <div className="row-between" style={{ alignItems: "flex-start" }}>
                    <div className="small bold">سؤال {num(i + 1)}</div>
                    <Badge>{type === "essay" ? "مقالي" : type === "tf" ? "صح / غلط" : "اختيار من متعدد"} · {num(q.points || 1)} درجة</Badge>
                  </div>
                  <p style={{ margin: ".5rem 0 .7rem" }}>{q.text || q.q || "—"}</p>
                  {type === "essay" ? (
                    <textarea
                      className="field"
                      rows={4}
                      placeholder="اكتب إجابتك..."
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
                        صح
                      </label>
                      <label className="row small" style={{ cursor: "pointer" }}>
                        <input type="radio" name={`q-${i}`} checked={Number(answers[i]) === 1} onChange={() => setAnswer(i, 1)} />
                        غلط
                      </label>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </Card>

        <div className="row-between">
          <Button variant="ghost" onClick={() => { if (confirm("لو خرجت من الامتحان المحاولة هتفضل مفتوحة. تحب تخرج؟")) window.location.href = "/learn/"; }}>
            خروج
          </Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? "بيسلّم…" : "تسليم الامتحان"}
          </Button>
        </div>
      </div>
    );
  }

  const visible = exams.filter((e) => !courseId || String(e.courseId) === String(courseId));
  return (
    <div className="stack">
      <PageHeader
        title="الامتحانات"
        subtitle={courseId ? "امتحانات الكورس المنشورة" : "كل الامتحانات المنشورة في أكاديميتك"}
        actions={<Link href="/learn/" className="btn btn-ghost btn-sm">مساحتي</Link>}
      />

      {starting && <Loading text="بنجهز المحاولة على السيرفر…" />}

      {visible.length === 0 ? (
        <EmptyState title="مفيش امتحانات منشورة" action={<Link href="/learn/" className="btn btn-primary btn-sm">رجوع لمساحتي</Link>}>
          أول ما المدرس ينشر امتحان في كورس مشترك فيه، هيظهر هنا جاهز تبدأه.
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
                      {num((ex.questions || []).length)} سؤال · {num(ex.durationMin || 20)} دقيقة · نسخة {num(ex.version || 1)}
                    </div>
                  </div>
                  <Badge tone={open ? "warn" : "ok"}>{open ? "محاولة مفتوحة" : "متاح"}</Badge>
                </div>
                {last?.submittedAt && (
                  <div className="small muted" style={{ marginTop: ".5rem" }}>
                    آخر نتيجة: <strong>{num(last.score)} / {num(last.maxScore)}</strong> · {arDateTime(last.submittedAt)}
                  </div>
                )}
                <div className="row" style={{ marginTop: ".8rem" }}>
                  <Button onClick={() => startExam(String(ex._id))} disabled={starting}>
                    {open ? "كمّل المحاولة" : last?.submittedAt ? "حاول تاني" : "ابدأ الامتحان"}
                  </Button>
                  <span className="tiny muted">التصحيح آلي على السيرفر</span>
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
  return (
    <Suspense fallback={<Loading text="بجيب الامتحان…" />}>
      <ExamInner />
    </Suspense>
  );
}
