"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { Badge, Button, Card, EmptyState, Field, Input, Loading, Notice, PageHeader, ProgressBar, Select, Tabs } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;

const LEVEL_TONE: Record<string, any> = { excellent: "ok", good: "brand", review: "warn", weak: "danger", none: "default" };
const KINDS: Any[] = [
  { key: "topic", ar: "موضوع", en: "Topic" },
  { key: "skill", ar: "مهارة", en: "Skill" },
  { key: "concept", ar: "مفهوم", en: "Concept" },
  { key: "objective", ar: "هدف تعليمي", en: "Learning objective" },
  { key: "unit", ar: "وحدة معرفية", en: "Knowledge unit" },
];
/** أسماء المستويات جاية من السيرفر بالعربي — بنترجمها بمفتاحها */
const LEVEL_EN: Record<string, string> = { none: "No data", excellent: "Excellent", good: "Good", review: "Needs review", weak: "Weak" };
const KIND_EN: Record<string, string> = { "موضوع": "Topic", "مهارة": "Skill", "مفهوم": "Concept", "هدف تعليمي": "Learning objective", "وحدة معرفية": "Knowledge unit" };

export default function MasteryPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const P = (v: any) => (locale === "ar" ? `${v}٪` : `${v}%`);
  const levelLabel = (lv: Any) => (locale === "ar" ? (lv?.label || "مفيش بيانات") : (LEVEL_EN[lv?.key] || lv?.label || "No data"));
  const [tab, setTab] = useState<"map" | "skills">("map");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [report, setReport] = useState<Any>(null);
  const [skills, setSkills] = useState<Any[]>([]);
  const [lessonSkills, setLessonSkills] = useState<Any[]>([]);
  const [courses, setCourses] = useState<Any[]>([]);
  const [form, setForm] = useState({ name: "", kind: "topic", courseId: "" });
  const [busy, setBusy] = useState("");
  const [tagCourse, setTagCourse] = useState("");
  const [tagLesson, setTagLesson] = useState("");
  const [tagPick, setTagPick] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const [r, s, c] = await Promise.all([api<Any>("/mastery/class"), api<Any>("/skills"), api<Any>("/courses")]);
      setReport(r);
      setSkills(s.skills || []);
      setLessonSkills(s.lessonSkills || []);
      setCourses(c.courses || []);
    } catch (e) { setErr(errorMessage(e)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);

  const addSkill = async () => {
    if (!form.name.trim()) return;
    setBusy("add"); setErr(""); setMsg("");
    try {
      await api("/skills", { method: "POST", body: { name: form.name.trim(), kind: form.kind, courseId: form.courseId || null } });
      setForm({ name: "", kind: form.kind, courseId: form.courseId });
      setMsg(L("اتضافت.", "Added."));
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const removeSkill = async (id: string) => {
    if (!window.confirm(L("تحذف المهارة؟ الربط بيها في الدروس والأسئلة هيشيلها.", "Delete this skill? Its links in lessons and questions will be removed."))) return;
    setBusy(id); setErr("");
    try { await api(`/skills/${id}`, { method: "DELETE" }); await load(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const lessonsOfCourse = useMemo(() => {
    const c = courses.find((x: Any) => String(x._id) === tagCourse);
    return c?.lessons || [];
  }, [courses, tagCourse]);

  const existingTag = useMemo(() => {
    const row = lessonSkills.find((ls: Any) => String(ls.lessonId) === String(tagLesson) && String(ls.courseId) === String(tagCourse));
    return (row?.skillIds || []).map(String);
  }, [lessonSkills, tagLesson, tagCourse]);

  useEffect(() => { setTagPick(existingTag); }, [existingTag]);

  const saveLessonTags = async () => {
    setBusy("tag"); setErr(""); setMsg("");
    try {
      await api("/skills", { method: "PUT", body: { courseId: tagCourse, lessonId: tagLesson, skillIds: tagPick } });
      setMsg(L("ربط الدرس اتحفظ.", "Lesson links saved."));
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || loading) return <Loading />;

  return (
    <div className="stack">
      <PageHeader
        title={L("خريطة الإتقان", "Mastery map")}
        subtitle={L("إتقان كل طالب لكل موضوع، محسوب من كل محاولاته (مش من امتحان واحد) مع وزن للحداثة ودرجة ثقة في التقدير.", "Each student's mastery of each topic, computed from every attempt (not a single exam), weighted for recency and with a confidence level.")}
        actions={<Tabs tabs={[{ id: "map", label: L("خريطة المنهج", "Curriculum map") }, { id: "skills", label: L("المهارات والربط", "Skills & links") }]} active={tab} onChange={(t) => setTab(t as Any)} />}
      />

      {err && <Notice tone="error">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      {tab === "map" && (
        <>
          {!report || (report.topics || []).length === 0 ? (
            <Card>
              <EmptyState title={L("لسه مفيش مهارات متصنّفة", "No classified skills yet")}>{L("روح تاب «المهارات والربط»، اعمل موضوعاتك واربط الدروس والأسئلة بيها — بعدها الخريطة هتتحسب لوحدها.", "Open the Skills & links tab, create your topics and link lessons and questions to them — the map then builds itself.")}</EmptyState>
            </Card>
          ) : (
            <>
              <Card>
                <h2 className="card-title">{L("أصعب الموضوعات على الطلاب", "Hardest topics for students")}</h2>
                <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                  {(report.hardest || []).map((t: Any) => (
                    <div key={t.skillId}>
                      <div className="row-between small">
                        <span>{t.name} <span className="tiny muted">({L(t.kindLabel, KIND_EN[t.kindLabel] || t.kindLabel)})</span></span>
                        <strong>{t.avg != null ? P(t.avg) : "—"}</strong>
                      </div>
                      <ProgressBar value={t.avg ?? 0} />
                    </div>
                  ))}
                </div>
                {(report.needReteach || []).length > 0 && (
                  <Notice tone="warn">{L("محتاجة إعادة شرح:", "Needs re-teaching:")} {report.needReteach.join(" • ")}</Notice>
                )}
              </Card>

              <Card>
                <h2 className="card-title">{L("كل الموضوعات", "All topics")}</h2>
                {(report.topics || []).every((t: Any) => t.avg == null) && (
                  <p className="tiny muted" style={{ marginTop: ".4rem" }}>
                    {L("الأرقام بتظهر بعد ما تربط أسئلة امتحان بمهارة، ويدخل الطالب الامتحان. المحاولات القديمة قبل الربط مش بتتحسب.", "Numbers appear once you link exam questions to a skill and students take the exam. Attempts made before linking are not counted.")}
                  </p>
                )}
                <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                  {(report.topics || []).map((t: Any) => (
                    <div key={t.skillId} className="item-edit">
                      <div className="row-between">
                        <strong className="small">{t.name} <span className="tiny muted">({L(t.kindLabel, KIND_EN[t.kindLabel] || t.kindLabel)})</span></strong>
                        <Badge tone={LEVEL_TONE[t.level?.key] || "default"}>{t.avg != null ? `${P(t.avg)} — ${levelLabel(t.level)}` : L("مفيش بيانات", "No data")}</Badge>
                      </div>
                      {(t.struggling || []).length > 0 && (
                        <div className="tiny muted" style={{ marginTop: ".25rem" }}>
                          {L("محتاجين دعم:", "Need support:")} {(t.struggling || []).map((s: Any) => s.name).join(" • ")}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </Card>

              <Card>
                <h2 className="card-title">{L("الطلاب (الأضعف الأول)", "Students (weakest first)")}</h2>
                <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                  {(report.students || []).filter((s: Any) => s.overall != null).slice(0, 40).map((s: Any) => (
                    <div key={s.studentId} className="row-between small">
                      <span>{s.name}</span>
                      <span className="row" style={{ gap: ".4rem" }}>
                        <Badge tone={LEVEL_TONE[s.overall >= 85 ? "excellent" : s.overall >= 70 ? "good" : s.overall >= 50 ? "review" : "weak"]}>{P(s.overall)}</Badge>
                        <span className="tiny muted">{(s.weakest || []).map((w: Any) => w.name).join(" • ")}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </>
      )}

      {tab === "skills" && (
        <>
          <Card>
            <h2 className="card-title">{L("إضافة موضوع / مهارة", "Add a topic / skill")}</h2>
            <div className="grid-3" style={{ marginTop: ".6rem" }}>
              <Field label={L("الاسم", "Name")}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={L("مثال: قوانين نيوتن", "e.g. Newton's laws")} /></Field>
              <Field label={L("النوع", "Type")}>
                <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                  {KINDS.map((k) => <option key={k.key} value={k.key}>{L(k.ar, k.en)}</option>)}
                </Select>
              </Field>
              <Field label={L("الكورس (اختياري)", "Course (optional)")}>
                <Select value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
                  <option value="">{L("كل الكورسات", "All courses")}</option>
                  {courses.map((c: Any) => <option key={c._id} value={c._id}>{c.title}</option>)}
                </Select>
              </Field>
            </div>
            <div className="row" style={{ marginTop: ".7rem" }}>
              <Button onClick={addSkill} disabled={busy === "add" || !form.name.trim()}>{busy === "add" ? L("بيضيف…", "Adding…") : L("أضف", "Add")}</Button>
            </div>
          </Card>

          <Card>
            <h2 className="card-title">{L("ربط درس بالمهارات", "Link a lesson to skills")}</h2>
            <div className="grid-3" style={{ marginTop: ".6rem" }}>
              <Field label={L("الكورس", "Course")}>
                <Select value={tagCourse} onChange={(e) => { setTagCourse(e.target.value); setTagLesson(""); }}>
                  <option value="">{L("اختار كورس", "Pick a course")}</option>
                  {courses.map((c: Any) => <option key={c._id} value={c._id}>{c.title}</option>)}
                </Select>
              </Field>
              <Field label={L("الدرس", "Lesson")}>
                <Select value={tagLesson} onChange={(e) => setTagLesson(e.target.value)} disabled={!tagCourse}>
                  <option value="">{L("اختار درس", "Pick a lesson")}</option>
                  {lessonsOfCourse.map((l: Any) => <option key={l._id} value={l._id}>{l.title}</option>)}
                </Select>
              </Field>
              <Field label={L("المهارات", "Skills")}>
                <div className="stack-sm" style={{ maxHeight: 180, overflow: "auto" }}>
                  {skills.length === 0 && <span className="tiny muted">{L("لسه مفيش مهارات — ضيف من فوق.", "No skills yet — add one above.")}</span>}
                  {skills.map((sk: Any) => (
                    <label key={sk._id} className="tiny row" style={{ gap: ".35rem" }}>
                      <input
                        type="checkbox"
                        checked={tagPick.includes(String(sk._id))}
                        onChange={(e) => setTagPick((prev) => (e.target.checked ? [...prev, String(sk._id)] : prev.filter((x) => x !== String(sk._id))))}
                      />
                      {sk.name}
                    </label>
                  ))}
                </div>
              </Field>
            </div>
            <div className="row" style={{ marginTop: ".7rem" }}>
              <Button onClick={saveLessonTags} disabled={!tagLesson || busy === "tag"}>{busy === "tag" ? L("بيحفظ…", "Saving…") : L("احفظ الربط", "Save links")}</Button>
            </div>
          </Card>

          <Card>
            <h2 className="card-title">{L("المهارات", "Skills")} ({skills.length})</h2>
            {skills.length === 0 ? (
              <EmptyState title={L("مفيش مهارات لسه", "No skills yet")}>{L("ابدأ بموضوع أو مهارة واحدة، واربط بيها الدروس والأسئلة.", "Start with one topic or skill, then link lessons and questions to it.")}</EmptyState>
            ) : (
              <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                {skills.map((sk: Any) => (
                  <div key={sk._id} className="row-between small">
                    <span>{sk.name} <span className="tiny muted">({(() => { const k = KINDS.find((x) => x.key === sk.kind); return k ? L(k.ar, k.en) : sk.kind; })()})</span></span>
                    <Button variant="ghost" onClick={() => removeSkill(sk._id)} disabled={busy === sk._id}>{L("حذف", "Delete")}</Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
