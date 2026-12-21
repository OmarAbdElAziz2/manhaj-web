"use client";

import React, { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, PageHeader, Textarea } from "@/components/ui";
import { arDateTime, num } from "@/lib/format";
import { Course } from "@/lib/course";

type Any = any;

export default function StudentAssignments() {
  const { auth, ready } = useRequireAuth(["student"]);
  const [assignments, setAssignments] = useState<Any[]>([]);
  const [submissions, setSubmissions] = useState<Any[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [draft, setDraft] = useState<Record<string, { text: string; link: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [a, c] = await Promise.all([api<Any>("/assignments"), api<Any>("/courses")]);
      setAssignments(a.assignments || []);
      setSubmissions(a.submissions || []);
      setCourses(c.courses || []);
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (ready && auth) load(); }, [ready, auth, load]);

  const submit = async (id: string) => {
    const d = draft[id];
    if (!d || (!d.text.trim() && !d.link.trim())) return;
    setBusy(id);
    try {
      const images = [] as string[];
      if (d.text.trim()) images.push(`text:${d.text.trim()}`);
      if (d.link.trim()) images.push(`link:${d.link.trim()}`);
      await api(`/assignments/${id}/submissions`, { method: "POST", body: { images } });
      setDraft({ ...draft, [id]: { text: "", link: "" } });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  if (!ready || loading) return <Loading />;

  const courseTitle = (cid: string) => courses.find((c) => String(c._id) === String(cid))?.title || "كورس";
  const subOf = (aid: string) => submissions.find((s: Any) => String(s.assignmentId) === String(aid));

  return (
    <div className="stack">
      <PageHeader title="واجباتي" subtitle="سلّم شغلك، وشوف درجة المدرس وتعليقه." />
      {err && <ErrorBox message={err} onRetry={load} />}

      {assignments.length === 0 ? (
        <Card><EmptyState title="مفيش واجبات">أول ما المدرس ينشر واجب هيظهر هنا.</EmptyState></Card>
      ) : (
        <div className="stack">
          {assignments.map((a: Any) => {
            const sub = subOf(a._id);
            const late = a.dueAt && Date.now() > +new Date(a.dueAt) && !sub;
            return (
              <Card key={a._id}>
                <div className="row-between">
                  <div>
                    <strong>{a.title}</strong>
                    <div className="tiny muted">
                      {courseTitle(a.courseId)} • {a.dueAt ? `تسليم قبل ${arDateTime(a.dueAt)}` : "بلا موعد"} • من {num(a.maxMark)} درجة
                    </div>
                  </div>
                  {sub ? (
                    sub.status === "graded" ? <Badge tone="ok">{num(sub.mark)}/{num(a.maxMark)}</Badge> : <Badge tone="warn">مستني تصحيح</Badge>
                  ) : late ? <Badge tone="danger">فات الميعاد</Badge> : <Badge tone="brand">مطلوب منك</Badge>}
                </div>

                {a.instructions && <p className="small muted" style={{ whiteSpace: "pre-wrap", marginTop: ".5rem" }}>{a.instructions}</p>}

                {sub ? (
                  <div style={{ marginTop: ".6rem" }}>
                    <div className="tiny muted">سلّمت {arDateTime(sub.submittedAt)}{sub.late ? " (متأخر)" : ""}</div>
                    {(sub.images || []).map((s: string, i: number) => (
                      <div className="small" key={i} style={{ whiteSpace: "pre-wrap" }}>
                        {s.startsWith("link:") ? <a href={s.slice(5)} target="_blank" rel="noreferrer" style={{ color: "var(--brand)" }}>{s.slice(5)}</a> : s.replace(/^text:/, "")}
                      </div>
                    ))}
                    {sub.status === "graded" && sub.comment && <p className="small" style={{ marginTop: ".4rem" }}>تعليق المدرس: {sub.comment}</p>}
                  </div>
                ) : (
                  <div style={{ marginTop: ".6rem" }}>
                    <Field label="إجابتك">
                      <Textarea
                        rows={3}
                        placeholder="اكتب حلّك هنا…"
                        value={draft[a._id]?.text || ""}
                        onChange={(e) => setDraft({ ...draft, [a._id]: { text: e.target.value, link: draft[a._id]?.link || "" } })}
                      />
                    </Field>
                    <Field label="لينك صور الحل (اختياري)" hint="ارفع صورك على Drive وضع اللينك هنا">
                      <Input
                        dir="ltr"
                        placeholder="https://drive.google.com/…"
                        value={draft[a._id]?.link || ""}
                        onChange={(e) => setDraft({ ...draft, [a._id]: { text: draft[a._id]?.text || "", link: e.target.value } })}
                      />
                    </Field>
                    <Button size="sm" onClick={() => submit(a._id)} disabled={busy === a._id}>سلّم الواجب</Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
