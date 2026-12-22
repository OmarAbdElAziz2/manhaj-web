"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, Select, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;
type Section = { id: string; type: string; visible: boolean; props: Any };

const SECTION_LABEL_EN: Record<string, { name: string; hint: string }> = {
  hero: { name: "Hero", hint: "the first thing a student sees" },
  trust: { name: "Numbers you trust", hint: "students, courses, rating" },
  categories: { name: "Categories", hint: "subjects or tracks" },
  courses: { name: "Courses", hint: "pulled from your courses automatically" },
  about: { name: "About the teacher", hint: "a short bio and a photo" },
  testimonials: { name: "Student reviews", hint: "social proof" },
  faq: { name: "FAQ", hint: "fewer questions before buying" },
  blog: { name: "Articles", hint: "content that shows up on Google" },
  cta: { name: "Sign-up call", hint: "an action bar" },
  newsletter: { name: "Newsletter", hint: "collect emails" },
};

const SECTION_LABEL: Record<string, { name: string; hint: string }> = {
  hero: { name: "الواجهة", hint: "أول حاجة الطالب يشوفها" },
  trust: { name: "أرقام تثق فيها", hint: "طلاب، كورسات، تقييم" },
  categories: { name: "التصنيفات", hint: "مواد أو مسارات" },
  courses: { name: "الكورسات", hint: "بيتسحب تلقائي من كورساتك" },
  about: { name: "عن المدرس", hint: "نبذة وصورة" },
  testimonials: { name: "آراء الطلاب", hint: "شهادات اجتماعية" },
  faq: { name: "أسئلة متكررة", hint: "أقلل أسئلة قبل الشراء" },
  blog: { name: "مقالات", hint: "محتوى للظهور في جوجل" },
  cta: { name: "دعوة للتسجيل", hint: "شريط إجراء" },
  newsletter: { name: "نشرة بريدية", hint: "اجمع إيميلات" },
};

