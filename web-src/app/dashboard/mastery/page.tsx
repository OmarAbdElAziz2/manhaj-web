"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { Badge, Button, Card, EmptyState, Field, Input, Loading, Notice, PageHeader, ProgressBar, Select, Tabs } from "@/components/ui";

type Any = any;

const LEVEL_TONE: Record<string, any> = { excellent: "ok", good: "brand", review: "warn", weak: "danger", none: "default" };
const KINDS: Any[] = [
  { key: "topic", label: "موضوع" },
  { key: "skill", label: "مهارة" },
  { key: "concept", label: "مفهوم" },
  { key: "objective", label: "هدف تعليمي" },
  { key: "unit", label: "وحدة معرفية" },
];

export default function MasteryPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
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
      setMsg("اتضافت.");
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const removeSkill = async (id: string) => {
    if (!window.confirm("تحذف المهارة؟ الربط بيها في الدروس والأسئلة هيشيلها.")) return;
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
      setMsg("ربط الدرس اتحفظ.");
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || loading) return <Loading />;

  return (
    <div className="stack">
      <PageHeader
        title="خريطة الإتقان"
        subtitle="إتقان كل طالب لكل موضوع، محسوب من كل محاولاته (مش من امتحان واحد) مع وزن للحداثة ودرجة ثقة في التقدير."
        actions={<Tabs tabs={[{ id: "map", label: "خريطة المنهج" }, { id: "skills", label: "المهارات والربط" }]} active={tab} onChange={(t) => setTab(t as Any)} />}
      />

      {err && <Notice tone="error">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      {tab === "map" && (
        <>
          {!report || (report.topics || []).length === 0 ? (
            <Card>
              <EmptyState title="لسه مفيش مهارات متصنّفة">روح تاب «المهارات والربط»، اعمل موضوعاتك واربط الدروس والأسئلة بيها — بعدها الخريطة هتتحسب لوحدها.</EmptyState>
            </Card>
          ) : (
            <>
              <Card>
                <h2 className="card-title">أصعب الموضوعات على الطلاب</h2>
                <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                  {(report.hardest || []).map((t: Any) => (
                    <div key={t.skillId}>
                      <div className="row-between small">
                        <span>{t.name} <span className="tiny muted">({t.kindLabel})</span></span>
                        <strong>{t.avg != null ? `${t.avg}٪` : "—"}</strong>
                      </div>
                      <ProgressBar value={t.avg ?? 0} />
                    </div>
                  ))}
                </div>
                {(report.needReteach || []).length > 0 && (
                  <Notice tone="warn">محتاجة إعادة شرح: {report.needReteach.join(" • ")}</Notice>
                )}
              </Card>

              <Card>
                <h2 className="card-title">كل الموضوعات</h2>
                {(report.topics || []).every((t: Any) => t.avg == null) && (
                  <p className="tiny muted" style={{ marginTop: ".4rem" }}>
                    الأرقام بتظهر بعد ما تربط أسئلة امتحان بمهارة، ويدخل الطالب الامتحان. المحاولات القديمة قبل الربط مش بتتحسب.
                  </p>
                )}
                <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                  {(report.topics || []).map((t: Any) => (
                    <div key={t.skillId} className="item-edit">
                      <div className="row-between">
                        <strong className="small">{t.name} <span className="tiny muted">({t.kindLabel})</span></strong>
                        <Badge tone={LEVEL_TONE[t.level?.key] || "default"}>{t.avg != null ? `${t.avg}٪ — ${t.level?.label}` : "مفيش بيانات"}</Badge>
                      </div>
                      {(t.struggling || []).length > 0 && (
                        <div className="tiny muted" style={{ marginTop: ".25rem" }}>
                          محتاجين دعم: {(t.struggling || []).map((s: Any) => s.name).join(" • ")}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </Card>

              <Card>
                <h2 className="card-title">الطلاب (الأضعف الأول)</h2>
                <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                  {(report.students || []).filter((s: Any) => s.overall != null).slice(0, 40).map((s: Any) => (
                    <div key={s.studentId} className="row-between small">
                      <span>{s.name}</span>
                      <span className="row" style={{ gap: ".4rem" }}>
                        <Badge tone={LEVEL_TONE[s.overall >= 85 ? "excellent" : s.overall >= 70 ? "good" : s.overall >= 50 ? "review" : "weak"]}>{s.overall}٪</Badge>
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
            <h2 className="card-title">إضافة موضوع / مهارة</h2>
            <div className="grid-3" style={{ marginTop: ".6rem" }}>
              <Field label="الاسم"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثال: قوانين نيوتن" /></Field>
              <Field label="النوع">
                <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                  {KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
                </Select>
              </Field>
              <Field label="الكورس (اختياري)">
                <Select value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
                  <option value="">كل الكورسات</option>
                  {courses.map((c: Any) => <option key={c._id} value={c._id}>{c.title}</option>)}
                </Select>
              </Field>
            </div>
            <div className="row" style={{ marginTop: ".7rem" }}>
              <Button onClick={addSkill} disabled={busy === "add" || !form.name.trim()}>{busy === "add" ? "بيضيف…" : "أضف"}</Button>
            </div>
          </Card>

          <Card>
            <h2 className="card-title">ربط درس بالمهارات</h2>
            <div className="grid-3" style={{ marginTop: ".6rem" }}>
              <Field label="الكورس">
                <Select value={tagCourse} onChange={(e) => { setTagCourse(e.target.value); setTagLesson(""); }}>
                  <option value="">اختار كورس</option>
                  {courses.map((c: Any) => <option key={c._id} value={c._id}>{c.title}</option>)}
                </Select>
              </Field>
              <Field label="الدرس">
                <Select value={tagLesson} onChange={(e) => setTagLesson(e.target.value)} disabled={!tagCourse}>
                  <option value="">اختار درس</option>
                  {lessonsOfCourse.map((l: Any) => <option key={l._id} value={l._id}>{l.title}</option>)}
                </Select>
              </Field>
              <Field label="المهارات">
                <div className="stack-sm" style={{ maxHeight: 180, overflow: "auto" }}>
                  {skills.length === 0 && <span className="tiny muted">لسه مفيش مهارات — ضيف من فوق.</span>}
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
              <Button onClick={saveLessonTags} disabled={!tagLesson || busy === "tag"}>{busy === "tag" ? "بيحفظ…" : "احفظ الربط"}</Button>
            </div>
          </Card>

          <Card>
            <h2 className="card-title">المهارات ({skills.length})</h2>
            {skills.length === 0 ? (
              <EmptyState title="مفيش مهارات لسه">ابدأ بموضوع أو مهارة واحدة، واربط بيها الدروس والأسئلة.</EmptyState>
            ) : (
              <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                {skills.map((sk: Any) => (
                  <div key={sk._id} className="row-between small">
                    <span>{sk.name} <span className="tiny muted">({KINDS.find((k) => k.key === sk.kind)?.label || sk.kind})</span></span>
                    <Button variant="ghost" onClick={() => removeSkill(sk._id)} disabled={busy === sk._id}>حذف</Button>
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
