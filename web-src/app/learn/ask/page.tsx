"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Loading, PageHeader, Select, Textarea } from "@/components/ui";
import { arDateTime } from "@/lib/format";
import { Course, sortByOrder } from "@/lib/course";
import { useT } from "@/lib/i18n/provider";

type Any = any;

type Turn = { role: "me" | "them"; text: string; at?: string; citations?: Any[]; escalated?: boolean; pending?: boolean };

export default function AskTeacherPage() {
  const { auth, ready } = useRequireAuth(["student"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  // الـAPI بيضيف علامة «— رد المدرس:» جوه نص الإجابة، بنعرضها بلغة الواجهة
  const replyText = (t: string) =>
    String(t || "").replace(/—\s*رد المدرس:/g, L("— رد المدرس:", "— the teacher's reply:"));

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const [usage, setUsage] = useState<Any>(null);
  const [lastId, setLastId] = useState<string | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ready || !auth) return;
    (async () => {
      const get = async (p: string) => { try { return await api<Any>(p); } catch { return null; } };
      const [c, mine, prov] = await Promise.all([get("/courses"), get("/tutor/my"), get("/tutor/providers")]);
      const list: Course[] = (c?.courses || []).filter((x: Course) => (c?.enrollments || []).some((e: Any) => String(e.courseId) === String(x._id)));
      setCourses(list);
      setCourseId(list[0]?._id || "");
      setUsage(prov?.usage || null);
      const history: Turn[] = (mine?.questions || []).slice(0, 20).reverse().flatMap((q: Any) => [
        { role: "me" as const, text: q.question, at: q.at },
        { role: "them" as const, text: q.answer || L("— محتاج رد المدرس —", "— needs the teacher's reply —"), citations: q.citations, escalated: q.escalated },
      ]);
      setTurns(history);
      setLoading(false);
    })();
  }, [ready, auth]);

  const course = courses.find((c) => String(c._id) === String(courseId));
  const lessons = useMemo(() => (course ? sortByOrder(course.lessons).filter((l) => l.published) : []), [course]);

  useEffect(() => {
    if (lessons.length && !lessons.some((l) => String(l._id) === String(lessonId))) setLessonId(String(lessons[0]._id));
  }, [lessons, lessonId]);

  const send = async () => {
    const q = question.trim();
    if (!q || !lessonId) return;
    setSending(true);
    setErr("");
    setTurns((t) => [...t, { role: "me", text: q, pending: true }]);
    setQuestion("");
    try {
      const res = await api<Any>("/tutor/ask", { method: "POST", body: { lessonId, question: q } });
      setLastId(res.questionId || null);
      setTurns((t) => [...t, {
        role: "them",
        text: res.answered ? res.answer : (res.message || L("مش لاقي إجابة في محتوى الدرس.", "I couldn't find an answer in the lesson content.")),
        citations: res.citations,
      }]);
      if (res.usage) setUsage((u: Any) => ({ ...(u || {}), ...res.usage }));
    } catch (e: any) {
      setErr(errorMessage(e));
      setTurns((t) => [...t, { role: "them", text: errorMessage(e) }]);
    } finally {
      setSending(false);
      setTimeout(() => threadRef.current?.scrollTo({ top: 99999, behavior: "smooth" }), 60);
    }
  };

  const escalate = async () => {
    if (!lastId) return;
    try {
      await api("/tutor/escalate", { method: "POST", body: { questionId: lastId } });
      setTurns((t) => [...t, { role: "them", text: L("اتبعت للمدرس ✓ — هيرد عليك هنا وفي صندوق الأسئلة عنده.", "Sent to your teacher ✓ — they'll reply here and in their questions inbox.") }]);
    } catch (e: any) {
      setErr(errorMessage(e));
    }
  };

  if (!ready || loading) return <Loading />;

  return (
    <div className="stack">
      <PageHeader title={L("اسأل المعلم", "Ask the teacher")} subtitle={L("المساعد بيجاوب من محتوى دروس كورساتك، ولو مالقيش إجابة بيوصل سؤالك للمدرس.", "The assistant answers from your courses' lesson content, and when it can't find an answer your question goes to the teacher.")} />
      {err && <ErrorBox message={err} />}

      {courses.length === 0 ? (
        <Card><EmptyState title={L("مشترك في كورس لسه", "Not enrolled in a course yet")}>{L("لازم تكون مشترك في كورس عشان تسأل على دروسه.", "You need to be enrolled in a course to ask about its lessons.")}</EmptyState></Card>
      ) : (
        <div className="split">
          <Card>
            <div className="form-grid">
              <Field label={L("الكورس", "Course")}>
                <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                  {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
                </Select>
              </Field>
              <Field label={L("الدرس", "Lesson")}>
                <Select value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
                  {lessons.map((l) => <option key={l._id} value={l._id}>{l.title}</option>)}
                </Select>
              </Field>
            </div>

            <div className="chat-thread" ref={threadRef}>
              {turns.length === 0 && <p className="muted small">{L("اكتب أول سؤال — مثال: «إزاي أفرّق بين المشتقة والتفاضل؟»", "Write your first question, for example: «How do I tell a derivative from a differential?»")}</p>}
              {turns.map((t, i) => (
                <div key={i} className={`bubble ${t.role === "me" ? "me" : "them"}`}>
                  {replyText(t.text)}
                  {t.citations && t.citations.length > 0 && (
                    <span className="src">{L("من:", "From:")} {t.citations.map((c: Any) => c.title).join(" • ")}</span>
                  )}
                </div>
              ))}
              {sending && <div className="bubble them">{L("بيدوّر في محتوى الدرس…", "Searching the lesson content…")}</div>}
            </div>

            <div className="composer">
              <Textarea
                rows={2}
                value={question}
                placeholder={L("اكتب سؤالك…", "Write your question…")}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              />
              <Button onClick={send} disabled={sending || !question.trim() || !lessonId}>{L("ابعت", "Send")}</Button>
            </div>
            {lastId && <button className="add-btn" onClick={escalate}>{L("مفيش إجابة كفاية؟ ابعت السؤال للمدرس", "Not enough of an answer? Send the question to your teacher")}</button>}
          </Card>

          <div className="stack">
            <Card>
              <h2 className="card-title">{L("استهلاكك", "Your usage")}</h2>
              {usage ? (
                <>
                  <div className="row-between"><span className="muted small">{L("أسئلة الشهر", "Questions this month")}</span><b className="tabular">{usage.questions} / {usage.cap}</b></div>
                  <p className="tiny muted" style={{ marginTop: ".4rem" }}>{L("لو خلص الحد، تقدر تبعتها للمدرس على طول.", "When you reach the limit, you can send questions straight to your teacher.")}</p>
                </>
              ) : (
                <p className="muted small">{L("مش متاح دلوقتي.", "Not available right now.")}</p>
              )}
            </Card>
            <Card>
              <h2 className="card-title">{L("إزاي تاخد أحسن إجابة", "How to get the best answer")}</h2>
              <div className="timeline">
                <div className="t-item"><span className="t-dot" /><span>{L("اختار الدرس الصح قبل ما تسأل.", "Pick the right lesson before you ask.")}</span></div>
                <div className="t-item"><span className="t-dot" /><span>{L("اكتب سؤال محدد بدل «مش فاهم».", "Write a specific question instead of «I don't get it».")}</span></div>
                <div className="t-item"><span className="t-dot" /><span>{L("لو الإجابة ناقصة، ابعت للمدرس بضغطة.", "If the answer falls short, send it to your teacher in one tap.")}</span></div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
