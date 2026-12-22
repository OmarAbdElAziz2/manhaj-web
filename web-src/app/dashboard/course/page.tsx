"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { money, moneyLabel } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Textarea } from "@/components/ui";

type NoticeState = { tone: "ok" | "error" | "warn"; text: string } | null;

function CourseEditorInner() {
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
    const ok = await tree({ op: "add", level: "chapter", title: newChapter.trim() }, "الباب اتضاف.");
    if (ok) setNewChapter("");
  };

  const addUnit = async (chapterId: string, e: React.FormEvent) => {
    e.preventDefault();
    const title = (unitDrafts[chapterId] || "").trim();
    if (!title) return;
    const ok = await tree({ op: "add", level: "unit", title, parentId: chapterId }, "الوحدة اتضافت.");
    if (ok) setUnitDrafts((d) => ({ ...d, [chapterId]: "" }));
  };

  const addLesson = async (unitId: string, e: React.FormEvent) => {
    e.preventDefault();
    const title = (lessonDrafts[unitId] || "").trim();
    if (!title) return;
    const ok = await tree({ op: "add", level: "lesson", title, parentId: unitId }, "الدرس اتضاف.");
    if (ok) setLessonDrafts((d) => ({ ...d, [unitId]: "" }));
  };

  const openContent = (lesson: any) => {
    setEditLesson(lesson);
    setContent(lesson.content || "");
  };

  const saveContent = async () => {
    if (!editLesson) return;
    const ok = await tree({ op: "setContent", level: "lesson", id: editLesson._id, content }, "محتوى الدرس اتحفظ.");
    if (ok) setEditLesson(null);
  };

  if (!ready || !authed) return <Loading />;
  if (!id) {
    return <EmptyState title="اختار كورس" action={<Link href="/dashboard/courses/" className="btn btn-primary">رجوع للكورسات</Link>}>افتح محرر المحتوى من صفحة الكورسات.</EmptyState>;
  }
  if (loading) return <Loading text="بجيب المحتوى…" />;
  if (error || !course) {
    return (
      <div className="stack">
        <ErrorBox message={error ? errorMessage(error) : "الكورس غير موجود."} onRetry={load} />
        <div><Link href="/dashboard/courses/" className="btn btn-ghost">ارجع للكورسات</Link></div>
      </div>
    );
  }

  const chapters: any[] = course.chapters || [];
  const units: any[] = course.units || [];
  const lessons: any[] = course.lessons || [];

  return (
    <div className="stack">
      <PageHeader
        title={course.title || "محرر الكورس"}
        subtitle={`${course.grade || ""} · ${moneyLabel(course.price)} · ${chapters.length} باب · ${units.length} وحدة · ${lessons.length} درس`}
        actions={
          <>
            <Link href="/dashboard/courses/" className="btn btn-ghost btn-sm">كل الكورسات</Link>
            {course.published && auth?.tenantSlug && (
              <Link href={`/course/?id=${id}&tenant=${auth.tenantSlug}`} className="btn btn-ghost btn-sm" target="_blank">صفحته العامة</Link>
            )}
            <Badge tone={course.published ? "ok" : "default"}>{course.published ? "منشور" : "مسودة"}</Badge>
          </>
        }
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="grid-2" style={{ alignItems: "start", gridTemplateColumns: "minmax(0, 1.35fr) minmax(260px, .65fr)" }}>
        <div className="stack">
          <Card>
            <h2 className="card-title">الأبواب والوحدات والدروس</h2>
            <p className="card-sub">المحتوى هنا محفوظ على السيرفر. الدروس الجديدة بتبدأ غير منشورة لحد ما تنشرها.</p>
            <form onSubmit={addChapter} className="row" style={{ marginTop: ".8rem" }}>
              <Input value={newChapter} onChange={(e) => setNewChapter(e.target.value)} placeholder="اسم باب جديد، مثال: الباب الأول" style={{ flex: 1 }} />
              <Button type="submit" disabled={busy === "tree" || !newChapter.trim()}>+ باب</Button>
            </form>
          </Card>

          {chapters.length === 0 ? (
            <EmptyState title="مفيش أبواب لسه">ابدأ بإضافة أول باب من فوق، وبعدها ضيف وحدات ودروس.</EmptyState>
          ) : (
            chapters.map((ch: any) => {
              const chUnits = units.filter((u: any) => String(u.chapterId) === String(ch._id));
              return (
                <Card key={ch._id}>
                  <div className="row-between" style={{ marginBottom: ".7rem" }}>
                    <div className="row">
                      <span className="avatar">ب</span>
                      <strong>{ch.title}</strong>
                    </div>
                    <div className="row">
                      <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "chapter", id: ch._id, direction: "up" }, "اتحرك لفوق.")}>↑</Button>
                      <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "chapter", id: ch._id, direction: "down" }, "اتحرك لتحت.")}>↓</Button>
                      <Button size="sm" variant="danger" disabled={busy === "tree"} onClick={() => tree({ op: "delete", level: "chapter", id: ch._id }, "الباب اتحذف.")}>حذف</Button>
                    </div>
                  </div>

                  {chUnits.map((u: any) => {
                    const unitLessons = lessons.filter((l: any) => String(l.unitId) === String(u._id));
                    return (
                      <div key={u._id} className="card card-flat" style={{ padding: ".85rem", background: "var(--surface-2)", marginBottom: ".7rem" }}>
                        <div className="row-between">
                          <div className="row">
                            <span className="avatar avatar-accent">و</span>
                            <strong className="small">{u.title}</strong>
                          </div>
                          <div className="row">
                            <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "unit", id: u._id, direction: "up" }, "الوحدة اتحركت.")}>↑</Button>
                            <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "unit", id: u._id, direction: "down" }, "الوحدة اتحركت.")}>↓</Button>
                            <Button size="sm" variant="danger" disabled={busy === "tree"} onClick={() => tree({ op: "delete", level: "unit", id: u._id }, "الوحدة اتحذفت.")}>حذف</Button>
                          </div>
                        </div>

                        <div style={{ margin: ".6rem 0" }}>
                          {unitLessons.length === 0 ? (
                            <p className="tiny muted">مفيش دروس في الوحدة دي.</p>
                          ) : (
                            unitLessons.map((l: any) => (
                              <div key={l._id} className="card card-flat" style={{ padding: ".6rem .75rem", marginBottom: ".4rem" }}>
                                <div className="row-between">
                                  <div className="row" style={{ gap: ".45rem" }}>
                                    <Badge tone={l.published ? "ok" : "default"}>{l.published ? "منشور" : "مسودة"}</Badge>
                                    {l.free && <Badge tone="accent">مجاني</Badge>}
                                    <span className="small bold">{l.title}</span>
                                  </div>
                                  <div className="row" style={{ gap: ".25rem" }}>
                                    <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "lesson", id: l._id, direction: "up" }, "الدرس اتحرك.")}>↑</Button>
                                    <Button size="sm" variant="ghost" disabled={busy === "tree"} onClick={() => tree({ op: "move", level: "lesson", id: l._id, direction: "down" }, "الدرس اتحرك.")}>↓</Button>
                                    <Button size="sm" variant="soft" onClick={() => openContent(l)}>المحتوى</Button>
                                    <Button
                                      size="sm"
                                      variant={l.published ? "ghost" : "primary"}
                                      disabled={busy === "tree"}
                                      onClick={() => tree({ op: "publishLesson", level: "lesson", id: l._id, published: !l.published }, l.published ? "اتلغى النشر." : "الدرس اتنشر.")}
                                    >
                                      {l.published ? "إلغاء النشر" : "نشر"}
                                    </Button>
                                    <Button size="sm" variant="danger" disabled={busy === "tree"} onClick={() => tree({ op: "delete", level: "lesson", id: l._id }, "الدرس اتحذف.")}>حذف</Button>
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
                            placeholder="عنوان درس جديد"
                            style={{ flex: 1, padding: ".5rem .7rem" }}
                          />
                          <Button type="submit" size="sm" variant="soft" disabled={busy === "tree" || !(lessonDrafts[u._id] || "").trim()}>+ درس</Button>
                        </form>
                      </div>
                    );
                  })}

                  <form onSubmit={(e) => addUnit(ch._id, e)} className="row" style={{ gap: ".4rem" }}>
                    <Input
                      value={unitDrafts[ch._id] || ""}
                      onChange={(e) => setUnitDrafts((d) => ({ ...d, [ch._id]: e.target.value }))}
                      placeholder="اسم وحدة جديدة، مثال: الوحدة ١ — الفيزياء الذرية"
                      style={{ flex: 1, padding: ".5rem .7rem" }}
                    />
                    <Button type="submit" size="sm" variant="soft" disabled={busy === "tree" || !(unitDrafts[ch._id] || "").trim()}>+ وحدة</Button>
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
                <h2 className="card-title">محتوى: {editLesson.title}</h2>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditLesson(null)}>إغلاق</button>
              </div>
              <Field label="نص الدرس / المذكرة">
                <Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={12} placeholder="اكتب شرح الدرس هنا..." />
              </Field>
              <div className="form-actions">
                <Button onClick={saveContent} disabled={busy === "tree"}>حفظ المحتوى</Button>
              </div>
            </Card>
          )}

          <Card>
            <h2 className="card-title">إعدادات الكورس</h2>
            <dl className="kv" style={{ marginTop: ".6rem" }}>
              <dt>الحالة</dt><dd>{course.published ? "منشور" : "مسودة"}</dd>
              <dt>السعر</dt><dd>{moneyLabel(course.price)}</dd>
              <dt>الصف</dt><dd>{course.grade || "—"}</dd>
              <dt>المادة</dt><dd>{course.subject || "—"}</dd>
              <dt>عدد الدروس</dt><dd>{lessons.length}</dd>
              <dt>الامتحانات</dt><dd>{course.exams?.length || "—"}</dd>
            </dl>
            <p className="tiny muted" style={{ marginTop: ".7rem" }}>
              رفع الفيديو وملفات PDF مش موصول بتخزين حقيقي في النسخة الحالية. المحتوى النصي والدروس والامتحانات شغالين على السيرفر.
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
