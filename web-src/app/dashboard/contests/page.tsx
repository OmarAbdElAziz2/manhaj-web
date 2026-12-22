"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, fieldError } from "@/lib/api";
import { arDate, arDateTime, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import { Guard } from "@/components/Guard";

type QDraft = { q: string; options: string[]; correct: number; points: number };

const emptyQuestion = (): QDraft => ({ q: "", options: ["", "", "", ""], correct: 0, points: 1 });

function toLocalInput(d: Date) {
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function contestStatus(c: any): { label: string; labelEn: string; tone: "ok" | "warn" | "default" | "danger" } {
  if (c.published === false) return { label: "مسودة", labelEn: "Draft", tone: "default" };
  const now = Date.now();
  const start = c.startsAt ? new Date(c.startsAt).getTime() : 0;
  const end = c.endsAt ? new Date(c.endsAt).getTime() : 0;
  if (start && now < start) return { label: "مجدولة", labelEn: "Scheduled", tone: "warn" };
  if (end && now > end) return { label: "منتهية", labelEn: "Ended", tone: "danger" };
  return { label: "جارية", labelEn: "Running", tone: "ok" };
}

export default function ContestsPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const { ready, authed, denied } = useRequireAuth(["teacher"]);
  const [contests, setContests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<any>(null);

  const now = useMemo(() => new Date(), []);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [prize, setPrize] = useState("");
  const [startsAt, setStartsAt] = useState(toLocalInput(now));
  const [endsAt, setEndsAt] = useState(toLocalInput(new Date(now.getTime() + 7 * 864e5)));
  const [durationMin, setDurationMin] = useState(30);
  const [published, setPublished] = useState(true);
  const [questions, setQuestions] = useState<QDraft[]>([emptyQuestion()]);

  const [resultsFor, setResultsFor] = useState("");
  const [results, setResults] = useState<any[] | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultsError, setResultsError] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<any>("/contests");
      setContests(res.contests || []);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const resetForm = () => {
    const n = new Date();
    setTitle("");
    setDescription("");
    setPrize("");
    setStartsAt(toLocalInput(n));
    setEndsAt(toLocalInput(new Date(n.getTime() + 7 * 864e5)));
    setDurationMin(30);
    setPublished(true);
    setQuestions([emptyQuestion()]);
    setFormError(null);
  };

  const updateQuestion = (idx: number, patch: Partial<QDraft>) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };
  const updateOption = (qi: number, oi: number, value: string) => {
    setQuestions((prev) => prev.map((q, i) => (i === qi ? { ...q, options: q.options.map((o, j) => (j === oi ? value : o)) } : q)));
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setFormError(null);
    const cleaned = questions.map((q) => ({
      q: q.q.trim(),
      options: q.options.map((o) => o.trim()).filter(Boolean),
      correct: q.correct,
      points: Number(q.points) || 1,
    }));
    if (!cleaned.some((q) => q.q && q.options.length >= 2)) {
      setNotice({ tone: "error", text: L("لازم تضيف سؤال واحد على الأقل باختيارين على الأقل.", "Add at least one question with at least two options.") });
      return;
    }
    if (cleaned.some((q) => q.q && (q.options.length < 2 || q.correct >= q.options.length))) {
      setNotice({ tone: "error", text: L("راجع الأسئلة: كل سؤال محتاج اختيارين على الأقل والإجابة الصحيحة تكون ضمن الاختيارات.", "Check the questions: every question needs at least two options, and the correct answer must be one of them.") });
      return;
    }
    setSaving(true);
    try {
      const editing = !!editingId;
      await api<any>(editing ? `/contests/${editingId}` : "/contests", {
        method: editing ? "PATCH" : "POST",
        body: {
          title: title.trim(),
          description: description.trim(),
          prize: prize.trim(),
          startsAt: new Date(startsAt).toISOString(),
          endsAt: new Date(endsAt).toISOString(),
          durationMin: Number(durationMin) || 30,
          published,
          questions: cleaned.filter((q) => q.q),
        },
      });
      setNotice({ tone: "ok", text: editing ? L("تعديلات المسابقة اتحفظت.", "The contest changes are saved.") : L("المسابقة اتعملت واتحفظت.", "The contest was created and saved.") });
      setShowForm(false);
      setEditingId("");
      resetForm();
      await load();
    } catch (err) {
      setFormError(err);
      setNotice({ tone: "error", text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (c: any) => {
    setNotice(null);
    try {
      await api(`/contests/${c.id}`, { method: "PATCH", body: { published: c.published === false } });
      setNotice({ tone: "ok", text: c.published === false ? L("المسابقة اتنشرت.", "The contest is published.") : L("المسابقة اتخفت من الطلاب.", "The contest is hidden from students.") });
      await load();
    } catch (e) { setNotice({ tone: "error", text: errorMessage(e) }); }
  };

  const removeContest = async (c: any) => {
    if (!window.confirm(`${L("تحذف مسابقة", "Delete the contest")} «${c.title}» ${L("وكل نتايجها؟", "and all its results?")}`)) return;
    setNotice(null);
    try {
      await api(`/contests/${c.id}`, { method: "DELETE" });
      setNotice({ tone: "ok", text: L("المسابقة اتحذفت.", "The contest is deleted.") });
      await load();
    } catch (e) { setNotice({ tone: "error", text: errorMessage(e) }); }
  };

  const editContest = (c: any) => {
    setTitle(c.title || ""); setDescription(c.description || ""); setPrize(c.prize || "");
    setStartsAt(toLocalInput(new Date(c.startsAt || Date.now())));
    setEndsAt(toLocalInput(new Date(c.endsAt || Date.now() + 7 * 864e5)));
    setDurationMin(c.durationMin || 30); setPublished(c.published !== false);
    setQuestions((c.questions && c.questions.length ? c.questions : [emptyQuestion()]).map((q: any) => ({
      q: q.q || "", options: q.options?.length ? q.options : ["", "", "", ""], correct: q.correct ?? 0, points: q.points ?? 1,
    })));
    setEditingId(String(c.id));
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const loadResults = async (id: string) => {
    setResultsFor(id);
    setResults(null);
    setResultsError(null);
    setResultsLoading(true);
    try {
      const res = await api<any>(`/contests/${id}/results`);
      setResults(res.results || []);
    } catch (e) {
      setResultsError(e);
    } finally {
      setResultsLoading(false);
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("المدرس", "Teacher")}>{null}</Guard>;
  }
  if (loading) return <Loading text={L("بجيب المسابقات…", "Loading the contests…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  return (
    <div className="stack">
      <PageHeader
        title={L("المسابقات", "Contests")}
        subtitle={L("اعمل مسابقات للطلاب بوقت محدد، وتابع الترتيب والنتائج.", "Create timed contests for the students, and follow the ranking and the results.")}
        actions={
          <>
            <Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>
            <Button onClick={() => { setShowForm((v) => !v); if (showForm) { resetForm(); setEditingId(""); } }}>
              {showForm ? L("إلغاء", "Cancel") : L("مسابقة جديدة", "New contest")}
            </Button>
          </>
        }
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      {showForm && (
        <Card>
          <h2 className="card-title">{L("إنشاء مسابقة", "Create a contest")}</h2>
          <p className="card-sub" style={{ marginBottom: ".8rem" }}>
            {L("الطالب بيدخل المسابقة مرة واحدة والوقت بيتحسب له من السيرفر. التصحيح آلي.", "A student enters the contest once, the time is counted on the server, and marking is automatic.")}
          </p>
          <form onSubmit={create} className="stack-sm">
            <div className="form-grid">
              <Field label={L("عنوان المسابقة", "Contest title")} error={fieldError(formError, "title")}>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={L("مسابقة الفيزياء — الفصل الأول", "The physics contest — chapter one")} required />
              </Field>
              <Field label={L("الجائزة (اختياري)", "Prize (optional)")}>
                <Input value={prize} onChange={(e) => setPrize(e.target.value)} placeholder={L("مثال: ٥٠٠ ج.م أو كورس مجاني", "for example 500 EGP or a free course")} />
              </Field>
              <Field label={L("تبدأ في", "Starts on")}>
                <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />
              </Field>
              <Field label={L("تنتهي في", "Ends on")}>
                <Input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} required />
              </Field>
              <Field label={L("مدة المسابقة (دقيقة)", "Contest duration (minutes)")}>
                <Input type="number" min={1} max={180} value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))} />
              </Field>
              <Field label={L("الحالة", "Status")}>
                <Select value={published ? "1" : "0"} onChange={(e) => setPublished(e.target.value === "1")}>
                  <option value="1">{L("منشورة للطلاب", "Published to students")}</option>
                  <option value="0">{L("مسودة", "Draft")}</option>
                </Select>
              </Field>
            </div>
            <Field label={L("وصف المسابقة (اختياري)", "Contest description (optional)")}>
              <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={L("تفاصيل القواعد والمواضيع المطلوبة", "The rules and the topics required")} />
            </Field>

            <div className="row-between" style={{ marginTop: ".4rem" }}>
              <h3 className="section-title">{L("الأسئلة", "The questions")}</h3>
              <Button type="button" size="sm" variant="soft" onClick={() => setQuestions((q) => [...q, emptyQuestion()])}>
                + {L("إضافة سؤال", "Add a question")}
              </Button>
            </div>

            <div className="stack">
              {questions.map((q, qi) => (
                <Card key={qi} className="card-flat" style={{ padding: ".9rem", background: "var(--surface-2)" }}>
                  <div className="row-between" style={{ marginBottom: ".5rem" }}>
                    <strong>{L("سؤال", "Question")} {num(qi + 1)}</strong>
                    {questions.length > 1 && (
                      <Button type="button" size="sm" variant="danger" onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qi))}>
                        {L("حذف السؤال", "Delete the question")}
                      </Button>
                    )}
                  </div>
                  <div className="stack-sm">
                    <Field label={L("نص السؤال", "The question")}>
                      <Input value={q.q} onChange={(e) => updateQuestion(qi, { q: e.target.value })} placeholder={L("اكتب السؤال هنا", "Write the question here")} />
                    </Field>
                    <div className="form-grid">
                      {q.options.map((opt, oi) => (
                        <Field key={oi} label={`${L("اختيار", "Option")} ${num(oi + 1)}`}>
                          <Input value={opt} onChange={(e) => updateOption(qi, oi, e.target.value)} placeholder={`${L("الاختيار", "Option")} ${num(oi + 1)}`} />
                        </Field>
                      ))}
                    </div>
                    <div className="row" style={{ alignItems: "flex-end" }}>
                      <Field label={L("الإجابة الصحيحة", "The right answer")}>
                        <Select value={q.correct} onChange={(e) => updateQuestion(qi, { correct: Number(e.target.value) })}>
                          {q.options.map((_, oi) => (
                            <option key={oi} value={oi}>{L("الاختيار", "Option")} {num(oi + 1)}</option>
                          ))}
                        </Select>
                      </Field>
                      <Field label={L("النقاط", "Points")}>
                        <Input type="number" min={1} max={100} value={q.points} onChange={(e) => updateQuestion(qi, { points: Number(e.target.value) })} style={{ width: 100 }} />
                      </Field>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={q.options.length <= 2}
                        onClick={() => {
                          const next = q.options.filter((_, j) => j !== q.options.length - 1);
                          updateQuestion(qi, { options: next, correct: Math.min(q.correct, next.length - 1) });
                        }}
                      >
                        {L("حذف آخر اختيار", "Delete the last option")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={q.options.length >= 6}
                        onClick={() => updateQuestion(qi, { options: [...q.options, ""] })}
                      >
                        + {L("اختيار", "option")}
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            <div className="form-actions">
              <Button type="submit" disabled={saving}>{saving ? L("بيحفظ…", "Saving…") : L("نشر المسابقة", "Publish the contest")}</Button>
              <Button type="button" variant="ghost" onClick={() => { setShowForm(false); resetForm(); }}>{L("إلغاء", "Cancel")}</Button>
            </div>
          </form>
        </Card>
      )}

      {contests.length === 0 ? (
        <EmptyState
          title={L("مفيش مسابقات لسه", "No contests yet")}
          action={<Button size="sm" onClick={() => setShowForm(true)}>{L("اعمل أول مسابقة", "Create the first contest")}</Button>}
        >
          {L("المسابقات بتخلي الطلاب يتنافسوا وبتظهر تلقائيًا في صفحة أكاديميتك العامة.", "Contests let students compete and appear automatically on your public academy page.")}
        </EmptyState>
      ) : (
        <div className="stack">
          {contests.map((c) => {
            const st = contestStatus(c);
            const open = resultsFor === String(c.id);
            return (
              <Card key={String(c.id)}>
                <div className="row-between" style={{ alignItems: "flex-start" }}>
                  <div>
                    <div className="row" style={{ marginBottom: ".25rem" }}>
                      <h3 className="card-title" style={{ marginBottom: 0 }}>{c.title}</h3>
                      <Badge tone={st.tone}>{L(st.label, st.labelEn)}</Badge>
                    </div>
                    {c.description && <p className="small muted" style={{ marginBottom: ".35rem" }}>{c.description}</p>}
                    <div className="row small muted" style={{ gap: ".9rem" }}>
                      <span>{L("تبدأ:", "Starts:")} {arDateTime(c.startsAt)}</span>
                      <span>{L("تنتهي:", "Ends:")} {arDateTime(c.endsAt)}</span>
                      <span>{L("المدة:", "Length:")} {num(c.durationMin)} {L("دقيقة", "minutes")}</span>
                      <span>{L("الأسئلة:", "Questions:")} {num(c.questionsCount)}</span>
                      <span>{L("الدرجة:", "Mark:")} {num(c.totalPoints)}</span>
                      <span>{L("المشاركين:", "Entrants:")} {num(c.entrants)}</span>
                    </div>
                    {c.prize && <p className="small" style={{ marginTop: ".4rem" }}>{L("الجائزة:", "Prize:")} <strong>{c.prize}</strong></p>}
                  </div>
                  <div className="row" style={{ gap: ".35rem", flexWrap: "wrap" }}>
                    <Button
                      size="sm"
                      variant={open ? "soft" : "ghost"}
                      onClick={() => (open ? setResultsFor("") : loadResults(String(c.id)))}
                    >
                      {open ? L("إخفاء لوحة الصدارة", "Hide the leaderboard") : L("لوحة الصدارة", "Leaderboard")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => editContest(c)}>{L("تعديل", "Edit")}</Button>
                    <Button size="sm" variant="ghost" onClick={() => togglePublish(c)}>
                      {c.published === false ? L("نشر", "Publish") : L("إخفاء", "Hide")}
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => removeContest(c)}>{L("حذف", "Delete")}</Button>
                  </div>
                </div>

                {open && (
                  <div style={{ marginTop: ".9rem" }}>
                    <hr className="divider" />
                    <div className="row-between" style={{ marginBottom: ".4rem" }}>
                      <strong className="small">{L("لوحة الصدارة", "Leaderboard")}</strong>
                      <span className="tiny muted">{L("الترتيب بالدرجة ثم بأسرع تسليم", "Ranked by score, then by the fastest submission")}</span>
                    </div>
                    {resultsLoading && <Loading text={L("بجيب النتائج…", "Loading the results…")} />}
                    {resultsError && <ErrorBox message={errorMessage(resultsError)} onRetry={() => loadResults(String(c.id))} />}
                    {!resultsLoading && !resultsError && results && (
                      results.length === 0 ? (
                        <EmptyState title={L("لسه محدش دخل المسابقة", "Nobody has entered the contest yet")}>{L("أول ما الطلاب يبدؤوا هتلاقي نتايجهم هنا.", "Once the students start, their results show here.")}</EmptyState>
                      ) : (
                        <div className="table-wrap">
                          <table className="table" style={{ minWidth: 520 }}>
                            <thead>
                              <tr><th>{L("الترتيب", "Rank")}</th><th>{L("الطالب", "Student")}</th><th>{L("الدرجة", "Score")}</th><th>{L("التسليم", "Submitted")}</th><th>{L("البداية", "Started")}</th></tr>
                            </thead>
                            <tbody>
                              {results.map((r, i) => (
                                <tr key={i}>
                                  <td className="bold">{r.rank ? (r.rank === 1 ? "🥇" : r.rank === 2 ? "🥈" : r.rank === 3 ? "🥉" : `#${num(r.rank)}`) : "—"}</td>
                                  <td>{r.name || "—"}</td>
                                  <td className="tabular">{num(r.score)} / {num(r.total)}</td>
                                  <td className="small muted">{r.submittedAt ? arDateTime(r.submittedAt) : L("لم يسلّم", "did not submit")}</td>
                                  <td className="small muted">{arDate(r.startedAt)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
        <p className="small muted">
          {L("المسابقات المنشورة بتظهر تلقائيًا في", "Published contests show automatically in")} <Link href="/dashboard/builder/" className="bold" style={{ color: "var(--brand)" }}>{L("متجر الأكاديمية", "the academy store")}</Link> {L("وفي صفحة", "and on the")} <Link href="/contests" className="bold" style={{ color: "var(--brand)" }}>{L("المسابقات", "contests")}</Link> {L("", "page")}.
        </p>
      </Card>
    </div>
  );
}
