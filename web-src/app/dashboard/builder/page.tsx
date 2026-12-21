"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { SITE_DEFAULT_CONTENT } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Textarea } from "@/components/ui";
import { Guard } from "@/components/Guard";

const CONTENT_FIELDS: { key: keyof typeof SITE_DEFAULT_CONTENT; label: string; multiline?: boolean }[] = [
  { key: "headline", label: "العنوان الرئيسي" },
  { key: "subheadline", label: "الوصف المختصر", multiline: true },
  { key: "ctaText", label: "نص زر الدعوة" },
  { key: "coursesTitle", label: "عنوان قسم الكورسات" },
  { key: "aboutTitle", label: "عنوان قسم عن المدرس" },
  { key: "aboutText", label: "نبذة عن المدرس", multiline: true },
  { key: "contactTitle", label: "عنوان قسم التواصل" },
  { key: "contactText", label: "نص التواصل", multiline: true },
];

export default function BuilderPage() {
  const { ready, authed, denied } = useRequireAuth(["teacher"]);
  const [tenant, setTenant] = useState<any>(null);
  const [content, setContent] = useState<any>({ ...SITE_DEFAULT_CONTENT });
  const [published, setPublished] = useState(false);
  const [brandColor, setBrandColor] = useState("#0e5c4a");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "warn"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<any>("/tenant");
      const t = res.tenant;
      setTenant(t);
      if (t) {
        const site = t.site || {};
        setPublished(!!site.published);
        setBrandColor(site.brandColor || t.brandColor || "#0e5c4a");
        setContent({ ...SITE_DEFAULT_CONTENT, ...(site.content || {}) });
      }
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setSaving(true);
    try {
      const nextSite = {
        ...(tenant?.site || {}),
        published,
        content,
        brandColor,
      };
      const res = await api<any>("/tenant", {
        method: "PATCH",
        body: { site: nextSite, brandColor },
      });
      if (res.tenant) setTenant(res.tenant);
      setNotice({ tone: "ok", text: "باني الموقع اتحفظ على السيرفر." });
    } catch (err) {
      setNotice({ tone: "error", text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel="المدرس">{null}</Guard>;
  }
  if (loading) return <Loading text="بجيب إعدادات الموقع…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;
  if (!tenant) {
    return <EmptyState title="مفيش أكاديمية مرتبطة بحسابك" action={<Link href="/auth/" className="btn btn-primary btn-sm">تسجيل الدخول</Link>}>اتأكد إن حسابك تابع لأكاديمية صحيحة.</EmptyState>;
  }

  const slug = tenant.slug || "";
  return (
    <div className="stack">
      <PageHeader
        title="باني الموقع"
        subtitle={`عدّل محتوى صفحة الأكاديمية العامة · ${slug ? `${slug}.minhaj.app` : ""}`}
        actions={
          <>
            <Button variant="ghost" onClick={load} disabled={saving}>تحديث</Button>
            {slug && <Link href={`/s/${slug}/`} className="btn btn-ghost btn-sm" target="_blank">معاينة المتجر</Link>}
          </>
        }
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="grid-2" style={{ alignItems: "start", gridTemplateColumns: "minmax(0, 1.2fr) minmax(260px, .8fr)" }}>
        <Card>
          <h2 className="card-title">محتوى الصفحة</h2>
          <p className="card-sub" style={{ marginBottom: ".8rem" }}>النصوص دي بتظهر في متجر الأكاديمية العامة للطلاب وأولياء الأمور.</p>
          <form onSubmit={save} className="stack-sm">
            <div className="form-grid">
              {CONTENT_FIELDS.map((f) => (
                <div key={f.key} style={f.multiline ? { gridColumn: "1 / -1" } : undefined}>
                  <Field label={f.label}>
                    {f.multiline ? (
                      <Textarea
                        rows={3}
                        value={content[f.key] ?? ""}
                        onChange={(e) => setContent({ ...content, [f.key]: e.target.value })}
                      />
                    ) : (
                      <Input
                        value={content[f.key] ?? ""}
                        onChange={(e) => setContent({ ...content, [f.key]: e.target.value })}
                      />
                    )}
                  </Field>
                </div>
              ))}
              <Field label="لون الهوية">
                <div className="row">
                  <input
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    style={{ width: 48, height: 40, border: "1px solid var(--line)", borderRadius: 10, background: "var(--surface)" }}
                    aria-label="لون الهوية"
                  />
                  <Input value={brandColor} onChange={(e) => setBrandColor(e.target.value)} dir="ltr" style={{ flex: 1 }} />
                </div>
              </Field>
            </div>
            <label className="row small" style={{ cursor: "pointer" }}>
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
              نشر الموقع العام للطلاب
            </label>
            <div className="form-actions">
              <Button type="submit" disabled={saving}>{saving ? "بيحفظ…" : "حفظ التعديلات"}</Button>
              <Button type="button" variant="ghost" onClick={() => { setContent({ ...SITE_DEFAULT_CONTENT }); setBrandColor("#0e5c4a"); }}>
                استرجاع النص الافتراضي
              </Button>
            </div>
          </form>
        </Card>

        <div className="stack">
          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="card-title">معاينة مباشرة</h2>
              <Badge tone={published ? "ok" : "warn"}>{published ? "منشور" : "مسودة"}</Badge>
            </div>
            <div style={{ background: "var(--surface-2)", borderRadius: "1rem", padding: "1rem" }}>
              <div style={{ color: brandColor, fontWeight: 800, fontSize: "1.05rem" }}>{content.headline || "عنوان الأكاديمية"}</div>
              <p className="small muted" style={{ marginTop: ".4rem" }}>{content.subheadline}</p>
              <span className="btn btn-primary btn-sm" style={{ marginTop: ".8rem", background: brandColor, pointerEvents: "none" }}>
                {content.ctaText || "ابدأ"}
              </span>
              <hr className="divider" />
              <div className="small bold">{content.coursesTitle}</div>
              <div className="small muted" style={{ marginTop: ".5rem" }}>{content.aboutTitle}</div>
              <p className="tiny muted">{content.aboutText}</p>
              <div className="small bold" style={{ marginTop: ".6rem" }}>{content.contactTitle}</div>
              <p className="tiny muted">{content.contactText}</p>
            </div>
          </Card>
          <Card>
            <h2 className="card-title">أقسام الصفحة</h2>
            <p className="small muted" style={{ marginTop: ".4rem", lineHeight: 1.9 }}>
              الصفحة العامة بتبدأ ببانر المدرس، بعدها الكورسات المنشورة، ثم عن المدرس والتواصل، وآخر حاجة المسابقات المفتوحة.
            </p>
            <div className="row" style={{ marginTop: ".8rem" }}>
              <Link href="/dashboard/themes/" className="btn btn-soft btn-sm">تغيير القالب</Link>
              <Link href="/dashboard/settings/" className="btn btn-ghost btn-sm">الإعدادات</Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
