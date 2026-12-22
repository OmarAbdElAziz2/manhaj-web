"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, PageHeader, Select, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import { arDate, num } from "@/lib/format";
import { Course, lessonsOf, sortByOrder, unitsOf } from "@/lib/course";

type Any = any;

export default function AssignmentsPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const { auth, ready } = useRequireAuth(["teacher"]);
  const [data, setData] = useState<{ assignments: Any[]; submissions: Any[]; students: Any[] }>({ assignments: [], submissions: [], students: [] });
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState({ courseId: "", scope: "unit", scopeId: "", title: "", instructions: "", dueAt: "", maxMark: "10" });
  const [grading, setGrading] = useState<Record<string, { mark: string; comment: string }>>({});

  const load = useCallback(async () => {
    try {
      const [a, c] = await Promise.all([api<Any>("/assignments"), api<{ courses: Course[] }>("/courses")]);
      setData({ assignments: a.assignments || [], submissions: a.submissions || [], students: a.students || [] });
      const list = c.courses || [];
      setCourses(list);
      setForm((f) => ({ ...f, courseId: f.courseId || list[0]?._id || "" }));
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (ready && auth) load(); }, [ready, auth, load]);

  const course = courses.find((c) => String(c._id) === String(form.courseId));
  const scopeOptions = useMemo(() => {
    if (!course) return [] as { id: string; label: string }[];
    if (form.scope === "unit") return unitsOf(course, "").length ? sortByOrder(course.units).map((u) => ({ id: u._id, label: u.title })) : [];
    return sortByOrder(course.lessons).map((l) => ({ id: l._id, label: l.title }));
  }, [course, form.scope]);

  useEffect(() => {
    if (scopeOptions.length && !scopeOptions.some((o) => o.id === form.scopeId)) {
      setForm((f) => ({ ...f, scopeId: scopeOptions[0].id }));
    }
  }, [scopeOptions, form.scopeId]);

  const create = async () => {
    setErr("");
    try {
      await api("/assignments", {
        method: "POST",
        body: {
          courseId: form.courseId,
          scope: form.scope,
          scopeId: form.scopeId,
          title: form.title,
          instructions: form.instructions,
          dueAt: form.dueAt || null,
          maxMark: Number(form.maxMark) || 10,
        },
      });
      setForm({ ...form, title: "", instructions: "", dueAt: "" });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    }
  };

  const grade = async (submissionId: string) => {
    const g = grading[submissionId];
    if (!g) return;
    try {
      await api(`/submissions/${submissionId}/grade`, { method: "POST", body: { mark: Number(g.mark) || 0, comment: g.comment } });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    }
  };

  if (!ready || loading) return <Loading />;

  const nameOf = (sid: string) => data.students.find((s: Any) => String(s._id) === String(sid))?.name || "طالب";

  return (
    <div className="stack">
      <PageHeader title={L("الواجبات", "Assignments")} subtitle={L("كلّف الطلاب بواجب على درس أو وحدة، وصحّح التسليمات من هنا.", "Set the students an assignment on a lesson or a unit, and grade the submissions here.")} />
      {err && <ErrorBox message={err} onRetry={load} />}

      <Card>
        <h2 className="card-title">{L("واجب جديد", "A new assignment")}</h2>
        <div className="form-grid">
          <Field label={L("الكورس", "Course")}>
            <Select value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
            </Select>
          </Field>
          <Field label={L("على إيه", "On what")}>
            <Select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
              <option value="unit">{L("وحدة كاملة", "A whole unit")}</option>
              <option value="lesson">{L("درس واحد", "One lesson")}</option>
            </Select>
          </Field>
          <Field label={form.scope === "unit" ? L("الوحدة", "Unit") : L("الدرس", "Lesson")}>
            <Select value={form.scopeId} onChange={(e) => setForm({ ...form, scopeId: e.target.value })}>
              {scopeOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </Select>
          </Field>
          <Field label={L("آخر ميعاد", "Due date")}><Input type="date" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} /></Field>
        </div>
        <Field label={L("عنوان الواجب", "Assignment title")}><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={L("حل تمارين ١ إلى ٥", "Solve exercises 1 to 5")} /></Field>
        <Field label={L("التعليمات", "Instructions")}><Textarea rows={3} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} placeholder={L("اكتب المطلوب بالتفصيل…", "Write what is required in detail…")} /></Field>
        <Field label={L("الدرجة من", "Marked out of")}><Input inputMode="numeric" value={form.maxMark} onChange={(e) => setForm({ ...form, maxMark: e.target.value })} /></Field>
        <div className="form-actions">
          <Button onClick={create} disabled={!form.title.trim() || !form.courseId || !form.scopeId}>{L("نشر الواجب", "Publish the assignment")}</Button>
        </div>
      </Card>

      {data.assignments.length === 0 ? (
        <Card><EmptyState title={L("مفيش واجبات", "No assignments")}>{L("اعمل أول واجب من الفورم فوق.", "Create the first assignment in the form above.")}</EmptyState></Card>
      ) : (
        <div className="stack">
          {data.assignments.map((a: Any) => {
            const subs = data.submissions.filter((s: Any) => String(s.assignmentId) === String(a._id));
            const pending = subs.filter((s: Any) => s.status === "pending");
            const isOpen = open === a._id;
            return (
              <Card key={a._id}>
                <div className="row-between" style={{ cursor: "pointer" }} onClick={() => setOpen(isOpen ? null : a._id)}>
                  <div>
                    <strong>{a.title}</strong>
                    <div className="tiny muted">
                      {a.dueAt ? `${L("تسليم قبل", "Due by")} ${arDate(a.dueAt)}` : L("بلا موعد", "No deadline")} • {L("من", "out of")} {a.maxMark}
                    </div>
                  </div>
                  <div className="row">
                    <Badge tone={pending.length ? "warn" : "ok"}>{pending.length} {L("للتصحيح", "to mark")}</Badge>
                    <Badge>{subs.length} {L("تسليم", "submissions")}</Badge>
                  </div>
                </div>
                {isOpen && (
                  <div style={{ marginTop: ".8rem" }}>
                    {a.instructions && <p className="small muted" style={{ whiteSpace: "pre-wrap" }}>{a.instructions}</p>}
                    {subs.length === 0 ? (
                      <p className="muted small">{L("محدش سلّم لسه.", "Nobody has submitted yet.")}</p>
                    ) : (
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead><tr><th>{L("الطالب", "Student")}</th><th>{L("سلّم", "Submitted")}</th><th>{L("متأخر", "Late")}</th><th>{L("الدرجة", "Mark")}</th><th>{L("تصحيح", "Grading")}</th></tr></thead>
                          <tbody>
                            {subs.map((s: Any) => (
                              <tr key={s._id}>
                                <td>{nameOf(s.studentId)}</td>
                                <td className="tiny">{s.submittedAt ? arDate(s.submittedAt) : "—"}</td>
                                <td>{s.late ? <Badge tone="danger">{L("متأخر", "Late")}</Badge> : <Badge tone="ok">{L("في الوقت", "On time")}</Badge>}</td>
                                <td className="tabular">{s.status === "graded" ? `${num(s.mark)}/${num(a.maxMark)}` : "—"}</td>
                                <td>
                                  {s.status === "graded" ? (
                                    <span className="tiny muted">{s.comment || "مصحح"}</span>
                                  ) : (
                                    <div className="row" style={{ gap: ".3rem" }}>
                                      <input
                                        className="field"
                                        style={{ width: 64 }}
                                        inputMode="numeric"
                                        placeholder={L("درجة", "mark")}
                                        value={grading[s._id]?.mark ?? ""}
                                        onChange={(e) => setGrading({ ...grading, [s._id]: { mark: e.target.value, comment: grading[s._id]?.comment || "" } })}
                                      />
                                      <input
                                        className="field"
                                        style={{ width: 120 }}
                                        placeholder={L("تعليق", "comment")}
                                        value={grading[s._id]?.comment ?? ""}
                                        onChange={(e) => setGrading({ ...grading, [s._id]: { mark: grading[s._id]?.mark || "", comment: e.target.value } })}
                                      />
                                      <Button size="sm" onClick={() => grade(s._id)}>{L("حفظ", "Save")}</Button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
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
