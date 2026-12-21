"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, Select, Textarea } from "@/components/ui";

type Any = any;
type Section = { id: string; type: string; visible: boolean; props: Any };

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
      hero: { eyebrow: "منصة تعليمية", title: tenant?.name || "أكاديميتك", subtitle: "اكتب سطر تعريفي قصير", primaryLabel: "الكورسات", primaryHref: "#courses" },
      trust: { items: [{ value: "١٠٠+", label: "طالب" }, { value: "٤.٨", label: "تقييم" }] },
      categories: { title: "التصنيفات", items: [{ title: "رياضيات", hint: "كل المراحل" }] },
      courses: { title: "الكورسات", limit: 6 },
      about: { title: "عن المدرس", body: "اكتب نبذتك هنا", bullets: ["خبرة سنوات", "متابعة مستمرة"] },
      testimonials: { title: "آراء الطلاب", items: [{ name: "طالب", text: "شرح ممتاز", rating: 5 }] },
      faq: { title: "أسئلة متكررة", items: [{ q: "إزاي أشترك؟", a: "من صفحة الكورس." }] },
      blog: { title: "مقالات", items: [{ title: "أول مقال", excerpt: "مقدمة قصيرة", tag: "مقال" }] },
      cta: { title: "ابدأ دلوقتي", body: "سجّل واختار كورسك", label: "سجّل", href: "#join" },
      newsletter: { title: "خليك على اطلاع", body: "ابعت إيميلك" },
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
      setMsg("الموقع اتنشر ✓ — الطلاب بيشوفوا النسخة دي دلوقتي.");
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
      setMsg("الموقع اتقفل — مش ظاهر للطلاب.");
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally { setBusy(false); }
  };

  const revert = async () => {
    if (!window.confirm("ترجع لآخر نسخة منشورة؟ التعديلات اللي مش منشورة هتتمسح.")) return;
    await load();
    setMsg("رجعت لآخر نسخة منشورة.");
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
  if (!site) return <ErrorBox message={err || "مقدرناش نجيب بيانات الموقع"} onRetry={load} />;

  const publicUrl = `https://manhaj-eta.vercel.app/s/${tenant?.slug || ""}`;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>موقع الأكاديمية</h1>
          <p>ابنِ صفحتك بنفسك: قوالب، أقسام تتضاف وتتشال وتتظبط، وهوية خاصة بيك.</p>
        </div>
        <div className="row" style={{ flexWrap: "wrap", gap: ".5rem" }}>
          <span className={`save-pill ${save}`}>{save === "saving" ? "بيتحفظ…" : save === "saved" ? "اتحفظ ✓" : save === "error" ? "مشكلة" : ""}</span>
          <a className="btn btn-ghost btn-sm" href={publicUrl} target="_blank" rel="noreferrer">شوف الموقع</a>
          {site.published ? (
            <>
              <Button size="sm" variant="ghost" onClick={unpublish} disabled={busy}>إيقاف النشر</Button>
              <Button size="sm" onClick={publish} disabled={busy}>{dirty ? "نشر التعديلات" : "منشور"}</Button>
            </>
          ) : (
            <Button size="sm" onClick={publish} disabled={busy}>نشر الموقع</Button>
          )}
        </div>
      </div>

      {err && <ErrorBox message={err} onRetry={load} />}
      {msg && <Notice>{msg}</Notice>}
      {dirty && site.published && (
        <Notice tone="warn">
          فيه تعديلات مش منشورة. <button className="add-btn" onClick={revert}>تراجع لآخر نسخة منشورة</button>
        </Notice>
      )}
      {!site.published && <Notice tone="warn">الموقع لسه مش منشور — الطلاب مش هيشوفوه لحد ما تنشر.</Notice>}

      <div className="tabs">
        {[
          { id: "sections", label: "الأقسام" },
          { id: "brand", label: "الهوية" },
          { id: "seo", label: "SEO" },
          { id: "template", label: "القالب" },
        ].map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id as any)}>{t.label}</button>
        ))}
      </div>

      {tab === "sections" && (
        <div className="builder-grid">
          <div className="stack">
            <Card>
              <div className="row-between"><h2 className="card-title">أقسام الصفحة</h2><span className="tiny muted">{(site.sections || []).length} قسم</span></div>
              <div className="stack-sm">
                {(site.sections || []).map((s: Section, i: number) => (
                  <div className={`section-row ${sel === s.id ? "active" : ""}`} key={s.id} onClick={() => setSel(s.id)}>
                    <span className="drag-handle">⋮⋮</span>
                    <div style={{ flex: 1 }}>
                      <strong className="small">{SECTION_LABEL[s.type]?.name || s.type}</strong>
                      <div className="tiny muted">{SECTION_LABEL[s.type]?.hint}</div>
                    </div>
                    <button className="icon-btn" title="لأعلى" onClick={(e) => { e.stopPropagation(); move(s.id, -1); }} disabled={i === 0}>↑</button>
                    <button className="icon-btn" title="لتحت" onClick={(e) => { e.stopPropagation(); move(s.id, 1); }} disabled={i === site.sections.length - 1}>↓</button>
                    <button className="icon-btn" title={s.visible ? "إخفاء" : "إظهار"} onClick={(e) => { e.stopPropagation(); setSections(site.sections.map((x: Section) => x.id === s.id ? { ...x, visible: !x.visible } : x), true); }}>
                      {s.visible ? "👁" : "🚫"}
                    </button>
                    <button className="icon-btn danger" title="حذف" onClick={(e) => { e.stopPropagation(); removeSection(s.id); }}>✕</button>
                  </div>
                ))}
              </div>
              <div className="add-row" style={{ marginTop: ".7rem" }}>
                {Object.entries(SECTION_LABEL).map(([type, l]) => (
                  <button className="add-btn" key={type} onClick={() => addSection(type)}>+ {l.name}</button>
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
              <Card><p className="muted small">اختار قسم من الشمال تعدّله.</p></Card>
            )}
          </div>
        </div>
      )}

      {tab === "brand" && (
        <div className="settings-grid">
          <Card>
            <h2 className="card-title">الهوية</h2>
            <Field label="حرف/نص الشعار"><Input value={site.logoText} maxLength={3} onChange={(e) => patchSite({ logoText: e.target.value })} /></Field>
            <Field label="لون العلامة"><Input type="color" value={site.brandColor} onChange={(e) => patchSite({ brandColor: e.target.value }, true)} style={{ height: 44 }} /></Field>
            <Field label="لون التمييز"><Input type="color" value={site.accentColor} onChange={(e) => patchSite({ accentColor: e.target.value }, true)} style={{ height: 44 }} /></Field>
            <Field label="صورة الواجهة (لينك)"><Input dir="ltr" value={site.heroImage} onChange={(e) => patchSite({ heroImage: e.target.value })} placeholder="https://…" /></Field>
          </Card>
          <Card>
            <h2 className="card-title">معاينة الألوان</h2>
            <div style={{ background: site.brandColor, color: "#fff", borderRadius: 12, padding: 16, marginBottom: 8 }}>زر رئيسي</div>
            <div style={{ background: site.accentColor, color: "#1b1430", borderRadius: 12, padding: 16 }}>لون التمييز</div>
          </Card>
        </div>
      )}

      {tab === "seo" && (
        <Card>
          <h2 className="card-title">الظهور في جوجل</h2>
          <p className="tiny muted">العنوان والوصف اللي بيظهروا في نتائج البحث.</p>
          <Field label="عنوان الصفحة"><Input value={site.seo?.title || ""} onChange={(e) => patchSite({ seo: { ...site.seo, title: e.target.value } })} /></Field>
          <Field label="الوصف"><Textarea rows={3} value={site.seo?.description || ""} onChange={(e) => patchSite({ seo: { ...site.seo, description: e.target.value } })} /></Field>
          <Field label="كلمات مفتاحية" hint="فاصلة بين كل كلمة"><Input value={site.seo?.keywords || ""} onChange={(e) => patchSite({ seo: { ...site.seo, keywords: e.target.value } })} /></Field>
          <Field label="صورة المشاركة (OG)"><Input dir="ltr" value={site.seo?.ogImage || ""} onChange={(e) => patchSite({ seo: { ...site.seo, ogImage: e.target.value } })} /></Field>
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
                {site.template === t.id ? "مستخدم" : "استخدم القالب"}
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function SectionEditor({ section, onPatch, onToggle, onRemove }: { section: Section; onPatch: (p: Any) => void; onToggle: (v: boolean) => void; onRemove: () => void }) {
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
            <button className="add-btn" onClick={() => onPatch({ [key]: items.filter((_: Any, j: number) => j !== i) })}>حذف</button>
          </div>
        ))}
        <button className="add-btn" onClick={() => onPatch({ [key]: [...items, Object.fromEntries(fields.map((f) => [f.k, f.k === "rating" ? 5 : ""]))] })}>+ عنصر</button>
      </div>
    );
  };

  return (
    <Card className="lesson-editor">
      <div className="row-between">
        <h2 className="card-title">{SECTION_LABEL[section.type]?.name}</h2>
        <button className="icon-btn danger" onClick={onRemove} title="حذف القسم">✕</button>
      </div>

      {section.type === "hero" && (
        <>
          <Field label="سطر فوق العنوان"><Input value={p.eyebrow || ""} onChange={(e) => onPatch({ eyebrow: e.target.value })} /></Field>
          <Field label="العنوان الرئيسي"><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label="الوصف"><Textarea rows={3} value={p.subtitle || ""} onChange={(e) => onPatch({ subtitle: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label="زر رئيسي"><Input value={p.primaryLabel || ""} onChange={(e) => onPatch({ primaryLabel: e.target.value })} /></Field>
            <Field label="رابط الزر"><Input dir="ltr" value={p.primaryHref || ""} onChange={(e) => onPatch({ primaryHref: e.target.value })} /></Field>
          </div>
          <Field label="صورة الواجهة (لينك)"><Input dir="ltr" value={p.image || ""} onChange={(e) => onPatch({ image: e.target.value })} /></Field>
        </>
      )}

      {section.type === "trust" && <Field label="الأرقام">{list("items", [{ k: "value", label: "الرقم" }, { k: "label", label: "الوصف" }])}</Field>}

      {section.type === "categories" && (
        <>
          <Field label="العنوان"><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label="التصنيفات">{list("items", [{ k: "title", label: "الاسم" }, { k: "hint", label: "وصف" }])}</Field>
        </>
      )}

      {section.type === "courses" && (
        <>
          <Field label="العنوان"><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label="الوصف"><Input value={p.subtitle || ""} onChange={(e) => onPatch({ subtitle: e.target.value })} /></Field>
          <Field label="أقصى عدد كورسات"><Input inputMode="numeric" value={p.limit ?? 6} onChange={(e) => onPatch({ limit: Number(e.target.value) || 6 })} /></Field>
        </>
      )}

      {section.type === "about" && (
        <>
          <Field label="العنوان"><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label="النص"><Textarea rows={5} value={p.body || ""} onChange={(e) => onPatch({ body: e.target.value })} /></Field>
          <Field label="نقاط">{list("bullets", [{ k: "value", label: "نقطة" }])}</Field>
        </>
      )}

      {section.type === "testimonials" && (
        <>
          <Field label="العنوان"><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label="الآراء">{list("items", [{ k: "name", label: "الاسم" }, { k: "text", label: "النص", area: true }, { k: "rating", label: "التقييم ١-٥" }])}</Field>
        </>
      )}

      {section.type === "faq" && (
        <>
          <Field label="العنوان"><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label="الأسئلة">{list("items", [{ k: "q", label: "السؤال" }, { k: "a", label: "الإجابة", area: true }])}</Field>
        </>
      )}

      {section.type === "blog" && (
        <>
          <Field label="العنوان"><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label="المقالات">{list("items", [{ k: "title", label: "العنوان" }, { k: "excerpt", label: "مقتطف", area: true }, { k: "tag", label: "تصنيف" }])}</Field>
        </>
      )}

      {section.type === "cta" && (
        <>
          <Field label="العنوان"><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label="النص"><Input value={p.body || ""} onChange={(e) => onPatch({ body: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label="نص الزر"><Input value={p.label || ""} onChange={(e) => onPatch({ label: e.target.value })} /></Field>
            <Field label="رابط الزر"><Input dir="ltr" value={p.href || ""} onChange={(e) => onPatch({ href: e.target.value })} /></Field>
          </div>
        </>
      )}

      {section.type === "newsletter" && (
        <>
          <Field label="العنوان"><Input value={p.title || ""} onChange={(e) => onPatch({ title: e.target.value })} /></Field>
          <Field label="النص"><Input value={p.body || ""} onChange={(e) => onPatch({ body: e.target.value })} /></Field>
        </>
      )}

      <div className="toggle-row">
        <label className="toggle">
          <input type="checkbox" checked={section.visible !== false} onChange={(e) => onToggle(e.target.checked)} />
          <span>ظاهر في الصفحة</span>
        </label>
      </div>
    </Card>
  );
}
