"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import {
  Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, ProgressBar, Select, Textarea,
} from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import {
  COMPLETION_RULES, CURRENCIES, CURRENCY_SYMBOL, Course, DRIP_MODES, KIND_ICON, KIND_LABEL, Lesson,
  courseStats, labelEn, lessonsOf, parseDuration, priceLabel, sortByOrder, toDurationInput, unitsOf,
} from "@/lib/course";

type Op = Record<string, any>;

type DragState = { level: "chapter" | "unit" | "lesson"; id: string; parentId: string } | null;

export default function BuilderPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const { auth, ready } = useRequireAuth(["teacher"]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState<string | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"structure" | "settings">("structure");
  const [selected, setSelected] = useState<string | null>(null);
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [drag, setDrag] = useState<DragState>(null);
  const [creating, setCreating] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: "", grade: "", subject: "", price: "" });
  const editorRef = useRef<HTMLDivElement | null>(null);

  const loadCourses = useCallback(async () => {
    const res = await api<{ courses: Course[] }>("/courses");
    const list = res.courses || [];
    setCourses(list);
    // ?course=<id> في اللينك هو اللي بيحدد الكورس المفتوح — مش أول كورس في القايمة
    let want = "";
    try {
      const q = new URLSearchParams(window.location.search);
      want = q.get("course") || q.get("id") || "";
    } catch {}
    const fromUrl = want && list.some((c) => String(c._id) === String(want)) ? want : "";
    setCourseId((prev) => fromUrl || prev || list[0]?._id || null);
    return list;
  }, []);

  useEffect(() => {
    if (!ready || !auth) return;
    (async () => {
      try {
        await loadCourses();
      } catch (e: any) {
        setErr(errorMessage(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [ready, auth, loadCourses]);

  const loadCourse = useCallback(async (id: string) => {
    setLoading(true);
    setErr("");
    try {
      const res = await api<{ course: Course }>(`/courses/${id}`);
      setCourse(res.course);
      setSelected(null);
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (courseId) loadCourse(courseId);
  }, [courseId, loadCourse]);

  const op = useCallback(
    async (body: Op, opts: { replace?: boolean } = {}) => {
      if (!courseId) return null;
      setBusy(true);
      setErr("");
      try {
        const res = await api<{ course: Course }>(`/courses/${courseId}/builder`, { method: "POST", body });
        if (opts.replace !== false) setCourse(res.course);
        setSave("saved");
        setTimeout(() => setSave("idle"), 1600);
        return res.course;
      } catch (e: any) {
        setErr(errorMessage(e));
        setSave("error");
        return null;
      } finally {
        setBusy(false);
      }
    },
    [courseId]
  );

  const patchLocal = (fn: (c: Course) => Course) => {
    setCourse((prev) => (prev ? fn(prev) : prev));
    setSave("saving");
  };

  const patchLesson = async (id: string, patch: Partial<Lesson>) => {
    patchLocal((c) => ({ ...c, lessons: c.lessons.map((l) => (String(l._id) === String(id) ? { ...l, ...patch } : l)) }));
    await op({ op: "updateLesson", id, ...patch }, { replace: false });
  };

  const patchCourse = async (patch: Partial<Course>) => {
    patchLocal((c) => ({ ...c, ...patch }));
    await op({ op: "updateCourse", ...patch }, { replace: false });
  };

  const stats = useMemo(() => (course ? courseStats(course) : null), [course]);
  const current = course?.lessons.find((l) => String(l._id) === String(selected)) || null;

  const createCourse = async () => {
    if (!newCourse.title.trim()) return;
    setBusy(true);
    try {
      const res = await api<{ course: Course }>("/courses", {
        method: "POST",
        body: {
          title: newCourse.title.trim(),
          grade: newCourse.grade,
          subject: newCourse.subject,
          price: Number(newCourse.price) || 0,
        },
      });
      setCreating(false);
      setNewCourse({ title: "", grade: "", subject: "", price: "" });
      const list = await loadCourses();
      setCourseId(res.course._id);
      if (list.length <= 1) setCourse(res.course);
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  /* ----------------------------- ترتيب بالسحب ----------------------------- */
  const idsForLevel = (c: Course, level: "chapter" | "unit" | "lesson", parentId?: string) => {
    if (level === "chapter") return sortByOrder(c.chapters).map((x) => String(x._id));
    if (level === "unit") return sortByOrder(c.units).filter((u) => !parentId || String(u.chapterId) === parentId).map((x) => String(x._id));
    return sortByOrder(c.lessons).filter((l) => !parentId || String(l.unitId) === parentId).map((x) => String(x._id));
  };

  const reorderIds = (ids: string[], from: string, to: string, after = false) => {
    const next = ids.filter((x) => x !== from);
    const at = next.indexOf(to);
    if (at < 0) return ids;
    next.splice(after ? at + 1 : at, 0, from);
    return next;
  };

  const handleDrop = async (target: { level: "chapter" | "unit" | "lesson"; id: string; parentId: string }) => {
    if (!drag || !course) return setDrag(null);
    if (drag.level !== target.level) return setDrag(null);
    if (drag.id === target.id) return setDrag(null);

    if (target.level === "lesson") {
      const moved = course.lessons.find((l) => String(l._id) === drag.id);
      if (!moved) return setDrag(null);
      if (String(moved.unitId) !== String(target.parentId)) {
        const c1 = await op({ op: "moveNode", level: "lesson", id: drag.id, parentId: target.parentId });
        if (c1) {
          const ids = idsForLevel(c1, "lesson");
          const next = reorderIds(ids, drag.id, target.id);
          await op({ op: "reorder", level: "lesson", ids: next });
        }
      } else {
        const next = reorderIds(idsForLevel(course, "lesson"), drag.id, target.id);
        await op({ op: "reorder", level: "lesson", ids: next });
      }
    } else if (target.level === "unit") {
      const moved = course.units.find((u) => String(u._id) === drag.id);
      if (!moved) return setDrag(null);
      if (String(moved.chapterId) !== String(target.parentId)) {
        const c1 = await op({ op: "moveNode", level: "unit", id: drag.id, parentId: target.parentId });
        if (c1) await op({ op: "reorder", level: "unit", ids: reorderIds(idsForLevel(c1, "unit"), drag.id, target.id) });
      } else {
        await op({ op: "reorder", level: "unit", ids: reorderIds(idsForLevel(course, "unit"), drag.id, target.id) });
      }
    } else {
      await op({ op: "reorder", level: "chapter", ids: reorderIds(idsForLevel(course, "chapter"), drag.id, target.id) });
    }
    setDrag(null);
  };

  const nudge = async (level: "chapter" | "unit" | "lesson", id: string, dir: -1 | 1) => {
    if (!course) return;
    const ids = idsForLevel(course, level);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await op({ op: "reorder", level, ids });
  };

  const addNode = async (level: "chapter" | "unit" | "lesson", parentId?: string, kind?: string) => {
    const res = await op({ op: "addNode", level, parentId, kind });
    if (res && level === "lesson") {
      const fresh = res.lessons[res.lessons.length - 1];
      setSelected(String(fresh._id));
    }
  };

  const removeNode = async (level: "chapter" | "unit" | "lesson", id: string) => {
    const label = level === "chapter" ? L("الباب", "Chapter") : level === "unit" ? L("الوحدة", "Unit") : L("الدرس", "Lesson");
    if (!window.confirm(`متأكد إنك تحذف ${label}؟ اللي جواه بيتمسح معاه.`)) return;
    if (level === "lesson" && String(selected) === String(id)) setSelected(null);
    await op({ op: "deleteNode", level, id });
  };

  const duplicate = async (level: "chapter" | "unit" | "lesson", id: string) => {
    const res = await op({ op: "duplicate", level, id });
    if (res && level === "lesson") setSelected(String((res as any).newId || selected));
  };

  const duplicateCourse = async () => {
    if (!course) return;
    const res = await op({ op: "duplicate", level: "course" });
    if (res) {
      const created = (res as any).course || res;
      await loadCourses();
      if (created?._id) setCourseId(created._id);
    }
  };

  if (!ready) return <Loading />;
  if (!auth) return <Loading text="بيحوّلك للدخول…" />;

  return (
    <div className="stack builder">
      <div className="page-head builder-head">
        <div>
          <h1>{L("باني الكورسات", "Course builder")}</h1>
          <p>{L("ابنِ كورسك بالشكل اللي تحبه: أبواب ووحدات ودروس، بالسحب والترتيب، وحفظ تلقائي.", "Build your course the way you like: chapters, units and lessons, by dragging, in order, saved automatically.")}</p>
        </div>
        <div className="row">
          <Button variant="ghost" size="sm" onClick={() => setCreating(true)}>+ {L("كورس جديد", "New course")}</Button>
          {course && (
            <Link className="btn btn-ghost btn-sm" href={`/course/?id=${course._id}`}>{L("معاينة الطالب", "The student view")}</Link>
          )}
          <span className={`save-pill ${save}`}>
            {save === "saving" ? "بيتحفظ…" : save === "saved" ? "اتحفظ ✓" : save === "error" ? "مشكلة في الحفظ" : ""}
          </span>
        </div>
      </div>

      {err && <ErrorBox message={err} onRetry={() => courseId && loadCourse(courseId)} />}

      {loading && !course && <Loading />}

      {!loading && courses.length === 0 && (
        <Card>
          <EmptyState
            title={L("مفيش كورسات لسه", "No courses yet")}
            action={<Button onClick={() => setCreating(true)}>{L("ابدأ أول كورس", "Start the first course")}</Button>}
          >
            أول خطوة: اسم الكورس، وبعدها تضيف الأبواب والوحدات والدروس.
          </EmptyState>
        </Card>
      )}

      {course && (
        <>
          <Card className="builder-toolbar">
            <div className="row" style={{ flexWrap: "wrap", gap: ".6rem" }}>
              <Select
                value={courseId || ""}
                onChange={(e) => setCourseId(e.target.value)}
                style={{ maxWidth: 260 }}
                aria-label={L("اختيار الكورس", "Pick the course")}
              >
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>{c.title}{c.published ? "" : " (مسودة)"}</option>
                ))}
              </Select>
              <div className="tabs" style={{ margin: 0 }}>
                <button className={`tab ${tab === "structure" ? "active" : ""}`} onClick={() => setTab("structure")}>{L("الهيكل", "Structure")}</button>
                <button className={`tab ${tab === "settings" ? "active" : ""}`} onClick={() => setTab("settings")}>{L("إعدادات الكورس", "Course settings")}</button>
              </div>
              <div className="row" style={{ marginInlineStart: "auto", gap: ".5rem" }}>
                <Button variant="ghost" size="sm" onClick={duplicateCourse} disabled={busy}>{L("نسخة من الكورس", "Duplicate the course")}</Button>
                <Button
                  size="sm"
                  variant={course.published ? "soft" : "primary"}
                  onClick={() => op({ op: "publishCourse", published: !course.published })}
                  disabled={busy}
                >
                  {course.published ? L("إرجاع لمسودة", "Back to draft") : L("نشر الكورس", "Publish the course")}
                </Button>
              </div>
            </div>
            {stats && (
              <div className="builder-meta">
                <span><b>{stats.chapters}</b> {L("باب", "chapters")}</span>
                <span><b>{stats.units}</b> {L("وحدة", "units")}</span>
                <span><b>{stats.lessons}</b> {L("درس", "lessons")}</span>
                <span><b>{stats.hours}</b> {L("ساعة محتوى", "hours of content")}</span>
                <span className={`pill ${course.published ? "ok" : "warn"}`}>{course.published ? L("منشور", "Published") : L("مسودة", "Draft")}</span>
                <span className="pill">{priceLabel(course, locale)}</span>
              </div>
            )}
            {stats && stats.lessons > 0 && (
              <div style={{ marginTop: ".7rem" }}>
                <div className="row-between tiny muted"><span>{L("نسبة الدروس المنشورة", "Share of published lessons")}</span><span>{stats.publishedLessons}/{stats.lessons}</span></div>
                <ProgressBar value={stats.completionPct} />
              </div>
            )}
          </Card>

          {tab === "structure" ? (
            <div className="builder-grid">
              <div className="builder-tree">
                {course.chapters.length === 0 && (
                  <Card>
                    <EmptyState
                      title={L("ابدأ بباب", "Start with a chapter")}
                      action={<Button onClick={() => addNode("chapter")}>+ {L("باب جديد", "New chapter")}</Button>}
                    >
                      الباب بيجمع وحدات، والوحدة بتجمع دروس. تقدر تسيب كورس من غير أبواب لو حابب وحدة واحدة كبيرة.
                    </EmptyState>
                  </Card>
                )}

                {sortByOrder(course.chapters).map((ch, ci) => {
                  const units = unitsOf(course, ch._id);
                  return (
                    <Card
                      key={ch._id}
                      className={`node-card chapter ${drag?.id === ch._id ? "dragging" : ""}`}
                      draggable
                      onDragStart={() => setDrag({ level: "chapter", id: ch._id, parentId: "" })}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDrop({ level: "chapter", id: ch._id, parentId: "" })}
                    >
                      <div className="node-head">
                        <span className="drag-handle" title={L("اسحب للترتيب", "Drag to reorder")}>⋮⋮</span>
                        <InlineTitle
                          value={ch.title}
                          onSave={(title) => op({ op: "updateChapter", id: ch._id, title })}
                          strong
                        />
                        <span className="tiny muted">{units.length} {L("وحدة", "units")}</span>
                        <div className="node-actions">
                          <button className="icon-btn" title={L("لأعلى", "Move up")} onClick={() => nudge("chapter", ch._id, -1)} disabled={ci === 0}>↑</button>
                          <button className="icon-btn" title={L("لتحت", "Move down")} onClick={() => nudge("chapter", ch._id, 1)} disabled={ci === course.chapters.length - 1}>↓</button>
                          <button className="icon-btn" title={L("نسخة", "Duplicate")} onClick={() => duplicate("chapter", ch._id)}>⧉</button>
                          <button className="icon-btn danger" title={L("حذف", "Delete")} onClick={() => removeNode("chapter", ch._id)}>✕</button>
                        </div>
                      </div>

                      <div className="unit-list">
                        {units.map((u, ui) => {
                          const lessons = lessonsOf(course, u._id);
                          return (
                            <div
                              key={u._id}
                              className={`node-card unit ${drag?.id === u._id ? "dragging" : ""}`}
                              draggable
                              onDragStart={(e) => { e.stopPropagation(); setDrag({ level: "unit", id: u._id, parentId: ch._id }); }}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) => { e.stopPropagation(); handleDrop({ level: "unit", id: u._id, parentId: ch._id }); }}
                            >
                              <div className="node-head">
                                <span className="drag-handle" title={L("اسحب للترتيب", "Drag to reorder")}>⋮⋮</span>
                                <InlineTitle
                                  value={u.title}
                                  onSave={(title) => op({ op: "updateUnit", id: u._id, title })}
                                />
                                <Badge tone={u.drip === "sequential" ? "brand" : "default"}>
                                  {u.drip === "sequential" ? L("بالترتيب", "Sequential") : L("مفتوحة", "Open")}
                                </Badge>
                                <div className="node-actions">
                                  <button className="icon-btn" title={L("لأعلى", "Move up")} onClick={() => nudge("unit", u._id, -1)} disabled={ui === 0}>↑</button>
                                  <button className="icon-btn" title={L("لتحت", "Move down")} onClick={() => nudge("unit", u._id, 1)} disabled={ui === units.length - 1}>↓</button>
                                  <button className="icon-btn" title={L("نسخة", "Duplicate")} onClick={() => duplicate("unit", u._id)}>⧉</button>
                                  <button className="icon-btn danger" title={L("حذف", "Delete")} onClick={() => removeNode("unit", u._id)}>✕</button>
                                </div>
                              </div>

                              <div className="lesson-list">
                                {lessons.map((l, li) => (
                                  <div
                                    key={l._id}
                                    className={`lesson-row ${String(selected) === String(l._id) ? "active" : ""} ${drag?.id === l._id ? "dragging" : ""}`}
                                    draggable
                                    onDragStart={(e) => { e.stopPropagation(); setDrag({ level: "lesson", id: l._id, parentId: u._id }); }}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={(e) => { e.stopPropagation(); handleDrop({ level: "lesson", id: l._id, parentId: u._id }); }}
                                    onClick={() => { setSelected(l._id); editorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }}
                                  >
                                    <span className="drag-handle">⋮⋮</span>
                                    <span className={`kind-chip kind-${l.kind}`}>{KIND_ICON[l.kind] || "▶"}</span>
                                    <span className="lesson-title">{l.title}</span>
                                    <span className="tiny muted tabular">{toDurationInput(l.durationSec)}</span>
                                    {l.free && <Badge tone="accent">{L("معاينة", "Preview")}</Badge>}
                                    <Badge tone={l.published ? "ok" : "warn"}>{l.published ? L("منشور", "Published") : L("مسودة", "Draft")}</Badge>
                                    <div className="node-actions" onClick={(e) => e.stopPropagation()}>
                                      <button className="icon-btn" title={L("لأعلى", "Move up")} onClick={() => nudge("lesson", l._id, -1)} disabled={li === 0}>↑</button>
                                      <button className="icon-btn" title={L("لتحت", "Move down")} onClick={() => nudge("lesson", l._id, 1)} disabled={li === lessons.length - 1}>↓</button>
                                      <button className="icon-btn" title={L("نسخة", "Duplicate")} onClick={() => duplicate("lesson", l._id)}>⧉</button>
                                      <button className="icon-btn danger" title={L("حذف", "Delete")} onClick={() => removeNode("lesson", l._id)}>✕</button>
                                    </div>
                                  </div>
                                ))}
                                <div className="add-row">
                                  <button className="add-btn" onClick={() => addNode("lesson", u._id, "video")}>+ {L("درس فيديو", "Video lesson")}</button>
                                  <button className="add-btn" onClick={() => addNode("lesson", u._id, "pdf")}>+ {L("ملف", "File")}</button>
                                  <button className="add-btn" onClick={() => addNode("lesson", u._id, "text")}>+ {L("شرح", "Explanation")}</button>
                                  <button className="add-btn" onClick={() => addNode("lesson", u._id, "quiz")}>+ {L("اختبار", "Quiz")}</button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                        <button className="add-btn wide" onClick={() => addNode("unit", ch._id)}>+ {L("وحدة في", "unit in")} «{ch.title}»</button>
                      </div>
                    </Card>
                  );
                })}

                {course.chapters.length > 0 && (
                  <button className="add-btn wide" onClick={() => addNode("chapter")}>+ {L("باب جديد", "New chapter")}</button>
                )}
              </div>

              <div className="builder-editor" ref={editorRef}>
                {current ? (
                  <LessonEditor
                    key={current._id}
                    lesson={current}
                    course={course}
                    busy={busy}
                    onPatch={(patch) => patchLesson(current._id, patch)}
                    onClose={() => setSelected(null)}
                  />
                ) : (
                  <Card className="editor-empty">
                    <strong>{L("اختار درس تعدّله", "Pick a lesson to edit")}</strong>
                    <p className="muted small">{L("من الشمال (أو من فوق على الموبايل): اضغط على أي درس تفتح محرّره — النوع، المدة، المعاينة المجانية، الشرح، وربط الاختبار.", "On the left (or above on a phone): tap any lesson to open its editor — type, duration, free preview, the explanation, and the linked quiz.")}</p>
                    <div className="hint-list">
                      <span>• {L("السحب بيغيّر الترتيب، والأسهم شغالة على الموبايل", "dragging changes the order, and the arrows work on a phone")}</span>
                      <span>• {L("كل تعديل بيتحفظ لوحده", "every change saves itself")}</span>
                      <span>• {L("«معاينة» معناها الدرس مفتوح لأي طالب قبل الاشتراك", "“Preview” means the lesson is open to any student before they subscribe")}</span>
                    </div>
                  </Card>
                )}
              </div>
            </div>
          ) : (
            <CourseSettings course={course} busy={busy} onPatch={patchCourse} />
          )}
        </>
      )}

      {creating && (
        <div className="sheet-backdrop" onClick={() => setCreating(false)}>
          <Card className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>{L("كورس جديد", "A new course")}</h2>
            <p className="muted small">{L("تقدر تغيّر أي حاجة بعدين من إعدادات الكورس.", "You can change anything later from the course settings.")}</p>
            <Field label={L("اسم الكورس", "Course name")}>
              <Input value={newCourse.title} onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })} placeholder={L("مثال: التفاضل والتكامل — الصف الثالث الثانوي", "For example: Calculus — third secondary")} />
            </Field>
            <div className="form-grid">
              <Field label={L("الصف", "Grade")}>
                <Input value={newCourse.grade} onChange={(e) => setNewCourse({ ...newCourse, grade: e.target.value })} placeholder={L("الثالث الثانوي", "Third secondary")} />
              </Field>
              <Field label={L("المادة", "Subject")}>
                <Input value={newCourse.subject} onChange={(e) => setNewCourse({ ...newCourse, subject: e.target.value })} placeholder={L("رياضيات", "Maths")} />
              </Field>
            </div>
            <Field label={L("السعر", "Price")} hint={L("سيبه صفر لو الكورس مجاني", "leave it at zero if the course is free")}>
              <Input value={newCourse.price} onChange={(e) => setNewCourse({ ...newCourse, price: e.target.value })} inputMode="numeric" placeholder="0" />
            </Field>
            <div className="form-actions">
              <Button variant="ghost" onClick={() => setCreating(false)}>{L("إلغاء", "Cancel")}</Button>
              <Button onClick={createCourse} disabled={busy || !newCourse.title.trim()}>{L("إنشاء", "Create")}</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ عنوان بيتعدل ------------------------------ */
function InlineTitle({ value, onSave, strong }: { value: string; onSave: (v: string) => void; strong?: boolean }) {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  if (!editing)
    return (
      <button className={`inline-title ${strong ? "strong" : ""}`} onClick={() => setEditing(true)} title={L("اضغط للتعديل", "Click to edit")}>
        {value || "بدون عنوان"}
      </button>
    );
  return (
    <input
      className="inline-input"
      autoFocus
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => { setEditing(false); if (text.trim() && text !== value) onSave(text.trim()); }}
      onKeyDown={(e) => {
        if (e.key === "Enter") { (e.target as HTMLInputElement).blur(); }
        if (e.key === "Escape") { setText(value); setEditing(false); }
      }}
    />
  );
}

/* ------------------------------ محرر الدرس ------------------------------ */
function LessonEditor({
  lesson, course, busy, onPatch, onClose,
}: { lesson: Lesson; course: Course; busy: boolean; onPatch: (p: Partial<Lesson>) => void; onClose: () => void }) {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [title, setTitle] = useState(lesson.title);
  const [content, setContent] = useState(lesson.content || "");
  const [videoKey, setVideoKey] = useState(lesson.videoKey || "");
  const [duration, setDuration] = useState(toDurationInput(lesson.durationSec));
  const timer = useRef<any>(null);

  const schedule = (patch: Partial<Lesson>) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onPatch(patch), 700);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <Card className="lesson-editor">
      <div className="row-between">
        <h2 className="card-title">{L("تحرير الدرس", "Edit the lesson")}</h2>
        <button className="icon-btn" onClick={onClose} title={L("إغلاق", "Close")}>✕</button>
      </div>

      <Field label={L("عنوان الدرس", "Lesson title")}>
        <Input
          value={title}
          onChange={(e) => { setTitle(e.target.value); schedule({ title: e.target.value }); }}
        />
      </Field>

      <div className="form-grid">
        <Field label={L("نوع الدرس", "Lesson type")}>
          <Select value={lesson.kind} onChange={(e) => onPatch({ kind: e.target.value as any })}>
            {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{L(v, labelEn(v))}</option>)}
          </Select>
        </Field>
        <Field label={L("المدة", "Duration")} hint={L("دقيقة:ثانية", "minutes:seconds")}>
          <Input
            value={duration}
            onChange={(e) => { setDuration(e.target.value); schedule({ durationSec: parseDuration(e.target.value) }); }}
            placeholder="12:30"
            inputMode="numeric"
          />
        </Field>
      </div>

      {(lesson.kind === "video" || lesson.kind === "pdf") && (
        <Field
          label={lesson.kind === "video" ? "لينك الفيديو" : "لينك الملف"}
          hint="YouTube / Vimeo / Drive / أي لينك مباشر — الصفحة بتعمله embed لو تقدر"
        >
          <Input
            value={videoKey}
            onChange={(e) => { setVideoKey(e.target.value); schedule({ videoKey: e.target.value }); }}
            placeholder="https://youtu.be/…"
            dir="ltr"
          />
        </Field>
      )}

      <div className="form-grid">
        <Field label={L("السماح بالتنزيل", "Allow downloading")} hint={L("لو مفعّل، الطالب يقدر يحفظ الدرس على جهازه ويذاكره أوفلاين", "when on, a student can save the lesson on their device and study offline")}>
          <Select value={lesson.allowDownload ? "1" : "0"} onChange={(e) => onPatch({ allowDownload: e.target.value === "1" } as any)}>
            <option value="0">{L("مقفول", "Off")}</option>
            <option value="1">{L("مسموح", "Allowed")}</option>
          </Select>
        </Field>
        <Field label={L("لينك نسخة صوتية (اختياري)", "Audio version link (optional)")} hint={L("لو موجود، الطالب يقدر يسمع الدرس صوت بس", "when present, a student can listen to the lesson as audio only")}>
          <Input
            defaultValue={(lesson as any).audioUrl || ""}
            onChange={(e) => schedule({ audioUrl: e.target.value } as any)}
            placeholder="https://…/lesson.mp3"
            dir="ltr"
          />
        </Field>
      </div>

      <Field label={L("شرح الدرس / نوتس", "Lesson notes")} hint={L("نص حر — بيظهر للطالب تحت الفيديو", "free text — it shows to the student under the video")}>
        <Textarea
          rows={5}
          value={content}
          onChange={(e) => { setContent(e.target.value); schedule({ content: e.target.value }); }}
          placeholder={L("اكتب أهم النقط، القوانين، أو الواجب…", "Write the key points, the formulas, or the homework…")}
        />
      </Field>

      <div className="toggle-row">
        <label className="toggle">
          <input type="checkbox" checked={!!lesson.free} onChange={(e) => onPatch({ free: e.target.checked })} />
          <span>{L("معاينة مجانية", "Free preview")}</span>
        </label>
        <label className="toggle">
          <input type="checkbox" checked={!!lesson.published} onChange={(e) => onPatch({ published: e.target.checked })} />
          <span>{L("منشور للطلاب", "Published to students")}</span>
        </label>
      </div>

      <Field label={L("شرط الإكمال", "Completion rule")}>
        <Select value={lesson.completionRule || "watch90"} onChange={(e) => onPatch({ completionRule: e.target.value })}>
          {COMPLETION_RULES.map((r) => <option key={r.id} value={r.id}>{L(r.label, labelEn(r.label))}</option>)}
        </Select>
      </Field>

      <div className="editor-links">
        {lesson.kind === "quiz" && (
          <Link className="btn btn-soft btn-sm" href={`/dashboard/exams?lesson=${lesson._id}`}>{L("افتح محرّر الاختبار", "Open the quiz editor")}</Link>
        )}
        <Link className="btn btn-ghost btn-sm" href={`/learn/lesson/?id=${lesson._id}&preview=1`}>{L("شوف الدرس كطالب", "See the lesson as a student")}</Link>
      </div>
      {busy && <div className="tiny muted">{L("بيحفظ…", "Saving…")}</div>}
    </Card>
  );
}

/* --------------------------- إعدادات الكورس --------------------------- */
function CourseSettings({ course, busy, onPatch }: { course: Course; busy: boolean; onPatch: (p: Partial<Course>) => void }) {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [f, setF] = useState({
    title: course.title || "",
    subtitle: course.subtitle || "",
    description: course.description || "",
    grade: course.grade || "",
    subject: course.subject || "",
    level: course.level || "",
    cover: course.cover || "",
    price: String(course.price ?? 0),
    currency: course.currency || "EGP",
    discountPercent: String(course.discountPercent ?? 0),
    cap: String(course.cap ?? 0),
    startsAt: (course.startsAt || "").slice(0, 10),
    endsAt: (course.endsAt || "").slice(0, 10),
    certificate: !!course.certificate,
    visibility: course.visibility || "public",
    dripMode: course.dripMode || "open",
    instructorName: course.instructor?.name || "",
    instructorBio: course.instructor?.bio || "",
  });
  const [outcomes, setOutcomes] = useState<string[]>(course.outcomes || []);
  const [faq, setFaq] = useState<{ q: string; a: string }[]>(course.faq || []);
  const timer = useRef<any>(null);

  const set = (patch: Partial<typeof f>) => {
    const next = { ...f, ...patch };
    setF(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      onPatch({
        title: next.title,
        subtitle: next.subtitle,
        description: next.description,
        grade: next.grade,
        subject: next.subject,
        level: next.level,
        cover: next.cover,
        price: Number(next.price) || 0,
        currency: next.currency,
        discountPercent: Number(next.discountPercent) || 0,
        cap: Number(next.cap) || 0,
        startsAt: next.startsAt || null,
        endsAt: next.endsAt || null,
        certificate: next.certificate,
        visibility: next.visibility as any,
        dripMode: next.dripMode,
        instructor: { name: next.instructorName, bio: next.instructorBio },
      });
    }, 700);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  const net = Math.round((Number(f.price || 0) - (Number(f.price || 0) * Number(f.discountPercent || 0)) / 100) * 100) / 100;

  return (
    <div className="settings-grid">
      <Card>
        <h2 className="card-title">{L("البيانات الأساسية", "The basics")}</h2>
        <Field label={L("اسم الكورس", "Course name")}><Input value={f.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label={L("سطر تحت الاسم", "A line under the name")}><Input value={f.subtitle} onChange={(e) => set({ subtitle: e.target.value })} placeholder={L("شرح قصير يظهر في صفحة الكورس", "a short line that shows on the course page")} /></Field>
        <Field label={L("وصف الكورس", "Course description")}><Textarea rows={4} value={f.description} onChange={(e) => set({ description: e.target.value })} /></Field>
        <div className="form-grid">
          <Field label={L("الصف", "Grade")}><Input value={f.grade} onChange={(e) => set({ grade: e.target.value })} /></Field>
          <Field label={L("المادة", "Subject")}><Input value={f.subject} onChange={(e) => set({ subject: e.target.value })} /></Field>
          <Field label={L("المستوى", "Level")}><Input value={f.level} onChange={(e) => set({ level: e.target.value })} placeholder={L("مبتدئ / متوسط / متقدم", "beginner / intermediate / advanced")} /></Field>
          <Field label={L("لينك صورة الغلاف", "Cover image link")}><Input dir="ltr" value={f.cover} onChange={(e) => set({ cover: e.target.value })} placeholder="https://…" /></Field>
        </div>
      </Card>

      <Card>
        <h2 className="card-title">{L("السعر والاشتراك", "Price and subscription")}</h2>
        <div className="form-grid">
          <Field label={L("السعر", "Price")}><Input inputMode="decimal" value={f.price} onChange={(e) => set({ price: e.target.value })} /></Field>
          <Field label={L("العملة", "Currency")}>
            <Select value={f.currency} onChange={(e) => set({ currency: e.target.value })}>
              {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{L(c.label, labelEn(c.label))}</option>)}
            </Select>
          </Field>
          <Field label={L("خصم ٪", "Discount %")}><Input inputMode="numeric" value={f.discountPercent} onChange={(e) => set({ discountPercent: e.target.value })} /></Field>
          <Field label={L("حد الاشتراك", "Enrolment cap")} hint={L("صفر = بلا حد", "zero = no limit")}><Input inputMode="numeric" value={f.cap} onChange={(e) => set({ cap: e.target.value })} /></Field>
          <Field label={L("يفتح في", "Opens on")}><Input type="date" value={f.startsAt} onChange={(e) => set({ startsAt: e.target.value })} /></Field>
          <Field label={L("يقفل في", "Closes on")}><Input type="date" value={f.endsAt} onChange={(e) => set({ endsAt: e.target.value })} /></Field>
        </div>
        <div className="price-preview">
          <span className="muted small">{L("الطالب بيدفع", "The student pays")}</span>
          <strong className="tabular">
            {net <= 0 ? L("مجاني", "Free") : `${new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-GB").format(net)} ${(f.currency || "EGP") === "EGP" ? L("ج.م", "EGP") : (CURRENCY_SYMBOL[f.currency] || "")}`}
          </strong>
          {Number(f.discountPercent) > 0 && <span className="tiny muted">بدل {new Intl.NumberFormat("ar-EG").format(Number(f.price) || 0)}</span>}
        </div>
      </Card>

      <Card>
        <h2 className="card-title">{L("الوصول والشهادة", "Access and certificate")}</h2>
        <Field label={L("طريقة فتح الدروس", "How lessons unlock")}>
          <Select value={f.dripMode} onChange={(e) => set({ dripMode: e.target.value })}>
            {DRIP_MODES.map((d) => <option key={d.id} value={d.id}>{L(d.label, labelEn(d.label))}</option>)}
          </Select>
        </Field>
        <p className="tiny muted">{(() => { const h = DRIP_MODES.find((d) => d.id === f.dripMode)?.hint; return h ? L(h, labelEn(h)) : h; })()}</p>
        <Field label={L("ظهور الكورس", "Course visibility")}>
          <Select value={f.visibility} onChange={(e) => set({ visibility: e.target.value as any })}>
            <option value="public">{L("عام — يظهر في صفحة الأكاديمية", "Public — it shows on the academy page")}</option>
            <option value="link">{L("بلينك بس — مش ظاهر في القائمة", "By link only — it is not listed")}</option>
          </Select>
        </Field>
        <label className="toggle">
          <input type="checkbox" checked={f.certificate} onChange={(e) => set({ certificate: e.target.checked })} />
          <span>{L("شهادة إتمام في آخر الكورس", "A completion certificate at the end of the course")}</span>
        </label>
        <div className="form-grid" style={{ marginTop: ".8rem" }}>
          <Field label={L("اسم المدرس", "Teacher name")}><Input value={f.instructorName} onChange={(e) => set({ instructorName: e.target.value })} /></Field>
          <Field label={L("نبذة عنه", "A short bio")}><Input value={f.instructorBio} onChange={(e) => set({ instructorBio: e.target.value })} /></Field>
        </div>
      </Card>

      <Card>
        <h2 className="card-title">{L("هيتعلم إيه؟", "What will they learn?")}</h2>
        {outcomes.map((o, i) => (
          <div className="row" key={i} style={{ marginBottom: ".4rem" }}>
            <Input
              value={o}
              onChange={(e) => {
                const next = outcomes.map((x, j) => (j === i ? e.target.value : x));
                setOutcomes(next);
                clearTimeout(timer.current);
                timer.current = setTimeout(() => onPatch({ outcomes: next }), 700);
              }}
            />
            <button className="icon-btn danger" onClick={() => { const next = outcomes.filter((_, j) => j !== i); setOutcomes(next); onPatch({ outcomes: next }); }}>✕</button>
          </div>
        ))}
        <button className="add-btn" onClick={() => { const next = [...outcomes, ""]; setOutcomes(next); }}>+ {L("نقطة", "point")}</button>
      </Card>

      <Card>
        <h2 className="card-title">{L("أسئلة متكررة", "FAQ")}</h2>
        {faq.map((item, i) => (
          <div className="faq-edit" key={i}>
            <Input placeholder={L("السؤال", "Question")} value={item.q} onChange={(e) => {
              const next = faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x));
              setFaq(next); clearTimeout(timer.current); timer.current = setTimeout(() => onPatch({ faq: next }), 700);
            }} />
            <Textarea rows={2} placeholder={L("الإجابة", "Answer")} value={item.a} onChange={(e) => {
              const next = faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x));
              setFaq(next); clearTimeout(timer.current); timer.current = setTimeout(() => onPatch({ faq: next }), 700);
            }} />
          </div>
        ))}
        <button className="add-btn" onClick={() => setFaq([...faq, { q: "", a: "" }])}>+ {L("سؤال", "question")}</button>
      </Card>

      {busy && <Notice tone="warn">{L("بيحفظ التعديلات…", "Saving the changes…")}</Notice>}
    </div>
  );
}
