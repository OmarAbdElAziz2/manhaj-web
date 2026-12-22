"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, fieldError } from "@/lib/api";
import { money, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, PageHeader, Select } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

const GRADES = ["الأول الثانوي", "الثاني الثانوي", "الثالث الثانوي", "الإعدادي", "الابتدائي"];

export default function CoursesPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", subtitle: "", grade: GRADES[2], subject: "فيزياء", price: "0", published: false });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<any>("/courses");
      setCourses(res.courses || []);
      if ((res.courses || []).length === 0) setShowForm(true);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await api("/courses", {
        method: "POST",
        body: {
          title: form.title.trim(),
          subtitle: form.subtitle.trim(),
          grade: form.grade,
          subject: form.subject.trim(),
          price: Number(form.price) || 0,
          published: form.published,
        },
      });
      setForm({ title: "", subtitle: "", grade: GRADES[2], subject: "فيزياء", price: "0", published: false });
      setShowForm(false);
      await load();
    } catch (err) {
      setFormError(err);
    } finally {
      setSaving(false);
    }
  };

  if (!ready || !authed) return <Loading />;

  return (
    <div className="stack">
      <PageHeader
        title={L("الكورسات", "Courses")}
        subtitle={loading ? "…" : `${num(courses.length)} ${L("كورس", "course(s)")} · ${num(courses.filter((c) => c.published).length)} ${L("منشور", "published")}`}
        actions={
          <>
            <Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>
            <Button onClick={() => setShowForm((v) => !v)}>{showForm ? L("إغلاق", "Close") : L("كورس جديد", "New course")}</Button>
          </>
        }
      />

      {showForm && (
        <Card>
          <h2 className="card-title">{L("كورس جديد", "New course")}</h2>
          <p className="card-sub" style={{ marginBottom: ".8rem" }}>{L("الكورس الجديد بيتحفظ على السيرفر مباشرة.", "The new course is saved to the server right away.")}</p>
          {formError && <div style={{ marginBottom: ".8rem" }}><ErrorBox message={errorMessage(formError)} /></div>}
          <form onSubmit={create} className="stack-sm">
            <div className="form-grid">
              <Field label={L("اسم الكورس", "Course name")} error={fieldError(formError, "title")}>
                <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={L("مثال: الفيزياء الحديثة", "e.g. Modern physics")} required />
              </Field>
              <Field label={L("وصف قصير", "Short description")} error={fieldError(formError, "subtitle")}>
                <Input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder={L("الباب الثالث — الفيزياء الذرية", "Chapter 3 — Atomic physics")} />
              </Field>
              <Field label={L("الصف", "Grade")} error={fieldError(formError, "grade")}>
                <Select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })}>
                  {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                </Select>
              </Field>
              <Field label={L("المادة", "Subject")}>
                <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder={L("فيزياء", "Physics")} />
              </Field>
              <Field label={L("السعر (ج.م)", "Price (EGP)")} error={fieldError(formError, "price")}>
                <Input type="number" min="0" step="1" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              </Field>
            </div>
            <label className="row small" style={{ cursor: "pointer" }}>
              <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} />
              {L("نشر الكورس فورًا في المتجر", "Publish the course to the store now")}
            </label>
            <div className="form-actions">
              <Button type="submit" disabled={saving}>{saving ? L("بيحفظ…", "Saving…") : L("إنشاء الكورس", "Create course")}</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>{L("إلغاء", "Cancel")}</Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Loading text={L("بجيب كورساتك…", "Loading your courses…")} />
      ) : error ? (
        <ErrorBox message={errorMessage(error)} onRetry={load} />
      ) : courses.length === 0 ? (
        <EmptyState title={L("مفيش كورسات لسه", "No courses yet")} action={<Button onClick={() => setShowForm(true)}>{L("كورس جديد", "New course")}</Button>}>
          {L("ابدأ بكورس جديد: عنوان، وصف، وسعر — وبعدين ضيف المحتوى من محرر الكورس.", "Start with a new course: title, description and price — then add the content from the course editor.")}
        </EmptyState>
      ) : (
        <div className="grid-2">
          {courses.map((c) => (
            <Card key={c._id}>
              <div className="row-between" style={{ alignItems: "flex-start" }}>
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: ".45rem", marginBottom: ".25rem" }}>
                    <Badge tone={c.published ? "ok" : "default"}>{c.published ? L("منشور", "Published") : L("مسودة", "Draft")}</Badge>
                    <Badge>{c.grade || L("بدون صف", "No grade")}</Badge>
                  </div>
                  <h3 className="card-title clamp-2" title={c.title}>{c.title}</h3>
                  <p className="small muted">{c.subtitle || L("بدون وصف", "No description")}</p>
                </div>
                <div className="bold tabular" style={{ whiteSpace: "nowrap", color: "var(--brand)" }}>{money(c.price)} {L("ج", "EGP")}</div>
              </div>
              <div className="row small muted" style={{ margin: ".9rem 0" }}>
                <span>{c.chapters?.length || 0} {L("باب", "chapter(s)")}</span>
                <span>·</span>
                <span>{c.units?.length || 0} {L("وحدة", "unit(s)")}</span>
                <span>·</span>
                <span>{c.lessons?.length || 0} {L("درس", "lesson(s)")}</span>
              </div>
              <div className="row">
                <Link href={`/dashboard/course/?id=${c._id}`} className="btn btn-primary btn-sm">{L("تحرير المحتوى", "Edit content")}</Link>
                {c.published && (
                  <Link href={`/course/?id=${c._id}&tenant=${authSlug()}`} className="btn btn-ghost btn-sm" target="_blank">{L("صفحته العامة", "Public page")}</Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function authSlug(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = JSON.parse(window.localStorage.getItem("mh_auth") || "{}");
    return raw.tenantSlug || "";
  } catch {
    return "";
  }
}
