"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { durationLabel, num, percent } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader, ProgressBar } from "@/components/ui";
import { Guard } from "@/components/Guard";
import { useOffline } from "@/lib/offline";
import { useT } from "@/lib/i18n/provider";

function LessonInner() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const params = useSearchParams();
  const lessonId = params.get("id") || "";
  const previewMode = params.get("preview") === "1";
  const { auth, ready, authed, denied } = useRequireAuth(previewMode ? ["student", "parent", "teacher"] : ["student", "parent"]);
  const isTeacherPreview = previewMode && auth?.role === "teacher";

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "warn"; text: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [checkpoints, setCheckpoints] = useState<any[]>([]);
  const { online, lowBandwidth, enqueue } = useOffline();
  const [savedOffline, setSavedOffline] = useState<any>(null);
  const [resumeAt, setResumeAt] = useState<number>(0);
  const [audioOnly, setAudioOnly] = useState(false);
  const [downloadErr, setDownloadErr] = useState("");

  // آخر موضع مشاهدة محفوظ محليًا + نسخة أوفلاين محفوظة
  useEffect(() => {
    if (!lessonId) return;
    try {
      const pos = Number(localStorage.getItem(`manhaj.pos.${lessonId}`) || 0);
      if (Number.isFinite(pos) && pos > 0) setResumeAt(pos);
      const raw = localStorage.getItem(`manhaj.offline.${lessonId}`);
      if (raw) setSavedOffline(JSON.parse(raw));
    } catch {}
  }, [lessonId]);

  const saveOffline = async () => {
    setDownloadErr(""); setBusy("offline");
    try {
      const pack = await api<any>(`/lessons/${lessonId}/offline`);
      localStorage.setItem(`manhaj.offline.${lessonId}`, JSON.stringify(pack));
      setSavedOffline(pack);
      setNotice({ tone: "ok", text: L("الدرس اتحفظ على الجهاز — هيفتح من غير إنترنت.", "The lesson is saved on this device and will open without internet.") });
    } catch (e: any) {
      const code = String(e?.code || e?.message || "");
      setDownloadErr(code.includes("DOWNLOAD_NOT_ALLOWED") ? L("المدرس مش مفعّل تنزيل الدرس ده.", "Your teacher hasn't enabled downloading this lesson.") : errorMessage(e));
    } finally {
      setBusy("");
    }
  };

  const removeOffline = () => {
    try { localStorage.removeItem(`manhaj.offline.${lessonId}`); } catch {}
    setSavedOffline(null);
    setNotice({ tone: "ok", text: L("النسخة المحفوظة اتشالت من الجهاز.", "The saved copy was removed from this device.") });
  };

  const load = useCallback(async () => {
    if (!lessonId) {
      setLoading(false);
      setError({ code: "LESSON_NOT_FOUND" });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api<any>(`/lessons/${lessonId}`);
      setData(res);
      setProgress(null);
      const cp = await api<any>(`/lessons/${lessonId}/checkpoints`).catch(() => null);
      if (cp) setCheckpoints(cp.checkpoints || []);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const completed = useMemo(() => {
    const list: string[] = data?.completed || [];
    return list.map(String).includes(String(lessonId));
  }, [data, lessonId]);

  const recordWatch = async (complete: boolean) => {
    setNotice(null);
    setBusy(complete ? "complete" : "watch");
    try {
      const body = {
        lessonId,
        positionSec: complete ? data?.lesson?.durationSec || 0 : resumeAt,
        watchedSec: complete ? data?.lesson?.durationSec || 0 : Math.min(60, data?.lesson?.durationSec || 0),
        completed: complete,
      };
      try { localStorage.setItem(`manhaj.pos.${lessonId}`, String(body.positionSec)); } catch {}
      // لو النت قطع: العملية بتتحفظ وتتبعت لوحدها لما يرجع (مفيش ازدواج بفضل مفتاح منع التكرار على السيرفر)
      const queued = await enqueue({ path: "/watch", method: "POST", body });
      if (queued.queued) {
        setNotice({ tone: "warn", text: L("مفيش إنترنت — اتسجل محليًا وهيتزامن أول ما النت يرجع.", "No internet — saved locally and it syncs as soon as you're back online.") });
        setBusy("");
        return;
      }
      const res: any = queued.data || {};
      if (typeof res.progressPct === "number") setProgress(res.progressPct);
      setNotice({
        tone: "ok",
        text: complete
          ? L(`الدرس اتسجل كمكتمل${typeof res.progressPct === "number" ? ` — تقدمك في الكورس بقى ${percent(res.progressPct)}` : ""}.`, `Lesson marked complete${typeof res.progressPct === "number" ? ` — your course progress is now ${percent(res.progressPct)}` : ""}.`)
          : L("اتسجلت المشاهدة على السيرفر.", "Your view was recorded on the server."),
      });
      if (complete) await load();
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("الطالب", "Student")}>{null}</Guard>;
  }

  if (!lessonId) {
    return (
      <div className="stack">
        <PageHeader title={L("الدرس", "Lesson")} subtitle={L("افتح درس من مساحتك عشان تشغله هنا.", "Open a lesson from your space to play it here.")} />
        <EmptyState title={L("مفيش درس محدد", "No lesson selected")} action={<Link href="/learn/" className="btn btn-primary btn-sm">{L("رجوع لمساحتي", "Back to my space")}</Link>}>
          {L("اختار درس من قائمة دروسك في مساحة الطالب.", "Pick a lesson from your lesson list in the student space.")}
        </EmptyState>
      </div>
    );
  }

  if (loading) return <Loading text={L("بجيب الدرس من السيرفر…", "Loading the lesson from the server…")} />;
  if (error) {
    const paywall = error?.code === "PAYWALL";
    return (
      <div className="stack">
        <PageHeader title={L("الدرس", "Lesson")} subtitle={L("دروسك على السيرفر", "Your lessons on the server")} />
        <EmptyState
          title={paywall ? L("الدرس ده مقفول", "This lesson is locked") : L("الدرس مش موجود أو مش متاح لحسابك", "The lesson doesn't exist or isn't available to your account")}
          action={<Link href="/learn/" className="btn btn-primary btn-sm">{L("رجوع لمساحتي", "Back to my space")}</Link>}
        >
          {paywall
            ? L("لازم تشترك في الكورس الأول عشان تفتح الدرس ده. فيه دروس مجانية متاحة للمعاينة.", "You need to enrol in the course first to open this lesson. Some lessons are free to preview.")
            : errorMessage(error)}
        </EmptyState>
      </div>
    );
  }

  const lesson = data?.lesson;
  const course = data?.course;
  const lessons: any[] = data?.lessons || [];
  const currentIndex = lessons.findIndex((l) => String(l.id) === String(lessonId));
  const nextLesson = currentIndex >= 0 ? lessons[currentIndex + 1] : null;
  const previousLesson = currentIndex > 0 ? lessons[currentIndex - 1] : null;
  const doneCount = (data?.completed || []).length;

  return (
    <div className="stack">
      <PageHeader
        title={lesson?.title || L("الدرس", "Lesson")}
        subtitle={`${course?.title || L("كورس", "Course")} · ${durationLabel(lesson?.durationSec || 0)}`}
        actions={
          <>
            <Link href="/learn/" className="btn btn-ghost btn-sm">{L("كل دروسي", "All my lessons")}</Link>
            {course?.id && <Link href={`/learn/exam/?course=${course.id}`} className="btn btn-soft btn-sm">{L("امتحانات الكورس", "Course exams")}</Link>}
          </>
        }
      />

      {isTeacherPreview && (
        <Notice tone="warn">
          {L("معاينة مدرس: إنت شايف الدرس زي ما الطالب هيشوفه. تسجيل المشاهدة والتعليم كمكتمل مش بيتسجلوا من هنا — ادخل بحساب طالب للتجربة الكاملة.", "Teacher preview: you're seeing the lesson the way a student will. Viewing and marking complete aren't recorded from here — sign in with a student account for the full experience.")}
        </Notice>
      )}
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="lesson-layout">
        <div className="stack">
          <Card style={{ padding: 0, overflow: "hidden" }}>
            <div
              style={{
                position: "relative",
                aspectRatio: "16 / 9",
                background: "linear-gradient(135deg, #0e5c4a 0%, #123c33 55%, #1b1a17 100%)",
                display: "grid",
                placeItems: "center",
                color: "#fff",
                overflow: "hidden",
              }}
            >
              <div style={{ textAlign: "center", padding: "1.5rem" }}>
                <div style={{ fontSize: "2.2rem", opacity: 0.85 }}>▶</div>
                <strong style={{ display: "block", marginTop: ".4rem" }}>{lesson?.title}</strong>
                <span className="small" style={{ opacity: 0.75 }}>{L("مشغل الدرس — الفيديو بيتحمّل من السيرفر", "Lesson player — the video streams from the server")}</span>
              </div>
              <div
                className="watermark-note"
                style={{
                  position: "absolute",
                  inset: 0,
                  pointerEvents: "none",
                  background: "radial-gradient(circle at 20% 30%, rgba(255,255,255,.08), transparent 40%)",
                }}
              />
              <span
                className="tiny"
                style={{ position: "absolute", bottom: ".75rem", left: ".9rem", opacity: 0.7 }}
              >
                {L("العلامة المائية باسمك ووقت المشاهدة", "A watermark with your name and the viewing time")}
              </span>
            </div>
            <div style={{ padding: "1rem 1.25rem" }}>
              <div className="row-between">
                <div className="row">
                  <Badge tone={lesson?.free ? "ok" : "brand"}>{lesson?.free ? L("درس مجاني", "Free lesson") : L("ضمن اشتراكك", "Included in your plan")}</Badge>
                  <span className="small muted">{durationLabel(lesson?.durationSec || 0)}</span>
                  {completed && <Badge tone="ok">{L("مكتمل", "Complete")}</Badge>}
                </div>
                <div className="row">
                  {previousLesson && (
                    <Link href={`/learn/lesson/?id=${previousLesson.id}`} className="btn btn-ghost btn-sm">{L("السابق", "Previous")}</Link>
                  )}
                  {nextLesson && (
                    <Link href={`/learn/lesson/?id=${nextLesson.id}`} className="btn btn-ghost btn-sm">{L("التالي", "Next")}</Link>
                  )}
                </div>
              </div>
              <div className="row" style={{ marginTop: ".8rem" }}>
                {!isTeacherPreview && (
                  <>
                    <Button variant="soft" onClick={() => recordWatch(false)} disabled={busy === "watch"}>
                      {busy === "watch" ? L("بيسجل…", "Recording…") : L("سجّل مشاهدة", "Record a view")}
                    </Button>
                    <Button onClick={() => recordWatch(true)} disabled={busy === "complete" || completed}>
                      {busy === "complete" ? L("بيسجل…", "Recording…") : completed ? L("الدرس مكتمل", "Lesson complete") : L("علّم كمكتمل", "Mark complete")}
                    </Button>
                  </>
                )}
                {isTeacherPreview && (
                  <Link href={`/dashboard/builder/?id=${course?.id || ""}`} className="btn btn-soft btn-sm">{L("رجوع لباني الكورسات", "Back to the course builder")}</Link>
                )}
                <Link href="/learn/" className="btn btn-ghost btn-sm">{L("كل الدروس", "All lessons")}</Link>
              </div>

              <div className="row" style={{ marginTop: ".7rem", gap: ".4rem", flexWrap: "wrap" }}>
                {resumeAt > 0 && !completed && (
                  <Badge tone="warn">{L("آخر نقطة وقفت عندها:", "Last point you reached:")} {durationLabel(resumeAt)}</Badge>
                )}
                {(data?.lesson?.audioUrl || lowBandwidth) && (
                  <Button variant="ghost" onClick={() => setAudioOnly((v) => !v)}>
                    {audioOnly ? L("رجّع الفيديو", "Back to video") : L("وضع الصوت فقط", "Audio only")}
                  </Button>
                )}
                {savedOffline ? (
                  <>
                    <Badge tone="ok">{L("محفوظ على الجهاز", "Saved on this device")}</Badge>
                    <Button variant="ghost" onClick={removeOffline}>{L("شيل النسخة المحفوظة", "Remove the saved copy")}</Button>
                  </>
                ) : (
                  <Button variant="ghost" onClick={saveOffline} disabled={busy === "offline" || !online}>
                    {busy === "offline" ? L("بينزّل…", "Downloading…") : L("نزّل الدرس للاستخدام أوفلاين", "Download the lesson for offline use")}
                  </Button>
                )}
              </div>
              {downloadErr && <div className="tiny" style={{ color: "#8c2b2b", marginTop: ".35rem" }}>{downloadErr}</div>}
              {audioOnly && data?.lesson?.audioUrl && (
                <audio controls src={data.lesson.audioUrl} style={{ width: "100%", marginTop: ".6rem" }} />
              )}
              {audioOnly && !data?.lesson?.audioUrl && (
                <div className="tiny muted" style={{ marginTop: ".5rem" }}>{L("مفيش نسخة صوتية للدرس ده — الوضع بيوفّر الباندويث بالصور والحركات بس.", "There's no audio version of this lesson — this mode saves bandwidth on images and animation only.")}</div>
              )}
              {savedOffline?.lesson?.content && (
                <div className="small" style={{ marginTop: ".7rem", lineHeight: 1.9 }}>{savedOffline.lesson.content}</div>
              )}
            </div>
          </Card>

          <Card>
            <h2 className="card-title">{L("في الدرس ده", "In this lesson")}</h2>
            <p className="small muted" style={{ marginTop: ".4rem", lineHeight: 1.9 }}>
              {L("شرح خطوة بخطوة، مع أمثلة محلولة على نفس نمط أسئلة الامتحان. بعد الفيديو فيه امتحان قصير بيتصحح تلقائيًا، ودرجتك بتتحسب في تقدمك.", "A step-by-step explanation with worked examples in the same style as the exam questions. After the video there's a short auto-graded quiz, and your mark counts towards your progress.")}
            </p>
            {checkpoints.length > 0 && (
              <div style={{ marginTop: ".9rem" }}>
                <h3 className="small bold">{L("أسئلة أثناء الفيديو", "Questions during the video")}</h3>
                <div className="stack-sm" style={{ marginTop: ".4rem" }}>
                  {checkpoints.map((cp, i) => (
                    <div key={i} className="row-between card card-flat" style={{ padding: ".6rem .8rem", background: "var(--surface-2)" }}>
                      <span className="small">{cp.question || L(`سؤال عند ${num(cp.atSec)} ثانية`, `Question at ${num(cp.atSec)}s`)}</span>
                      <Badge>{durationLabel(cp.atSec)}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="warn-box" style={{ marginTop: ".9rem" }}>
              <span className="small">
                {L("الويب ما بيمنعش تسجيل الشاشة. اللي بيحصل فعلاً: العلامة المائية بتفضح مصدر أي تسريب، وربط الجلسة بحد أقصى للأجهزة بيمنع مشاركة الحساب.", "The web can't stop screen recording. What actually happens: the watermark exposes where any leak came from, and tying the session to a maximum number of devices prevents account sharing.")}
              </span>
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card>
            <div className="row-between" style={{ marginBottom: ".5rem" }}>
              <h2 className="card-title" style={{ marginBottom: 0 }}>{L("باقي دروس الكورس", "The rest of the course")}</h2>
              <span className="tiny muted">{num(doneCount)} / {num(lessons.length)}</span>
            </div>
            <ProgressBar value={lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0} />
            <div className="stack-sm" style={{ marginTop: ".7rem" }}>
              {lessons.length === 0 ? (
                <EmptyState title={L("مفيش دروس منشورة", "No published lessons")}>{L("المدرس لسه بينشر دروس الكورس.", "Your teacher is still publishing the course lessons.")}</EmptyState>
              ) : (
                lessons.map((l, i) => {
                  const active = String(l.id) === String(lessonId);
                  const isDone = (data?.completed || []).map(String).includes(String(l.id));
                  return (
                    <Link
                      key={l.id}
                      href={`/learn/lesson/?id=${l.id}`}
                      className="row-between card card-flat"
                      style={{
                        padding: ".6rem .75rem",
                        background: active ? "var(--brand-soft)" : "var(--surface)",
                        borderColor: active ? "var(--brand)" : "var(--line)",
                      }}
                    >
                      <span className="row" style={{ gap: ".5rem", minWidth: 0 }}>
                        <span className="tiny muted tabular">{num(i + 1)}</span>
                        <span className="small" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {l.title}
                        </span>
                      </span>
                      {isDone ? <Badge tone="ok">✓</Badge> : l.free ? <Badge tone="brand">{L("مجاني", "Free")}</Badge> : <span className="tiny muted">{durationLabel(l.durationSec)}</span>}
                    </Link>
                  );
                })
              )}
            </div>
          </Card>

          {progress !== null && (
            <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
              <div className="small bold">{L("تقدمك في الكورس", "Your progress in the course")}</div>
              <div className="row-between tiny muted" style={{ margin: ".35rem 0" }}>
                <span>{L("النسبة", "Percent")}</span>
                <span>{percent(progress)}</span>
              </div>
              <ProgressBar value={progress} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LessonPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  return (
    <Suspense fallback={<Loading text={L("بجيب الدرس…", "Loading the lesson…")} />}>
      <LessonInner />
    </Suspense>
  );
}
