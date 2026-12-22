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

function LessonInner() {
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
      setNotice({ tone: "ok", text: "الدرس اتحفظ على الجهاز — هيفتح من غير إنترنت." });
    } catch (e: any) {
      const code = String(e?.code || e?.message || "");
      setDownloadErr(code.includes("DOWNLOAD_NOT_ALLOWED") ? "المدرس مش مفعّل تنزيل الدرس ده." : errorMessage(e));
    } finally {
      setBusy("");
    }
  };

  const removeOffline = () => {
    try { localStorage.removeItem(`manhaj.offline.${lessonId}`); } catch {}
    setSavedOffline(null);
    setNotice({ tone: "ok", text: "النسخة المحفوظة اتشالت من الجهاز." });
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
        setNotice({ tone: "warn", text: "مفيش إنترنت — اتسجل محليًا وهيتزامن أول ما النت يرجع." });
        setBusy("");
        return;
      }
      const res: any = queued.data || {};
      if (typeof res.progressPct === "number") setProgress(res.progressPct);
      setNotice({
        tone: "ok",
        text: complete
          ? `الدرس اتسجل كمكتمل${typeof res.progressPct === "number" ? ` — تقدمك في الكورس بقى ${percent(res.progressPct)}` : ""}.`
          : "اتسجلت المشاهدة على السيرفر.",
      });
      if (complete) await load();
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel="الطالب">{null}</Guard>;
  }

  if (!lessonId) {
    return (
      <div className="stack">
        <PageHeader title="الدرس" subtitle="افتح درس من مساحتك عشان تشغله هنا." />
        <EmptyState title="مفيش درس محدد" action={<Link href="/learn/" className="btn btn-primary btn-sm">رجوع لمساحتي</Link>}>
          اختار درس من قائمة دروسك في مساحة الطالب.
        </EmptyState>
      </div>
    );
  }

  if (loading) return <Loading text="بجيب الدرس من السيرفر…" />;
  if (error) {
    const paywall = error?.code === "PAYWALL";
    return (
      <div className="stack">
        <PageHeader title="الدرس" subtitle="دروسك على السيرفر" />
        <EmptyState
          title={paywall ? "الدرس ده مقفول" : "الدرس مش موجود أو مش متاح لحسابك"}
          action={<Link href="/learn/" className="btn btn-primary btn-sm">رجوع لمساحتي</Link>}
        >
          {paywall
            ? "لازم تشترك في الكورس الأول عشان تفتح الدرس ده. فيه دروس مجانية متاحة للمعاينة."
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
        title={lesson?.title || "الدرس"}
        subtitle={`${course?.title || "كورس"} · ${durationLabel(lesson?.durationSec || 0)}`}
        actions={
          <>
            <Link href="/learn/" className="btn btn-ghost btn-sm">كل دروسي</Link>
            {course?.id && <Link href={`/learn/exam/?course=${course.id}`} className="btn btn-soft btn-sm">امتحانات الكورس</Link>}
          </>
        }
      />

      {isTeacherPreview && (
        <Notice tone="warn">
          معاينة مدرس: إنت شايف الدرس زي ما الطالب هيشوفه. تسجيل المشاهدة والتعليم كمكتمل مش بيتسجلوا من هنا — ادخل بحساب طالب للتجربة الكاملة.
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
                <span className="small" style={{ opacity: 0.75 }}>مشغل الدرس — الفيديو بيتحمّل من السيرفر</span>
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
                العلامة المائية باسمك ووقت المشاهدة
              </span>
            </div>
            <div style={{ padding: "1rem 1.25rem" }}>
              <div className="row-between">
                <div className="row">
                  <Badge tone={lesson?.free ? "ok" : "brand"}>{lesson?.free ? "درس مجاني" : "ضمن اشتراكك"}</Badge>
                  <span className="small muted">{durationLabel(lesson?.durationSec || 0)}</span>
                  {completed && <Badge tone="ok">مكتمل</Badge>}
                </div>
                <div className="row">
                  {previousLesson && (
                    <Link href={`/learn/lesson/?id=${previousLesson.id}`} className="btn btn-ghost btn-sm">السابق</Link>
                  )}
                  {nextLesson && (
                    <Link href={`/learn/lesson/?id=${nextLesson.id}`} className="btn btn-ghost btn-sm">التالي</Link>
                  )}
                </div>
              </div>
              <div className="row" style={{ marginTop: ".8rem" }}>
                {!isTeacherPreview && (
                  <>
                    <Button variant="soft" onClick={() => recordWatch(false)} disabled={busy === "watch"}>
                      {busy === "watch" ? "بيسجل…" : "سجّل مشاهدة"}
                    </Button>
                    <Button onClick={() => recordWatch(true)} disabled={busy === "complete" || completed}>
                      {busy === "complete" ? "بيسجل…" : completed ? "الدرس مكتمل" : "علّم كمكتمل"}
                    </Button>
                  </>
                )}
                {isTeacherPreview && (
                  <Link href={`/dashboard/builder/?id=${course?.id || ""}`} className="btn btn-soft btn-sm">رجوع لباني الكورسات</Link>
                )}
                <Link href="/learn/" className="btn btn-ghost btn-sm">كل الدروس</Link>
              </div>

              <div className="row" style={{ marginTop: ".7rem", gap: ".4rem", flexWrap: "wrap" }}>
                {resumeAt > 0 && !completed && (
                  <Badge tone="warn">آخر نقطة وقفت عندها: {durationLabel(resumeAt)}</Badge>
                )}
                {(data?.lesson?.audioUrl || lowBandwidth) && (
                  <Button variant="ghost" onClick={() => setAudioOnly((v) => !v)}>
                    {audioOnly ? "رجّع الفيديو" : "وضع الصوت فقط"}
                  </Button>
                )}
                {savedOffline ? (
                  <>
                    <Badge tone="ok">محفوظ على الجهاز</Badge>
                    <Button variant="ghost" onClick={removeOffline}>شيل النسخة المحفوظة</Button>
                  </>
                ) : (
                  <Button variant="ghost" onClick={saveOffline} disabled={busy === "offline" || !online}>
                    {busy === "offline" ? "بينزّل…" : "نزّل الدرس للاستخدام أوفلاين"}
                  </Button>
                )}
              </div>
              {downloadErr && <div className="tiny" style={{ color: "#8c2b2b", marginTop: ".35rem" }}>{downloadErr}</div>}
              {audioOnly && data?.lesson?.audioUrl && (
                <audio controls src={data.lesson.audioUrl} style={{ width: "100%", marginTop: ".6rem" }} />
              )}
              {audioOnly && !data?.lesson?.audioUrl && (
                <div className="tiny muted" style={{ marginTop: ".5rem" }}>مفيش نسخة صوتية للدرس ده — الوضع بيوفّر الباندويث بالصور والحركات بس.</div>
              )}
              {savedOffline?.lesson?.content && (
                <div className="small" style={{ marginTop: ".7rem", lineHeight: 1.9 }}>{savedOffline.lesson.content}</div>
              )}
            </div>
          </Card>

          <Card>
            <h2 className="card-title">في الدرس ده</h2>
            <p className="small muted" style={{ marginTop: ".4rem", lineHeight: 1.9 }}>
              شرح خطوة بخطوة، مع أمثلة محلولة على نفس نمط أسئلة الامتحان. بعد الفيديو فيه امتحان قصير
              بيتصحح تلقائيًا، ودرجتك بتتحسب في تقدمك.
            </p>
            {checkpoints.length > 0 && (
              <div style={{ marginTop: ".9rem" }}>
                <h3 className="small bold">أسئلة أثناء الفيديو</h3>
                <div className="stack-sm" style={{ marginTop: ".4rem" }}>
                  {checkpoints.map((cp, i) => (
                    <div key={i} className="row-between card card-flat" style={{ padding: ".6rem .8rem", background: "var(--surface-2)" }}>
                      <span className="small">{cp.question || `سؤال عند ${num(cp.atSec)} ثانية`}</span>
                      <Badge>{durationLabel(cp.atSec)}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="warn-box" style={{ marginTop: ".9rem" }}>
              <span className="small">
                الويب ما بيمنعش تسجيل الشاشة. اللي بيحصل فعلاً: العلامة المائية بتفضح مصدر أي تسريب،
                وربط الجلسة بحد أقصى للأجهزة بيمنع مشاركة الحساب.
              </span>
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card>
            <div className="row-between" style={{ marginBottom: ".5rem" }}>
              <h2 className="card-title" style={{ marginBottom: 0 }}>باقي دروس الكورس</h2>
              <span className="tiny muted">{num(doneCount)} / {num(lessons.length)}</span>
            </div>
            <ProgressBar value={lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0} />
            <div className="stack-sm" style={{ marginTop: ".7rem" }}>
              {lessons.length === 0 ? (
                <EmptyState title="مفيش دروس منشورة">المدرس لسه بينشر دروس الكورس.</EmptyState>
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
                      {isDone ? <Badge tone="ok">✓</Badge> : l.free ? <Badge tone="brand">مجاني</Badge> : <span className="tiny muted">{durationLabel(l.durationSec)}</span>}
                    </Link>
                  );
                })
              )}
            </div>
          </Card>

          {progress !== null && (
            <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
              <div className="small bold">تقدمك في الكورس</div>
              <div className="row-between tiny muted" style={{ margin: ".35rem 0" }}>
                <span>النسبة</span>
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
  return (
    <Suspense fallback={<Loading text="بجيب الدرس…" />}>
      <LessonInner />
    </Suspense>
  );
}
