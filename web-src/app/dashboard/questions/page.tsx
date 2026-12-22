"use client";

import React, { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Guard } from "@/components/Guard";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, PageHeader, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import { arDate, num } from "@/lib/format";

type Any = any;

export default function QuestionsPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const { auth, ready, authed, denied } = useRequireAuth(["teacher"]);
  const [queue, setQueue] = useState<Any[]>([]);
  const [insights, setInsights] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [sending, setSending] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [q, i] = await Promise.all([
        api<Any>("/tutor/queue").catch(() => ({ queue: [] })),
        api<Any>("/tutor/insights").catch(() => null),
      ]);
      setQueue(q.queue || []);
      setInsights(i);
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (ready && auth) load(); }, [ready, auth, load]);

  const answer = async (id: string) => {
    const text = (answers[id] || "").trim();
    if (!text) return;
    setSending(id);
    try {
      await api("/tutor/answer", { method: "POST", body: { questionId: id, answer: text } });
      setAnswers({ ...answers, [id]: "" });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setSending(null);
    }
  };

  const dismiss = async (id: string) => {
    try {
      await api("/tutor/dismiss", { method: "POST", body: { questionId: id } });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    }
  };

  if (!ready || !authed || denied) return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("المدرس", "Teacher")}>{null}</Guard>;
  if (loading) return <Loading text={L("بجيب أسئلة الطلاب…", "Loading the students\u2019 questions…")} />;

  return (
    <div className="stack">
      <PageHeader
        title={L("اسأل المعلم", "Ask the teacher")}
        subtitle={L("الطلاب بيسألوا المساعد من محتوى الكورس، واللي المساعد مايعرفوش بيوصلك هنا.", "Students ask the assistant from the course content, and whatever it cannot answer reaches you here.")}
        actions={<Button variant="ghost" size="sm" onClick={load}>{L("تحديث", "Refresh")}</Button>}
      />
      {err && <ErrorBox message={err} onRetry={load} />}

      {insights && (
        <div className="kpi-grid">
          <div className="kpi"><span className="k-label">{L("أسئلة آخر ٧ أيام", "Questions in the last 7 days")}</span><span className="k-value tabular">{num(insights.total)}</span></div>
          <div className="kpi"><span className="k-label">{L("المساعد جاوب", "Answered by the assistant")}</span><span className="k-value tabular">{num(insights.answered)}</span></div>
          <div className="kpi"><span className="k-label">{L("محتاجة ردك", "Waiting for you")}</span><span className="k-value tabular" style={{ color: "var(--danger)" }}>{num(insights.escalated)}</span></div>
          <div className="kpi"><span className="k-label">{L("دروس بتولّد أسئلة", "Lessons that raise questions")}</span><span className="k-value tabular">{num((insights.topLessons || []).length)}</span></div>
        </div>
      )}

      <div className="split">
        <div className="stack">
          {queue.length === 0 ? (
            <Card><EmptyState title={L("الصندوق فاضي", "The box is empty")}>{L("مفيش سؤال مستني رد. أي سؤال المساعد مايقدرش يجاوبه هيظهر هنا.", "No question is waiting. Any question the assistant cannot answer shows here.")}</EmptyState></Card>
          ) : (
            queue.map((q: Any) => (
              <Card key={q._id}>
                <div className="row-between">
                  <div>
                    <div className="small bold">{q.studentName || L("طالب", "Student")}</div>
                    <div className="tiny muted">{q.lessonTitle || "—"} • {q.at ? arDate(q.at) : ""}</div>
                  </div>
                  <Badge tone="danger">{L("مستني رد", "Waiting")}</Badge>
                </div>
                <p className="qa-q" style={{ marginTop: ".5rem", fontWeight: 600 }}>{q.question}</p>
                {q.answer && <p className="small muted" style={{ whiteSpace: "pre-wrap" }}>{q.answer}</p>}
                <Textarea
                  rows={3}
                  placeholder={L("اكتب الرد…", "Write the reply…")}
                  value={answers[q._id] || ""}
                  onChange={(e) => setAnswers({ ...answers, [q._id]: e.target.value })}
                  style={{ marginTop: ".6rem" }}
                />
                <div className="form-actions">
                  <Button variant="ghost" size="sm" onClick={() => dismiss(q._id)}>{L("تجاهل", "Dismiss")}</Button>
                  <Button size="sm" onClick={() => answer(q._id)} disabled={sending === q._id || !(answers[q._id] || "").trim()}>
                    {sending === q._id ? L("بيبعت…", "Sending…") : L("ابعت الرد", "Send the reply")}
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>

        <div className="stack">
          <Card>
            <h2 className="card-title">{L("أكتر دروس بتولّد أسئلة", "The lessons that raise the most questions")}</h2>
            {(insights?.topLessons || []).length === 0 ? (
              <p className="muted small">{L("لسه مفيش بيانات كفاية.", "Not enough data yet.")}</p>
            ) : (
              <div className="timeline">
                {(insights?.topLessons || []).map((l: Any) => (
                  <div className="t-item" key={l.lessonId}>
                    <span className="t-dot" />
                    <span style={{ flex: 1 }}>{l.title}</span>
                    <span className="tiny muted tabular">{num(l.questions)} {L("سؤال", "questions")}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <h2 className="card-title">{L("كلمات بتتكرر في الأسئلة", "Words that repeat in the questions")}</h2>
            {(insights?.weakConcepts || []).length === 0 ? (
              <p className="muted small">{L("مفيش كلمات متكررة لسه.", "No repeated words yet.")}</p>
            ) : (
              <div className="chips">
                {(insights?.weakConcepts || []).map((c: Any) => (
                  <span className="pill" key={c.term}>{c.term} <b>{c.count}</b></span>
                ))}
              </div>
            )}
            <p className="tiny muted" style={{ marginTop: ".6rem" }}>
              {L("الكلمات دي بتوريك المفاهيم اللي الطلاب متلخبطين فيها — تقدر تعمل درس مراجعة عليها.", "These words show you the concepts students are confused about — you can build a revision lesson on them.")}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
