"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, fieldError } from "@/lib/api";
import { money, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, PageHeader, Select } from "@/components/ui";

const GRADES = ["الأول الثانوي", "الثاني الثانوي", "الثالث الثانوي", "الإعدادي", "الابتدائي"];

export default function CoursesPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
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
        title="الكورسات"
        subtitle={loading ? "…" : `${num(courses.length)} كورس · ${num(courses.filter((c) => c.published).length)} منشور`}
        actions={
          <>
            <Button variant="ghost" onClick={load}>تحديث</Button>
            <Button onClick={() => setShowForm((v) => !v)}>{showForm ? "إغلاق" : "كورس جديد"}</Button>
          </>
        }
      />

      {showForm && (
        <Card>
          <h2 className="card-title">كورس جديد</h2>
          <p className="card-sub" style={{ marginBottom: ".8rem" }}>الكورس الجديد بيتحفظ على السيرفر مباشرة.</p>
          {formError && <div style={{ marginBottom: ".8rem" }}><ErrorBox message={errorMessage(formError)} /></div>}
          <form onSubmit={create} className="stack-sm">
            <div className="form-grid">
              <Field label="اسم الكورس" error={fieldError(formError, "title")}>
                <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="مثال: الفيزياء الحديثة" required />
              </Field>
              <Field label="وصف قصير" error={fieldError(formError, "subtitle")}>
                <Input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder="الباب الثالث — الفيزياء الذرية" />
              </Field>
              <Field label="الصف" error={fieldError(formError, "grade")}>
                <Select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })}>
                  {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                </Select>
              </Field>
              <Field label="المادة">
                <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="فيزياء" />
              </Field>
              <Field label="السعر (ج.م)" error={fieldError(formError, "price")}>
                <Input type="number" min="0" step="1" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              </Field>
            </div>
            <label className="row small" style={{ cursor: "pointer" }}>
              <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} />
              نشر الكورس فورًا في المتجر
            </label>
            <div className="form-actions">
              <Button type="submit" disabled={saving}>{saving ? "بيحفظ…" : "إنشاء الكورس"}</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>إلغاء</Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Loading text="بجيب كورساتك…" />
      ) : error ? (
        <ErrorBox message={errorMessage(error)} onRetry={load} />
      ) : courses.length === 0 ? (
        <EmptyState title="مفيش كورسات لسه" action={<Button onClick={() => setShowForm(true)}>كورس جديد</Button>}>
          ابدأ بكورس جديد: عنوان، وصف، وسعر — وبعدين ضيف المحتوى من محرر الكورس.
        </EmptyState>
      ) : (
        <div className="grid-2">
          {courses.map((c) => (
            <Card key={c._id}>
              <div className="row-between" style={{ alignItems: "flex-start" }}>
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: ".45rem", marginBottom: ".25rem" }}>
                    <Badge tone={c.published ? "ok" : "default"}>{c.published ? "منشور" : "مسودة"}</Badge>
                    <Badge>{c.grade || "بدون صف"}</Badge>
                  </div>
                  <h3 className="card-title">{c.title}</h3>
                  <p className="small muted">{c.subtitle || "بدون وصف"}</p>
                </div>
                <div className="bold tabular" style={{ whiteSpace: "nowrap", color: "var(--brand)" }}>{money(c.price)} ج</div>
              </div>
              <div className="row small muted" style={{ margin: ".9rem 0" }}>
                <span>{c.chapters?.length || 0} باب</span>
                <span>·</span>
                <span>{c.units?.length || 0} وحدة</span>
                <span>·</span>
                <span>{c.lessons?.length || 0} درس</span>
              </div>
              <div className="row">
                <Link href={`/dashboard/course/?id=${c._id}`} className="btn btn-primary btn-sm">تحرير المحتوى</Link>
                {c.published && (
                  <Link href={`/course/?id=${c._id}&tenant=${authSlug()}`} className="btn btn-ghost btn-sm" target="_blank">صفحته العامة</Link>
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
