"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { money, moneyLabel } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type NoticeState = { tone: "ok" | "error" | "warn"; text: string } | null;

function CourseEditorInner() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const params = useSearchParams();
  const id = params.get("id") || "";
  const { auth, ready, authed } = useRequireAuth(["teacher"]);
  const [course, setCourse] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [notice, setNotice] = useState<NoticeState>(null);
  const [busy, setBusy] = useState("");
  const [newChapter, setNewChapter] = useState("");
  const [unitDrafts, setUnitDrafts] = useState<Record<string, string>>({});
  const [lessonDrafts, setLessonDrafts] = useState<Record<string, string>>({});
  const [editLesson, setEditLesson] = useState<any>(null);
  const [content, setContent] = useState("");

  const load = useCallback(async () => {
    if (!id) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const res = await api<any>(`/courses/${id}`);
      setCourse(res.course);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (ready && authed && id) load();
  }, [ready, authed, id, load]);

  const tree = async (body: any, okText: string, busyKey = "tree") => {
    setNotice(null);
    setBusy(busyKey);
    try {
      const res = await api<any>(`/courses/${id}/tree`, { method: "POST", body });
      if (res.course) setCourse(res.course);
      setNotice({ tone: "ok", text: okText });
      return true;
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
      return false;
    } finally {
      setBusy("");
    }
  };

  const addChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChapter.trim()) return;
    const ok = await tree({ op: "add", level: "chapter", title: newChapter.trim() }, L("الباب اتضاف.", "Chapter added."));
    if (ok) setNewChapter("");
  };

  const addUnit = async (chapterId: string, e: React.FormEvent) => {
    e.preventDefault();
    const title = (unitDrafts[chapterId] || "").trim();
    if (!title) return;
    const ok = await tree({ op: "add", level: "unit", title, parentId: chapterId }, L("الوحدة اتضافت.", "Unit added."));
    if (ok) setUnitDrafts((d) => ({ ...d, [chapterId]: "" }));
  };

  const addLesson = async (unitId: string, e: React.FormEvent) => {
    e.preventDefault();
    const title = (lessonDrafts[unitId] || "").trim();
    if (!title) return;
    const ok = await tree({ op: "add", level: "lesson", title, parentId: unitId }, L("الدرس اتضاف.", "Lesson added."));
    if (ok) setLessonDrafts((d) => ({ ...d, [unitId]: "" }));
  };

  const openContent = (lesson: any) => {
    setEditLesson(lesson);
    setContent(lesson.content || "");
  };

  const saveContent = async () => {
    if (!editLesson) return;
    const ok = await tree({ op: "setContent", level: "lesson", id: editLesson._id, content }, L("محتوى الدرس اتحفظ.", "Lesson content saved."));
    if (ok) setEditLesson(null);
  };

  if (!ready || !authed) return <Loading />;
  if (!id) {
    return <EmptyState title={L("اختار كورس", "Pick a course")} action={<Link href="/dashboard/courses/" className="btn btn-primary">{L("رجوع للكورسات", "Back to the courses")}</Link>}>{L("افتح محرر المحتوى من صفحة الكورسات.", "Open the content editor from the courses page.")}</EmptyState>;
  }
  if (loading) return <Loading text={L("بجيب المحتوى…", "Loading the content…")} />;
  if (error || !course) {
    return (
      <div className="stack">
        <ErrorBox message={error ? errorMessage(error) : L("الكورس غير موجود.", "The course doesn't exist.")} onRetry={load} />
        <div><Link href="/dashboard/courses/" className="btn btn-ghost">{L("ارجع للكورسات", "Back to the courses")}</Link></div>
      </div>
    );
  }

  const chapters: any[] = course.chapters || [];
  const units: any[] = course.units || [];
  const lessons: any[] = course.lessons || [];

  return (
    <div className="stack">
      <PageHeader
        title={course.title || L("محرر الكورس", "Course editor")}
        subtitle={`${course.grade || ""} · ${moneyLabel(course.price)} · ${chapters.length} ${L("باب", "chapters")} · ${units.length} ${L("وحدة", "units")} · ${lessons.length} ${L("درس", "lessons")}`}
        actions={
          <>
            <Link href="/dashboard/courses/" className="btn btn-ghost btn-sm">{L("كل الكورسات", "All courses")}</Link>
            {course.published && auth?.tenantSlug && (
              <Link href={`/course/?id=${id}&tenant=${auth.tenantSlug}`} className="btn btn-ghost btn-sm" target="_blank">{L("صفحته العامة", "Its public page")}</Link>
            )}
            <Badge tone={course.published ? "ok" : "default"}>{course.published ? L("منشور", "Published") : L("مسودة", "Draft")}</Badge>
          </>
        }
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="grid-2" style={{ alignItems: "start", gridTemplateColumns: "minmax(0, 1.35fr) minmax(260px, .65fr)" }}>
        <div className="stack">
          <Card>
            <h2 className="card-title">{L("الأبواب والوحدات والدروس", "Chapters, units and lessons")}</h2>
            <p className="card-sub">{L("المحتوى هنا محفوظ على السيرفر. الدروس الجديدة بتبدأ غير منشورة لحد ما تنشرها.", "The content here is saved on the server. New lessons start unpublished until you publish them.")}</p>
            <form onSubmit={addChapter} className="row" style={{ marginTop: ".8rem" }}>
              <Input value={newChapter} onChange={(e) => setNewChapter(e.target.value)} placeholder={L("اسم باب جديد، مثال: الباب الأول", "New chapter name, e.g. Chapter one")} style={{ flex: 1 }} />
              <Button type="submit" disabled={busy === "tree" || !newChapter.trim()}>{L("+ باب", "+ Chapter")}</Button>
            </form>
          </Card>

          {chapters.length === 0 ? (
            <EmptyState title={L("مفيش أبواب لسه", "No chapters yet")}>{L("ابدأ بإضافة أول باب من فوق، وبعدها ضيف وحدات ودروس.", "Start by adding the first chapter above, then add units and lessons.")}</EmptyState>
          ) : (
            chapters.map((ch: any) => {
              const chUnits = units.filter((u: any) => String(u.chapterId) === String(ch._id));
              return (
                <Card key={ch._id}>
                  <div className="row-between" style={{ marginBottom: ".7rem" }}>
                    <div className="row">
                      <span className="avatar">{L("ب", "C")}</span>
                      <strong>{ch.title}</strong>
                    </div>
                    <div className="row">
                      <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "chapter", id: ch._id, direction: "up" }, L("اتحرك لفوق.", "Moved up."))}>↑</Button>
                      <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "chapter", id: ch._id, direction: "down" }, L("اتحرك لتحت.", "Moved down."))}>↓</Button>
                      <Button size="sm" variant="danger" disabled={busy === "tree"} onClick={() => tree({ op: "delete", level: "chapter", id: ch._id }, L("الباب اتحذف.", "Chapter deleted."))}>{L("حذف", "Delete")}</Button>
                    </div>
                  </div>

                  {chUnits.map((u: any) => {
                    const unitLessons = lessons.filter((l: any) => String(l.unitId) === String(u._id));
                    return (
                      <div key={u._id} className="card card-flat" style={{ padding: ".85rem", background: "var(--surface-2)", marginBottom: ".7rem" }}>
                        <div className="row-between">
                          <div className="row">
                            <span className="avatar avatar-accent">{L("و", "U")}</span>
                            <strong className="small">{u.title}</strong>
                          </div>
                          <div className="row">
                            <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "unit", id: u._id, direction: "up" }, L("الوحدة اتحركت.", "Unit moved."))}>↑</Button>
                            <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "unit", id: u._id, direction: "down" }, L("الوحدة اتحركت.", "Unit moved."))}>↓</Button>
                            <Button size="sm" variant="danger" disabled={busy === "tree"} onClick={() => tree({ op: "delete", level: "unit", id: u._id }, L("الوحدة اتحذفت.", "Unit deleted."))}>{L("حذف", "Delete")}</Button>
                          </div>
                        </div>

                        <div style={{ margin: ".6rem 0" }}>
                          {unitLessons.length === 0 ? (
                            <p className="tiny muted">{L("مفيش دروس في الوحدة دي.", "No lessons in this unit.")}</p>
                          ) : (
                            unitLessons.map((l: any) => (
                              <div key={l._id} className="card card-flat" style={{ padding: ".6rem .75rem", marginBottom: ".4rem" }}>
                                <div className="row-between">
                                  <div className="row" style={{ gap: ".45rem" }}>
                                    <Badge tone={l.published ? "ok" : "default"}>{l.published ? L("منشور", "Published") : L("مسودة", "Draft")}</Badge>
                                    {l.free && <Badge tone="accent">{L("مجاني", "Free")}</Badge>}
                                    <span className="small bold">{l.title}</span>
                                  </div>
                                  <div className="row" style={{ gap: ".25rem" }}>
                                    <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "lesson", id: l._id, direction: "up" }, L("الدرس اتحرك.", "Lesson moved."))}>↑</Button>
                                    <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "lesson", id: l._id, direction: "down" }, L("الدرس اتحرك.", "Lesson moved."))}>↓</Button>
                                    <Button size="sm" variant="soft" onClick={() => openContent(l)}>{L("المحتوى", "Content")}</Button>
                                    <Button
                                      size="sm"
                                      variant={l.published ? "ghost" : "primary"}
                                      disabled={busy === "tree"}
                                      onClick={() => tree({ op: "publishLesson", level: "lesson", id: l._id, published: !l.published }, l.published ? L("اتلغى النشر.", "Unpublished.") : L("الدرس اتنشر.", "Lesson published."))}
                                    >
                                      {l.published ? L("إلغاء النشر", "Unpublish") : L("نشر", "Publish")}
                                    </Button>
                                    <Button size="sm" variant="danger" disabled={busy === "tree"} onClick={() => tree({ op: "delete", level: "lesson", id: l._id }, L("الدرس اتحذف.", "Lesson deleted."))}>{L("حذف", "Delete")}</Button>
                                  </div>
                                </div>
                                {l.content && <p className="tiny muted" style={{ marginTop: ".35rem" }}>{String(l.content).slice(0, 120)}{String(l.content).length > 120 ? "…" : ""}</p>}
                              </div>
                            ))
                          )}
                        </div>

                        <form onSubmit={(e) => addLesson(u._id, e)} className="row" style={{ gap: ".4rem" }}>
                          <Input
                            value={lessonDrafts[u._id] || ""}
                            onChange={(e) => setLessonDrafts((d) => ({ ...d, [u._id]: e.target.value }))}
                            placeholder={L("عنوان درس جديد", "New lesson title")}
                            style={{ flex: 1, padding: ".5rem .7rem" }}
                          />
                          <Button type="submit" size="sm" variant="soft" disabled={busy === "tree" || !(lessonDrafts[u._id] || "").trim()}>{L("+ درس", "+ Lesson")}</Button>
                        </form>
                      </div>
                    );
                  })}

                  <form onSubmit={(e) => addUnit(ch._id, e)} className="row" style={{ gap: ".4rem" }}>
                    <Input
                      value={unitDrafts[ch._id] || ""}
                      onChange={(e) => setUnitDrafts((d) => ({ ...d, [ch._id]: e.target.value }))}
                      placeholder={L("اسم وحدة جديدة، مثال: الوحدة ١ — الفيزياء الذرية", "New unit name, e.g. Unit 1 — Atomic physics")}
                      style={{ flex: 1, padding: ".5rem .7rem" }}
                    />
                    <Button type="submit" size="sm" variant="soft" disabled={busy === "tree" || !(unitDrafts[ch._id] || "").trim()}>{L("+ وحدة", "+ Unit")}</Button>
                  </form>
                </Card>
              );
            })
          )}
        </div>

        <div className="stack">
          {editLesson && (
            <Card>
              <div className="row-between" style={{ marginBottom: ".5rem" }}>
                <h2 className="card-title">{L("محتوى:", "Content:")} {editLesson.title}</h2>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditLesson(null)}>{L("إغلاق", "Close")}</button>
              </div>
              <Field label={L("نص الدرس / المذكرة", "Lesson text / notes")}>
                <Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={12} placeholder={L("اكتب شرح الدرس هنا...", "Write the lesson explanation here...")} />
              </Field>
              <div className="form-actions">
                <Button onClick={saveContent} disabled={busy === "tree"}>{L("حفظ المحتوى", "Save the content")}</Button>
              </div>
            </Card>
          )}

          <Card>
            <h2 className="card-title">{L("إعدادات الكورس", "Course settings")}</h2>
            <dl className="kv" style={{ marginTop: ".6rem" }}>
              <dt>{L("الحالة", "Status")}</dt><dd>{course.published ? L("منشور", "Published") : L("مسودة", "Draft")}</dd>
              <dt>{L("السعر", "Price")}</dt><dd>{moneyLabel(course.price)}</dd>
              <dt>{L("الصف", "Grade")}</dt><dd>{course.grade || "—"}</dd>
              <dt>{L("المادة", "Subject")}</dt><dd>{course.subject || "—"}</dd>
              <dt>{L("عدد الدروس", "Lessons")}</dt><dd>{lessons.length}</dd>
              <dt>{L("الامتحانات", "Exams")}</dt><dd>{course.exams?.length || "—"}</dd>
            </dl>
            <p className="tiny muted" style={{ marginTop: ".7rem" }}>
              {L("رفع الفيديو وملفات PDF مش موصول بتخزين حقيقي في النسخة الحالية. المحتوى النصي والدروس والامتحانات شغالين على السيرفر.", "Video and PDF uploads aren't wired to real storage in the current version. Text content, lessons and exams all work on the server.")}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function CourseEditorPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CourseEditorInner />
    </Suspense>
  );
}