export default function SiteEditor() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const { auth, ready } = useRequireAuth(["teacher"]);
  const [site, setSite] = useState<Any>(null);
  const [templates, setTemplates] = useState<Any[]>([]);
  const [tenant, setTenant] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState<"sections" | "brand" | "seo" | "template">("sections");
  const [sel, setSel] = useState<string>("");
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [busy, setBusy] = useState(false);
  const timer = useRef<any>(null);

  const load = useCallback(async () => {
    try {
      const res = await api<Any>("/site");
      setSite(res.site);
      setTemplates(res.templates || []);
      setTenant(res.tenant || null);
      setSel((s) => s || res.site?.sections?.[0]?.id || "");
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (ready && auth) load(); }, [ready, auth, load]);

  // اختيار أول قسم تلقائيًا — عشان المحرر يفتح جاهز للتعديل
  useEffect(() => {
    if (!sel && site?.sections?.length) setSel(site.sections[0].id);
  }, [sel, site]);

  const persist = useCallback(async (next: Any) => {
    setSave("saving");
    try {
      const res = await api<Any>("/site", { method: "PATCH", body: next });
      setSite((s: Any) => ({ ...s, ...res.site }));
      setSave("saved");
      setTimeout(() => setSave("idle"), 1500);
    } catch (e: any) {
      setErr(errorMessage(e));
      setSave("error");
    }
  }, []);

  const patchSite = (patch: Any, immediate = false) => {
    setSite((s: Any) => {
      const next = { ...s, ...patch };
      clearTimeout(timer.current);
      if (immediate) persist({ sections: next.sections, template: next.template, brandColor: next.brandColor, accentColor: next.accentColor, logoText: next.logoText, heroImage: next.heroImage, seo: next.seo });
      else timer.current = setTimeout(() => persist({ sections: next.sections, template: next.template, brandColor: next.brandColor, accentColor: next.accentColor, logoText: next.logoText, heroImage: next.heroImage, seo: next.seo }), 700);
      return next;
    });
  };

  const setSections = (sections: Section[], immediate = false) => patchSite({ sections }, immediate);

  const patchSection = (id: string, props: Any) => {
    const sections = (site.sections || []).map((s: Section) => (s.id === id ? { ...s, props: { ...s.props, ...props } } : s));
    setSections(sections);
  };

  const move = (id: string, dir: -1 | 1) => {
    const list = [...(site.sections || [])];
    const i = list.findIndex((s) => s.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setSections(list, true);
  };

  const addSection = (type: string) => {
    const id = Math.random().toString(36).slice(2, 9);
    const defaults: Any = {
      hero: {
        eyebrow: L("منصة تعليمية", "An educational platform"),
        title: tenant?.name || L("أكاديميتك", "Your academy"),
        subtitle: L("اكتب سطر تعريفي قصير", "Write a short one-line introduction"),
        primaryLabel: L("الكورسات", "Courses"), primaryHref: "#courses",
      },
      trust: {
        items: [
          { value: L("١٠٠+", "100+"), label: L("طالب", "students") },
          { value: L("٤.٨", "4.8"), label: L("تقييم", "rating") },
        ],
      },
      categories: { title: L("التصنيفات", "Categories"), items: [{ title: L("رياضيات", "Maths"), hint: L("كل المراحل", "every stage") }] },
      courses: { title: L("الكورسات", "Courses"), limit: 6 },
      about: {
        title: L("عن المدرس", "About the teacher"),
        body: L("اكتب نبذتك هنا", "Write your bio here"),
        bullets: [L("خبرة سنوات", "Years of experience"), L("متابعة مستمرة", "Continuous follow-up")],
      },
      testimonials: { title: L("آراء الطلاب", "Student reviews"), items: [{ name: L("طالب", "A student"), text: L("شرح ممتاز", "Excellent explanation"), rating: 5 }] },
      faq: { title: L("أسئلة متكررة", "Frequently asked questions"), items: [{ q: L("إزاي أشترك؟", "How do I subscribe?"), a: L("من صفحة الكورس.", "From the course page.") }] },
      blog: { title: L("مقالات", "Articles"), items: [{ title: L("أول مقال", "The first article"), excerpt: L("مقدمة قصيرة", "A short introduction"), tag: L("مقال", "article") }] },
      cta: { title: L("ابدأ دلوقتي", "Start now"), body: L("سجّل واختار كورسك", "Sign up and pick your course"), label: L("سجّل", "Sign up"), href: "#join" },
      newsletter: { title: L("خليك على اطلاع", "Stay in the loop"), body: L("ابعت إيميلك", "Send your email") },
    };
    const sections = [...(site.sections || []), { id, type, visible: true, props: defaults[type] || {} }];
    setSections(sections, true);
    setSel(id);
    setTab("sections");
  };

  const removeSection = (id: string) => {
    const sections = (site.sections || []).filter((s: Section) => s.id !== id);
    setSections(sections, true);
    setSel(sections[0]?.id || "");
  };

  const publish = async () => {
    setBusy(true);
    setErr("");
    try {
      await persist({ sections: site.sections, template: site.template, brandColor: site.brandColor, accentColor: site.accentColor, logoText: site.logoText, heroImage: site.heroImage, seo: site.seo });
      await api("/site/publish", { method: "POST", body: {} });
      setMsg(L("الموقع اتنشر ✓ — الطلاب بيشوفوا النسخة دي دلوقتي.", "The site is published ✓ — students see this version now."));
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const unpublish = async () => {
    setBusy(true);
    try {
      await api("/site/unpublish", { method: "POST", body: {} });
      setMsg(L("الموقع اتقفل — مش ظاهر للطلاب.", "The site is off — students cannot see it."));
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally { setBusy(false); }
  };

  const revert = async () => {
    if (!window.confirm(L("ترجع لآخر نسخة منشورة؟ التعديلات اللي مش منشورة هتتمسح.", "Go back to the last published version? The unpublished changes will be lost."))) return;
    await load();
    setMsg(L("رجعت لآخر نسخة منشورة.", "Back to the last published version."));
  };

  const current = useMemo(() => (site?.sections || []).find((s: Section) => s.id === sel), [site, sel]);
  const dirty = useMemo(() => {
    if (!site) return false;
    const pub = site.publishedSections;
    if (!pub) return true;
    // مقارنة بالمحتوى المهم بس — الشكل الداخلي ممكن يختلف بعد إعادة التطبيع
    const norm = (list: any[]) => JSON.stringify((list || []).map((x: Section) => ({ type: x.type, visible: x.visible !== false, props: x.props })));
    return norm(pub) !== norm(site.sections);
  }, [site]);

  if (!ready || loading) return <Loading />;
  if (!site) return <ErrorBox message={err || L("مقدرناش نجيب بيانات الموقع", "We could not load the site data")} onRetry={load} />;

  const publicUrl = `https://manhaj-eta.vercel.app/s/${tenant?.slug || ""}`;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{L("موقع الأكاديمية", "The academy site")}</h1>
          <p>{L("ابنِ صفحتك بنفسك: قوالب، أقسام تتضاف وتتشال وتتظبط، وهوية خاصة بيك.", "Build your own page: templates, sections you add, remove and reorder, and a look that is yours.")}</p>
        </div>
        <div className="row" style={{ flexWrap: "wrap", gap: ".5rem" }}>
          <span className={`save-pill ${save}`}>{save === "saving" ? L("بيتحفظ…", "Saving…") : save === "saved" ? L("اتحفظ ✓", "Saved ✓") : save === "error" ? L("مشكلة", "Problem") : ""}</span>
          <a className="btn btn-ghost btn-sm" href={publicUrl} target="_blank" rel="noreferrer">{L("شوف الموقع", "View the site")}</a>
          {site.published ? (
            <>
              <Button size="sm" variant="ghost" onClick={unpublish} disabled={busy}>{L("إيقاف النشر", "Unpublish")}</Button>
              <Button size="sm" onClick={publish} disabled={busy}>{dirty ? L("نشر التعديلات", "Publish the changes") : L("منشور", "Published")}</Button>
            </>
          ) : (
            <Button size="sm" onClick={publish} disabled={busy}>{L("نشر الموقع", "Publish the site")}</Button>
          )}
        </div>
      </div>

      {err && <ErrorBox message={err} onRetry={load} />}
      {msg && <Notice>{msg}</Notice>}
      {dirty && site.published && (
        <Notice tone="warn">
          {L("فيه تعديلات مش منشورة.", "There are unpublished changes.")} <button className="add-btn" onClick={revert}>{L("تراجع لآخر نسخة منشورة", "Back to the last published version")}</button>
        </Notice>
      )}
      {!site.published && <Notice tone="warn">{L("الموقع لسه مش منشور — الطلاب مش هيشوفوه لحد ما تنشر.", "The site is not published yet — students will not see it until you publish.")}</Notice>}

      <div className="tabs">
        {[
          { id: "sections", label: L("الأقسام", "Sections") },
          { id: "brand", label: L("الهوية", "Brand") },
          { id: "seo", label: "SEO" },
          { id: "template", label: L("القالب", "Template") },
        ].map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id as any)}>{t.label}</button>
        ))}
      </div>

      {tab === "sections" && (
        <div className="builder-grid">
          <div className="stack">
            <Card>
              <div className="row-between"><h2 className="card-title">{L("أقسام الصفحة", "Page sections")}</h2><span className="tiny muted">{(site.sections || []).length} {L("قسم", "sections")}</span></div>
              <div className="stack-sm">
                {(site.sections || []).map((s: Section, i: number) => (
                  <div className={`section-row ${sel === s.id ? "active" : ""}`} key={s.id} onClick={() => setSel(s.id)}>
                    <span className="drag-handle">⋮⋮</span>
                    <div style={{ flex: 1 }}>
                      <strong className="small">{(locale === "ar" ? SECTION_LABEL[s.type] : SECTION_LABEL_EN[s.type])?.name || s.type}</strong>
                      <div className="tiny muted">{(locale === "ar" ? SECTION_LABEL[s.type] : SECTION_LABEL_EN[s.type])?.hint}</div>
                    </div>
                    <button className="icon-btn" title={L("لأعلى", "Move up")} onClick={(e) => { e.stopPropagation(); move(s.id, -1); }} disabled={i === 0}>↑</button>
                    <button className="icon-btn" title={L("لتحت", "Move down")} onClick={(e) => { e.stopPropagation(); move(s.id, 1); }} disabled={i === site.sections.length - 1}>↓</button>
                    <button className="icon-btn" title={s.visible ? L("إخفاء", "Hide") : L("إظهار", "Show")} onClick={(e) => { e.stopPropagation(); setSections(site.sections.map((x: Section) => x.id === s.id ? { ...x, visible: !x.visible } : x), true); }}>
                      {s.visible ? "👁" : "🚫"}
                    </button>
                    <button className="icon-btn danger" title={L("حذف", "Delete")} onClick={(e) => { e.stopPropagation(); removeSection(s.id); }}>✕</button>
                  </div>
                ))}
              </div>
              <div className="add-row" style={{ marginTop: ".7rem" }}>
                {Object.entries(SECTION_LABEL).map(([type, l]) => (
                  <button className="add-btn" key={type} onClick={() => addSection(type)}>+ {(locale === "ar" ? l : SECTION_LABEL_EN[type])?.name || type}</button>
                ))}
              </div>
            </Card>
          </div>

          <div className="builder-editor">
            {current ? (
              <SectionEditor
                section={current}
                onPatch={(p: Any) => patchSection(current.id, p)}
                onToggle={(v: boolean) => setSections(site.sections.map((x: Section) => x.id === current.id ? { ...x, visible: v } : x), true)}
                onRemove={() => removeSection(current.id)}
              />
            ) : (
              <Card><p className="muted small">{L("اختار قسم من الشمال تعدّله.", "Pick a section on the left to edit it.")}</p></Card>
            )}
          </div>
        </div>
      )}

      {tab === "brand" && (
        <div className="settings-grid">
          <Card>
            <h2 className="card-title">{L("الهوية", "Brand")}</h2>
            <Field label={L("حرف/نص الشعار", "Logo letter or text")}><Input value={site.logoText} maxLength={3} onChange={(e) => patchSite({ logoText: e.target.value })} /></Field>
            <Field label={L("لون العلامة", "Brand colour")}><Input type="color" value={site.brandColor} onChange={(e) => patchSite({ brandColor: e.target.value }, true)} style={{ height: 44 }} /></Field>
            <Field label={L("لون التمييز", "Accent colour")}><Input type="color" value={site.accentColor} onChange={(e) => patchSite({ accentColor: e.target.value }, true)} style={{ height: 44 }} /></Field>
            <Field label={L("صورة الواجهة (لينك)", "Hero image (link)")}><Input dir="ltr" value={site.heroImage} onChange={(e) => patchSite({ heroImage: e.target.value })} placeholder="https://…" /></Field>
          </Card>
          <Card>
            <h2 className="card-title">{L("معاينة الألوان", "Colour preview")}</h2>
            <div style={{ background: site.brandColor, color: "#fff", borderRadius: 12, padding: 16, marginBottom: 8 }}>{L("زر رئيسي", "Primary button")}</div>
            <div style={{ background: site.accentColor, color: "#1b1430", borderRadius: 12, padding: 16 }}>{L("لون التمييز", "Accent colour")}</div>
          </Card>
        </div>
      )}

      {tab === "seo" && (
        <Card>
          <h2 className="card-title">{L("الظهور في جوجل", "How it shows on Google")}</h2>
          <p className="tiny muted">{L("العنوان والوصف اللي بيظهروا في نتائج البحث.", "The title and description that show in search results.")}</p>
          <Field label={L("عنوان الصفحة", "Page title")}><Input value={site.seo?.title || ""} onChange={(e) => patchSite({ seo: { ...site.seo, title: e.target.value } })} /></Field>
          <Field label={L("الوصف", "Description")}><Textarea rows={3} value={site.seo?.description || ""} onChange={(e) => patchSite({ seo: { ...site.seo, description: e.target.value } })} /></Field>
          <Field label={L("كلمات مفتاحية", "Keywords")} hint={L("فاصلة بين كل كلمة", "separate them with commas")}><Input value={site.seo?.keywords || ""} onChange={(e) => patchSite({ seo: { ...site.seo, keywords: e.target.value } })} /></Field>
          <Field label={L("صورة المشاركة (OG)", "Share image (OG)")}><Input dir="ltr" value={site.seo?.ogImage || ""} onChange={(e) => patchSite({ seo: { ...site.seo, ogImage: e.target.value } })} /></Field>
          <div className="seo-preview">
            <div className="tiny muted">{publicUrl.replace("https://", "")}</div>
            <div style={{ color: "#1a0dab", fontSize: "1.05rem" }}>{site.seo?.title || tenant?.name}</div>
            <div className="small muted">{site.seo?.description}</div>
          </div>
        </Card>
      )}

      {tab === "template" && (
        <div className="settings-grid">
          {templates.map((t: Any) => (
            <Card key={t.id} className={`template-card ${site.template === t.id ? "active" : ""}`}>
              <div className="template-swatch" style={{ background: t.bg, borderColor: t.brand }}>
                <span style={{ background: t.brand }} />
                <span style={{ background: t.accent }} />
                <span style={{ background: t.ink }} />
              </div>
              <strong>{t.name}</strong>
              <div className="tiny muted">{t.hint}</div>
              <Button size="sm" variant={site.template === t.id ? "soft" : "ghost"} onClick={() => patchSite({ template: t.id }, true)}>
                {site.template === t.id ? L("مستخدم", "In use") : L("استخدم القالب", "Use this template")}
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function SectionEditor({ section, onPatch, onToggle, onRemove }: { section: Section; onPatch: (p: Any) => void; onToggle: (v: boolean) => void; onRemove: () => void }) {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const p = section.props || {};
  const list = (key: string, fields: { k: string; label: string; area?: boolean }[]) => {
    const items = Array.isArray(p[key]) ? p[key] : [];
    return (
      <div className="stack-sm">
        {items.map((it: Any, i: number) => (
          <div className="item-edit" key={i}>
            {fields.map((f) => (
              <Field key={f.k} label={f.label}>
                {f.area ? (
                  <Textarea rows={2} value={it[f.k] || ""} onChange={(e) => onPatch({ [key]: items.map((x: Any, j: number) => (j === i ? { ...x, [f.k]: e.target.value } : x)) })} />
                ) : (
                  <Input value={it[f.k] ?? ""} onChange={(e) => onPatch({ [key]: items.map((x: Any, j: number) => (j === i ? { ...x, [f.k]: f.k === "rating" ? Number(e.target.value) : e.target.value } : x)) })} />
                )}
              </Field>
            ))}
            <button className="add-btn" onClick={() => onPatch({ [key]: items.filter((_: Any, j: number) => j !== i) })}>{L("حذف", "Delete")}</button>
          </div>
        ))}
        <button className="add-btn" onClick={() => onPatch({ [key]: [...items, Object.fromEntries(fields.map((f) => [f.k, f.k === "rating" ? 5 : ""]))] })}>+ {L("عنصر", "item")}</button>
      </div>
    );
  };

  return (
    <Card className="lesson-editor">
      <div className="row-between">
        <h2 className="card-title">{(locale === "ar" ? SECTION_LABEL[section.type] : SECTION_LABEL_EN[section.type])?.name}</h2>
        <button className="icon-btn danger" onClick={onRemove} title={L("حذف القسم", "Delete the section")}>✕</button>
      </div>

      {section.type === "hero" && (
        <>
          <Field label={L("سطر فوق العنوان", "The line above the title")}><Input value={p.eyebrow || ""} onChange={(e) => onPatch({ eyebrow: e.target.value })} /></Field>
          <Field label={L("العنوان الرئيسي", "The main title")}><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label={L("الوصف", "Description")}><Textarea rows={3} value={p.subtitle || ""} onChange={(e) => onPatch({ subtitle: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label={L("زر رئيسي", "Primary button")}><Input value={p.primaryLabel || ""} onChange={(e) => onPatch({ primaryLabel: e.target.value })} /></Field>
            <Field label={L("رابط الزر", "Button link")}><Input dir="ltr" value={p.primaryHref || ""} onChange={(e) => onPatch({ primaryHref: e.target.value })} /></Field>
          </div>
          <Field label={L("صورة الواجهة (لينك)", "Hero image (link)")}><Input dir="ltr" value={p.image || ""} onChange={(e) => onPatch({ image: e.target.value })} /></Field>
        </>
      )}

      {section.type === "trust" && <Field label={L("الأرقام", "The numbers")}>{list("items", [{ k: "value", label: L("الرقم", "The number") }, { k: "label", label: L("الوصف", "Description") }])}</Field>}

      {section.type === "categories" && (
        <>
          <Field label={L("العنوان", "Title")}><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label={L("التصنيفات", "Categories")}>{list("items", [{ k: "title", label: L("الاسم", "Name") }, { k: "hint", label: "وصف" }])}</Field>
        </>
      )}

      {section.type === "courses" && (
        <>
          <Field label={L("العنوان", "Title")}><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label={L("الوصف", "Description")}><Input value={p.subtitle || ""} onChange={(e) => onPatch({ subtitle: e.target.value })} /></Field>
          <Field label={L("أقصى عدد كورسات", "Maximum courses")}><Input inputMode="numeric" value={p.limit ?? 6} onChange={(e) => onPatch({ limit: Number(e.target.value) || 6 })} /></Field>
        </>
      )}

      {section.type === "about" && (
        <>
          <Field label={L("العنوان", "Title")}><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label={L("النص", "Text")}><Textarea rows={5} value={p.body || ""} onChange={(e) => onPatch({ body: e.target.value })} /></Field>
          <Field label={L("نقاط", "Bullets")}>{list("bullets", [{ k: "value", label: L("نقطة", "A point") }])}</Field>
        </>
      )}

      {section.type === "testimonials" && (
        <>
          <Field label={L("العنوان", "Title")}><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label={L("الآراء", "The reviews")}>{list("items", [{ k: "name", label: L("الاسم", "Name") }, { k: "text", label: "النص", area: true }, { k: "rating", label: L("التقييم ١-٥", "Rating 1-5") }])}</Field>
        </>
      )}

      {section.type === "faq" && (
        <>
          <Field label={L("العنوان", "Title")}><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label={L("الأسئلة", "The questions")}>{list("items", [{ k: "q", label: L("السؤال", "Question") }, { k: "a", label: "الإجابة", area: true }])}</Field>
        </>
      )}

      {section.type === "blog" && (
        <>
          <Field label={L("العنوان", "Title")}><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label={L("المقالات", "The articles")}>{list("items", [{ k: "title", label: L("العنوان", "Title") }, { k: "excerpt", label: "مقتطف", area: true }, { k: "tag", label: L("تصنيف", "Tag") }])}</Field>
        </>
      )}

      {section.type === "cta" && (
        <>
          <Field label={L("العنوان", "Title")}><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label={L("النص", "Text")}><Input value={p.body || ""} onChange={(e) => onPatch({ body: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label={L("نص الزر", "Button text")}><Input value={p.label || ""} onChange={(e) => onPatch({ label: e.target.value })} /></Field>
            <Field label={L("رابط الزر", "Button link")}><Input dir="ltr" value={p.href || ""} onChange={(e) => onPatch({ href: e.target.value })} /></Field>
          </div>
        </>
      )}

      {section.type === "newsletter" && (
        <>
          <Field label={L("العنوان", "Title")}><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label={L("النص", "Text")}><Input value={p.body || ""} onChange={(e) => onPatch({ body: e.target.value })} /></Field>
        </>
      )}

      <div className="toggle-row">
        <label className="toggle">
          <input type="checkbox" checked={section.visible !== false} onChange={(e) => onToggle(e.target.checked)} />
          <span>{L("ظاهر في الصفحة", "Visible on the page")}</span>
        </label>
      </div>
    </Card>
  );
}
