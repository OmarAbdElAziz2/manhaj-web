"use client";

import React, { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Guard } from "@/components/Guard";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, PageHeader, Textarea } from "@/components/ui";
import { arDate, num } from "@/lib/format";

type Any = any;

export default function QuestionsPage() {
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

  if (!ready || !authed || denied) return <Guard ready={ready} authed={authed} denied={denied} roleLabel="المدرس">{null}</Guard>;
  if (loading) return <Loading text="بجيب أسئلة الطلاب…" />;

  return (
    <div className="stack">
      <PageHeader
        title="اسأل المعلم"
        subtitle="الطلاب بيسألوا المساعد من محتوى الكورس، واللي المساعد مايعرفوش بيوصلك هنا."
        actions={<Button variant="ghost" size="sm" onClick={load}>تحديث</Button>}
      />
      {err && <ErrorBox message={err} onRetry={load} />}

      {insights && (
        <div className="kpi-grid">
          <div className="kpi"><span className="k-label">أسئلة آخر ٧ أيام</span><span className="k-value tabular">{num(insights.total)}</span></div>
          <div className="kpi"><span className="k-label">المساعد جاوب</span><span className="k-value tabular">{num(insights.answered)}</span></div>
          <div className="kpi"><span className="k-label">محتاجة ردك</span><span className="k-value tabular" style={{ color: "var(--danger)" }}>{num(insights.escalated)}</span></div>
          <div className="kpi"><span className="k-label">دروس بتولّد أسئلة</span><span className="k-value tabular">{num((insights.topLessons || []).length)}</span></div>
        </div>
      )}

      <div className="split">
        <div className="stack">
          {queue.length === 0 ? (
            <Card><EmptyState title="الصندوق فاضي">مفيش سؤال مستني رد. أي سؤال المساعد مايقدرش يجاوبه هيظهر هنا.</EmptyState></Card>
          ) : (
            queue.map((q: Any) => (
              <Card key={q._id}>
                <div className="row-between">
                  <div>
                    <div className="small bold">{q.studentName || "طالب"}</div>
                    <div className="tiny muted">{q.lessonTitle || "—"} • {q.at ? arDate(q.at) : ""}</div>
                  </div>
                  <Badge tone="danger">مستني رد</Badge>
                </div>
                <p className="qa-q" style={{ marginTop: ".5rem", fontWeight: 600 }}>{q.question}</p>
                {q.answer && <p className="small muted" style={{ whiteSpace: "pre-wrap" }}>{q.answer}</p>}
                <Textarea
                  rows={3}
                  placeholder="اكتب الرد…"
                  value={answers[q._id] || ""}
                  onChange={(e) => setAnswers({ ...answers, [q._id]: e.target.value })}
                  style={{ marginTop: ".6rem" }}
                />
                <div className="form-actions">
                  <Button variant="ghost" size="sm" onClick={() => dismiss(q._id)}>تجاهل</Button>
                  <Button size="sm" onClick={() => answer(q._id)} disabled={sending === q._id || !(answers[q._id] || "").trim()}>
                    {sending === q._id ? "بيبعت…" : "ابعت الرد"}
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>

        <div className="stack">
          <Card>
            <h2 className="card-title">أكتر دروس بتولّد أسئلة</h2>
            {(insights?.topLessons || []).length === 0 ? (
              <p className="muted small">لسه مفيش بيانات كفاية.</p>
            ) : (
              <div className="timeline">
                {(insights?.topLessons || []).map((l: Any) => (
                  <div className="t-item" key={l.lessonId}>
                    <span className="t-dot" />
                    <span style={{ flex: 1 }}>{l.title}</span>
                    <span className="tiny muted tabular">{num(l.questions)} سؤال</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <h2 className="card-title">كلمات بتتكرر في الأسئلة</h2>
            {(insights?.weakConcepts || []).length === 0 ? (
              <p className="muted small">مفيش كلمات متكررة لسه.</p>
            ) : (
              <div className="chips">
                {(insights?.weakConcepts || []).map((c: Any) => (
                  <span className="pill" key={c.term}>{c.term} <b>{c.count}</b></span>
                ))}
              </div>
            )}
            <p className="tiny muted" style={{ marginTop: ".6rem" }}>
              الكلمات دي بتوريك المفاهيم اللي الطلاب متلخبطين فيها — تقدر تعمل درس مراجعة عليها.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
