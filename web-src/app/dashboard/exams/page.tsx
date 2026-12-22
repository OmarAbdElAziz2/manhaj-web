"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, fieldError } from "@/lib/api";
import { arDate, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type QDraft = { type: "mcq" | "tf" | "essay"; text: string; choices: string[]; answer: number; points: number };

const emptyQ = (): QDraft => ({ type: "mcq", text: "", choices: ["", "", "", ""], answer: 0, points: 1 });

export default function ExamsPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const { ready, authed } = useRequireAuth(["teacher"]);
  const [exams, setExams] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<any>(null);
  const [form, setForm] = useState({ courseId: "", scope: "lesson", scopeId: "", title: "", durationMin: "20", shuffle: false, tabSwitchBlock: true });
  const [questions, setQuestions] = useState<QDraft[]>([emptyQ()]);
  const [tagExam, setTagExam] = useState<any>(null);
  const [allSkills, setAllSkills] = useState<any[]>([]);
  const [tagMap, setTagMap] = useState<Record<number, string[]>>({});
  const [tagBusy, setTagBusy] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [e, c] = await Promise.all([api<any>("/exams"), api<any>("/courses")]);
      setExams(e.exams || []);
      setAttempts(e.attempts || []);
      const cs = c.courses || [];
      setCourses(cs);
      if (cs.length && !form.courseId) {
        const first = cs[0];
        const scopeId = first.lessons?.[0]?._id || first.units?.[0]?._id || first.chapters?.[0]?._id || "";
        const scope = first.lessons?.[0] ? "lesson" : first.units?.[0] ? "unit" : "chapter";
        setForm((f) => ({ ...f, courseId: first._id, scopeId: String(scopeId), scope }));
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const selectedCourse = useMemo(() => courses.find((c) => String(c._id) === String(form.courseId)), [courses, form.courseId]);
  const scopeOptions = useMemo(() => {
    if (!selectedCourse) return [];
    if (form.scope === "lesson") return (selectedCourse.lessons || []).map((x: any) => ({ id: String(x._id), label: x.title }));
    if (form.scope === "unit") return (selectedCourse.units || []).map((x: any) => ({ id: String(x._id), label: x.title }));
    return (selectedCourse.chapters || []).map((x: any) => ({ id: String(x._id), label: x.title }));
  }, [selectedCourse, form.scope]);

  const onCourseChange = (courseId: string) => {
    const c = courses.find((x) => String(x._id) === String(courseId));
    const hasLesson = (c?.lessons || []).length > 0;
    const hasUnit = (c?.units || []).length > 0;
    const scope = hasLesson ? "lesson" : hasUnit ? "unit" : "chapter";
    const list = scope === "lesson" ? c?.lessons : scope === "unit" ? c?.units : c?.chapters;
    setForm((f) => ({ ...f, courseId, scope, scopeId: String(list?.[0]?._id || "") }));
  };

  const onScopeChange = (scope: string) => {
    const list = scope === "lesson" ? selectedCourse?.lessons : scope === "unit" ? selectedCourse?.units : selectedCourse?.chapters;
    setForm((f) => ({ ...f, scope, scopeId: String(list?.[0]?._id || "") }));
  };

  const updateQ = (i: number, patch: Partial<QDraft>) => {
    setQuestions((list) => list.map((q, k) => (k === i ? { ...q, ...patch } : q)));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setFormError(null);
    setSaving(true);
    try {
      const normalized = questions.map((q) => {
        const base: any = { type: q.type, text: q.text.trim(), points: Number(q.points) || 1 };
        if (q.type === "mcq") {
          base.choices = q.choices.map((c) => c.trim()).filter(Boolean);
          base.answer = Number(q.answer) || 0;
        } else if (q.type === "tf") {
          base.choices = ["صح", "خطأ"];
          base.answer = Number(q.answer) ? 1 : 0;
        }
        return base;
      });
      await api("/exams", {
        method: "POST",
        body: {
          courseId: form.courseId,
          scope: form.scope,
          scopeId: form.scopeId,
          title: form.title.trim(),
          durationMin: Number(form.durationMin) || 20,
          shuffle: form.shuffle,
          tabSwitchBlock: form.tabSwitchBlock,
          questions: normalized,
        },
      });
      setNotice({ tone: "ok", text: "الامتحان اتعمل. تقدر تنشره دلوقتي." });
      setForm((f) => ({ ...f, title: "" }));
      setQuestions([emptyQ()]);
      await load();
    } catch (err) {
      setFormError(err);
    } finally {
      setSaving(false);
    }
  };

  const publish = async (id: string, newVersion = false) => {
    setNotice(null);
    try {
      await api(`/exams/${id}/publish`, { method: "POST", body: newVersion ? { newVersion: true } : {} });
      setNotice({ tone: "ok", text: newVersion ? "نسخة جديدة اتنشرت." : "الامتحان اتنشر." });
      await load();
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    }
  };

  const openTagger = async (ex: any) => {
    setTagExam(ex);
    setTagMap({});
    try {
      const [sk, qs] = await Promise.all([api<any>("/skills"), Promise.resolve(null)]);
      setAllSkills(sk.skills || []);
      const map: Record<number, string[]> = {};
      for (const row of sk.questionSkills || []) {
        if (String(row.examId) === String(ex._id)) map[Number(row.qIndex)] = (row.skillIds || []).map(String);
      }
      setTagMap(map);
    } catch (e) { setError(e); }
  };

  const saveQuestionTags = async (qIndex: number, skillIds: string[]) => {
    if (!tagExam) return;
    setTagBusy(`${qIndex}`);
    setTagMap((prev) => ({ ...prev, [qIndex]: skillIds }));
    try {
      await api("/skills", { method: "POST", body: { examId: tagExam._id, qIndex, skillIds } });
      setNotice({ tone: "ok", text: "ربط السؤال اتحفظ." });
    } catch (e) { setError(e); } finally { setTagBusy(""); }
  };


  if (!ready || !authed) return <Loading />;

  return (
    <div className="stack">
      <PageHeader
        title={L("الامتحانات", "Exams")}
        subtitle={L(`${num(exams.length)} امتحان · ${num(attempts.length)} تسليم`, `${num(exams.length)} exams · ${num(attempts.length)} submissions`)}
        actions={
          <>
            <Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>
            <Button onClick={() => setShowForm((v) => !v)}>{showForm ? L("إغلاق", "Close") : L("امتحان جديد", "New exam")}</Button>
          </>
        }
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      {showForm && (
        <Card>
          <h2 className="card-title">{L("امتحان جديد", "A new exam")}</h2>
          <p className="card-sub">{L("الامتحان بيتصحح على السيرفر وبيثبت المدة والتسليم.", "The exam is graded on the server, and the duration and the submission are fixed.")}</p>
          {formError && <div style={{ margin: "0.7rem 0" }}><ErrorBox message={errorMessage(formError)} /></div>}
          {courses.length === 0 ? (
            <EmptyState title={L("محتاج كورس الأول", "You need a course first")} action={<Link href="/dashboard/courses/" className="btn btn-primary btn-sm">{L("إنشاء كورس", "Create a course")}</Link>}>
              ضيف كورس ووحدات ودروس عشان تقدر تعمل امتحان عليها.
            </EmptyState>
          ) : (
            <form onSubmit={submit} className="stack" style={{ marginTop: ".8rem" }}>
              <div className="form-grid">
                <Field label={L("عنوان الامتحان", "Exam title")} error={fieldError(formError, "title")}>
                  <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={L("مثال: امتحان الوحدة الثانية", "For example: the second unit exam")} required />
                </Field>
                <Field label={L("الكورس", "Course")} error={fieldError(formError, "courseId")}>
                  <Select value={form.courseId} onChange={(e) => onCourseChange(e.target.value)}>
                    {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
                  </Select>
                </Field>
                <Field label={L("نطاق الامتحان", "Exam scope")}>
                  <Select value={form.scope} onChange={(e) => onScopeChange(e.target.value)}>
                    <option value="lesson">{L("درس", "Lesson")}</option>
                    <option value="unit">{L("وحدة", "Unit")}</option>
                    <option value="chapter">{L("باب", "Chapter")}</option>
                  </Select>
                </Field>
                <Field label={L("اختر العنصر", "Pick the item")} error={fieldError(formError, "scopeId")}>
                  <Select value={form.scopeId} onChange={(e) => setForm({ ...form, scopeId: e.target.value })}>
                    {scopeOptions.length === 0 && <option value="">{L("— مفيش عناصر —", "— nothing here —")}</option>}
                    {scopeOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </Select>
                </Field>
                <Field label={L("المدة (دقيقة)", "Duration (minutes)")} error={fieldError(formError, "durationMin")}>
                  <Input type="number" min="1" max="600" value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: e.target.value })} />
                </Field>
              </div>

              <div className="row small" style={{ gap: "1rem" }}>
                <label className="row" style={{ gap: ".35rem" }}>
                  <input type="checkbox" checked={form.shuffle} onChange={(e) => setForm({ ...form, shuffle: e.target.checked })} />
                  ترتيب عشوائي للأسئلة
                </label>
                <label className="row" style={{ gap: ".35rem" }}>
                  <input type="checkbox" checked={form.tabSwitchBlock} onChange={(e) => setForm({ ...form, tabSwitchBlock: e.target.checked })} />
                  رصد تغيير التبويب
                </label>
              </div>

              <div className="stack-sm">
                <div className="row-between">
                  <h3 className="bold">الأسئلة ({questions.length})</h3>
                  <Button type="button" variant="soft" size="sm" onClick={() => setQuestions((q) => [...q, emptyQ()])}>+ {L("سؤال", "question")}</Button>
                </div>
                {questions.map((q, i) => (
                  <div key={i} className="card card-flat" style={{ background: "var(--surface-2)", padding: ".85rem" }}>
                    <div className="row-between" style={{ marginBottom: ".5rem" }}>
                      <strong className="small">{L("سؤال", "Question")} {i + 1}</strong>
                      {questions.length > 1 && (
                        <Button type="button" variant="danger" size="sm" onClick={() => setQuestions((list) => list.filter((_, k) => k !== i))}>{L("حذف", "Delete")}</Button>
                      )}
                    </div>
                    <div className="form-grid">
                      <Field label={L("نوع السؤال", "Question type")}>
                        <Select value={q.type} onChange={(e) => updateQ(i, { type: e.target.value as any, answer: 0 })}>
                          <option value="mcq">{L("اختيار متعدد", "Multiple choice")}</option>
                          <option value="tf">{L("صح / خطأ", "True / false")}</option>
                          <option value="essay">{L("مقالي", "Essay")}</option>
                        </Select>
                      </Field>
                      <Field label={L("الدرجة", "Points")}>
                        <Input type="number" min="1" value={q.points} onChange={(e) => updateQ(i, { points: Number(e.target.value) || 1 })} />
                      </Field>
                    </div>
                    <div style={{ marginTop: ".5rem" }}>
                      <Field label={L("نص السؤال", "The question")}>
                        <Input value={q.text} onChange={(e) => updateQ(i, { text: e.target.value })} placeholder={L("اكتب السؤال...", "Write the question…")} />
                      </Field>
                    </div>
                    {q.type === "mcq" && (
                      <div style={{ marginTop: ".5rem" }}>
                        <span className="field-label">{L("الاختيارات (حدد الصحيح)", "The choices (mark the right one)")}</span>
                        {q.choices.map((c, ci) => (
                          <div key={ci} className="row" style={{ marginBottom: ".35rem" }}>
                            <input type="radio" name={`answer-${i}`} checked={q.answer === ci} onChange={() => updateQ(i, { answer: ci })} />
                            <Input
                              value={c}
                              onChange={(e) => updateQ(i, { choices: q.choices.map((x, k) => (k === ci ? e.target.value : x)) })}
                              placeholder={`اختيار ${ci + 1}`}
                              style={{ flex: 1 }}
                            />
                          </div>
                        ))}
                        <Button type="button" variant="ghost" size="sm" onClick={() => updateQ(i, { choices: [...q.choices, ""] })}>+ {L("اختيار", "choice")}</Button>
                      </div>
                    )}
                    {q.type === "tf" && (
                      <div className="row" style={{ marginTop: ".5rem" }}>
                        <label className="row" style={{ gap: ".35rem" }}>
                          <input type="radio" name={`answer-${i}`} checked={q.answer === 0} onChange={() => updateQ(i, { answer: 0 })} /> صح
                        </label>
                        <label className="row" style={{ gap: ".35rem" }}>
                          <input type="radio" name={`answer-${i}`} checked={q.answer === 1} onChange={() => updateQ(i, { answer: 1 })} /> خطأ
                        </label>
                      </div>
                    )}
                    {q.type === "essay" && <p className="tiny muted" style={{ marginTop: ".4rem" }}>{L("المقالي بيتصحح يدويًا من المدرس بعد التسليم.", "An essay is graded by hand by the teacher after submission.")}</p>}
                  </div>
                ))}
              </div>

              <div className="form-actions">
                <Button type="submit" disabled={saving || !form.scopeId}>{saving ? "بيحفظ…" : "إنشاء الامتحان"}</Button>
                <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>{L("إلغاء", "Cancel")}</Button>
              </div>
            </form>
          )}
        </Card>
      )}

      {loading ? (
        <Loading text="بجيب الامتحانات…" />
      ) : error ? (
        <ErrorBox message={errorMessage(error)} onRetry={load} />
      ) : exams.length === 0 ? (
        <EmptyState title={L("مفيش امتحانات لسه", "No exams yet")} action={<Button onClick={() => setShowForm(true)}>{L("امتحان جديد", "New exam")}</Button>}>
          أنشئ امتحان يدوي، وبعدها تقدر تنشره للطلاب.
        </EmptyState>
      ) : (
        <div className="grid-2">
          {exams.map((ex) => {
            const course = courses.find((c) => String(c._id) === String(ex.courseId));
            const exAttempts = attempts.filter((a) => String(a.examId) === String(ex._id));
            const avg = exAttempts.length
              ? Math.round(exAttempts.reduce((n, a) => n + (a.maxScore ? (a.score / a.maxScore) * 100 : 0), 0) / exAttempts.length)
              : 0;
            return (
              <Card key={ex._id}>
                <div className="row-between" style={{ alignItems: "flex-start" }}>
                  <div>
                    <div className="row" style={{ marginBottom: ".3rem" }}>
                      <Badge tone={ex.published ? "ok" : "default"}>{ex.published ? L("منشور", "Published") : L("مسودة", "Draft")}</Badge>
                      <Badge>{ex.scope === "lesson" ? L("درس", "Lesson") : ex.scope === "unit" ? L("وحدة", "Unit") : L("باب", "Chapter")}</Badge>
                    </div>
                    <h3 className="card-title">{ex.title}</h3>
                    <p className="small muted">{course?.title || L("بدون كورس", "no course")} · {arDate(ex.createdAt)}</p>
                  </div>
                  <div className="center">
                    <div className="bold tabular">{ex.durationMin || 20}</div>
                    <div className="tiny muted">{L("دقيقة", "min")}</div>
                  </div>
                </div>
                <div className="row small muted" style={{ margin: ".8rem 0" }}>
                  <span>{(ex.questions || []).length} {L("سؤال", "questions")}</span><span>·</span>
                  <span>{num(exAttempts.length)} {L("تسليم", "submissions")}</span><span>·</span>
                  <span>{L("متوسط", "Average")} {avg}%</span>
                </div>
                <div className="row">
                  <Link href={`/dashboard/exam/?id=${ex._id}`} className="btn btn-primary btn-sm">{L("فتح الباني", "Open the builder")}</Link>
                  {!ex.published && <Button size="sm" variant="soft" onClick={() => publish(ex._id)}>{L("نشر", "Publish")}</Button>}
                  {ex.published && <Button size="sm" variant="ghost" onClick={() => publish(ex._id, true)}>{L("نسخة جديدة", "New version")}</Button>}
                  <Button size="sm" variant="ghost" onClick={() => openTagger(ex)}>{L("ربط الأسئلة بالمهارات", "Link the questions to skills")}</Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {tagExam && (
        <Card>
          <div className="row-between">
            <h2 className="card-title">ربط أسئلة «{tagExam.title}» بالمهارات</h2>
            <Button variant="ghost" onClick={() => setTagExam(null)}>{L("إغلاق", "Close")}</Button>
          </div>
          {allSkills.length === 0 && <p className="small muted" style={{ marginTop: ".4rem" }}>{L("لسه مفيش مهارات — ضيفها من صفحة «خريطة الإتقان» الأول.", "No skills yet — add them first from the mastery map page.")}</p>}
          <div className="stack-sm" style={{ marginTop: ".6rem" }}>
            {(tagExam.questions || []).map((q: any, i: number) => (
              <div key={i} className="item-edit">
                <div className="row-between">
                  <strong className="small">{L("سؤال", "Question")} {i + 1}: {String(q.text || "").slice(0, 90)}</strong>
                  {tagBusy === String(i) && <span className="tiny muted">{L("بيحفظ…", "Saving…")}</span>}
                </div>
                <div className="row" style={{ gap: ".5rem", flexWrap: "wrap", marginTop: ".35rem" }}>
                  {allSkills.map((sk: any) => {
                    const picked = (tagMap[i] || []).includes(String(sk._id));
                    return (
                      <label key={sk._id} className="tiny row" style={{ gap: ".3rem" }}>
                        <input
                          type="checkbox"
                          checked={picked}
                          onChange={(e) => {
                            const cur = tagMap[i] || [];
                            const next = e.target.checked ? [...cur, String(sk._id)] : cur.filter((x) => x !== String(sk._id));
                            saveQuestionTags(i, next);
                          }}
                        />
                        {sk.name}
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
