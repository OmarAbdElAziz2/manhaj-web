"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Button, Card, Field, Input, Loading, Notice, Select } from "@/components/ui";
import { api, errorMessage, fieldError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, num, PLANS } from "@/lib/format";
import { SITE_TEMPLATES, PROVIDER_TYPES, STAGE_GROUPS, SUBJECT_LIST } from "@/lib/site-templates";

const SUBJECTS = ["فيزياء", "كيمياء", "أحياء", "رياضيات", "لغة عربية", "لغة إنجليزية", "دراسات", "علوم"];
const GRADES = ["الأول الثانوي", "الثاني الثانوي", "الثالث الثانوي", "الإعدادي", "الابتدائي", "كل المراحل"];
const STEPS = ["الحساب", "الباقة", "الأكاديمية", "القالب", "البراند"];
const KIND_FROM_PROVIDER: Record<string, "teacher" | "centre"> = { centre: "centre" };

function sanitizeSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

export default function StartPage() {
  const { auth, ready, signup, patchAuth } = useAuth();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [kind, setKind] = useState<"teacher" | "centre">("teacher");
  const [planId, setPlanId] = useState("free");
  const [providerType, setProviderType] = useState("teacher");
  const [academyName, setAcademyName] = useState("");
  const [subjects, setSubjects] = useState<string[]>([SUBJECT_LIST[0]]);
  const [stages, setStages] = useState<string[]>(["ثانوي ٣"]);
  const [city, setCity] = useState("");
  const [slug, setSlug] = useState("");
  const [template, setTemplate] = useState("nour");
  const [accentColor, setAccentColor] = useState("#c8912f");
  const [brandColor, setBrandColor] = useState("#0e5c4a");
  const [logo, setLogo] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<any>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "warn"; text: string } | null>(null);
  const [done, setDone] = useState(false);
  const [tried, setTried] = useState(false);
  const [published, setPublished] = useState(false);

  const plan = PLANS.find((p) => p.id === planId) || PLANS[0];
  const tplInfo = SITE_TEMPLATES.find((t) => t.id === template) || SITE_TEMPLATES[0];

  const problems = useMemo(() => {
    const p: Record<string, string> = {};
    if (step === 0) {
      if (name.trim().length < 3) p.name = "اكتب اسمك بالكامل.";
      if (!/^\d{11}$/.test(phone.trim())) p.phone = "رقم الموبايل لازم ١١ رقم.";
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) p.email = "اكتب بريد إلكتروني صحيح — هتستخدمه في الدخول.";
      if (password.length < 6) p.password = "الباسورد لازم ٦ حروف على الأقل.";
    }
    if (step === 2) {
      if (academyName.trim().length < 2) p.academyName = "اكتب اسم الأكاديمية.";
      if (slug.trim().length < 3) p.slug = "الرابط لازم ٣ حروف على الأقل.";
      if (!subjects.length) p.subjects = "اختار مادة واحدة على الأقل.";
      if (!stages.length) p.stages = "اختار مرحلة واحدة على الأقل.";
    }
    return p;
  }, [step, name, phone, email, password, academyName, slug, subjects, stages]);

  const shown: Record<string, string> = tried ? problems : {};

  const next = () => {
    setNotice(null);
    setTried(true);
    if (Object.keys(problems).length) {
      setNotice({ tone: "error", text: Object.values(problems)[0] });
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const back = () => {
    setNotice(null);
    setStep((s) => Math.max(0, s - 1));
  };

  const onLogo = (file?: File | null) => {
    if (!file) return;
    if (file.size > 400_000) {
      setNotice({ tone: "warn", text: "اللوجو كبير — اختار صورة أقل من ٤٠٠ كيلوبايت." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogo(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const create = async () => {
    setNotice(null);
    setError(null);
    setTried(true);
    if (Object.keys(problems).length) {
      setNotice({ tone: "error", text: Object.values(problems)[0] });
      return;
    }
    setBusy(true);
    try {
      const session = await signup({
        role: "teacher",
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password,
        tenantSlug: slug.trim(),
        academyName: academyName.trim(),
        providerType,
        kind: KIND_FROM_PROVIDER[providerType] || "teacher",
        subjects,
        stages,
        city: city.trim(),
      });
      const token = session.token;

      // ١) الباقة: مجانية بالكامل، وشرط النشر
      try {
        await api("/subscription/activate", { method: "POST", token, body: { plan: planId === "trial" ? "free" : planId } });
      } catch (e) {
        setNotice({ tone: "warn", text: `الحساب اتعمل، لكن تفعيل الباقة محتاج محاولة تانية من لوحة التحكم: ${errorMessage(e)}` });
      }

      // ٢) بيانات المزوّد (نوع + مواد + مراحل) للدليل العام
      try {
        await api("/provider", { method: "PATCH", token, body: { providerType, subjects, stages, city: city.trim(), bio: "" } });
      } catch { /* الحساب شغال، والبيانات تتعدل من الإعدادات */ }

      // ٣) القالب والهوية
      try {
        await api("/site", { method: "PATCH", token, body: { template, brandColor, accentColor, logoText: academyName.trim(), logo: logo || undefined } });
      } catch { /* يعدّلها من محرر الموقع */ }

      // ٤) النشر — بيعدّي على بوابة الباقة
      let published = false;
      try {
        await api("/site/publish", { method: "POST", token, body: {} });
        published = true;
      } catch (e) {
        setNotice({ tone: "warn", text: `موقعك اتعمل وهو محفوظ كمسودة، والنشر محتاج خطوة من لوحة التحكم: ${errorMessage(e)}` });
      }

      patchAuth({ tenantName: academyName.trim(), tenantSlug: slug.trim() });
      setDone(true);
      setPublished(published);
    } catch (e) {
      setError(e);
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  if (!ready) {
    return (
      <div className="pub-shell">
        <PublicHeader links={[]} />
        <main className="pub-main"><Loading /></main>
        <PublicFooter />
      </div>
    );
  }

  if (auth) {
    return (
      <div className="pub-shell">
        <PublicHeader
          links={[{ href: "/plans", label: "الباقات" }, { href: "/status", label: "الحالة" }]}
          cta={{ href: auth.role === "teacher" ? "/dashboard/" : "/me/", label: "حسابي" }}
        />
        <main className="pub-main">
          <Card style={{ maxWidth: 560, margin: "0 auto" }}>
            <h1 className="section-title">أنت داخل بالفعل</h1>
            <p className="small muted" style={{ marginTop: ".4rem" }}>
              حسابك مسجّل كـ {auth.role === "teacher" ? "مدرس" : auth.role === "parent" ? "ولي أمر" : auth.role === "platform_admin" ? "أدمن منصة" : "طالب"}.
              لو عايز تعمل أكاديمية تانية، سجّل خروج الأول.
            </p>
            <div className="row" style={{ marginTop: ".9rem" }}>
              <Link href={auth.role === "teacher" ? "/dashboard/" : auth.role === "parent" ? "/parent/" : "/learn/"} className="btn btn-primary">
                روح للوحة التحكم
              </Link>
              <Link href="/plans/" className="btn btn-ghost">الباقات</Link>
            </div>
          </Card>
        </main>
        <PublicFooter />
      </div>
    );
  }

  if (done) {
    return (
      <div className="pub-shell">
        <PublicHeader links={[{ href: "/plans", label: "الباقات" }]} cta={{ href: "/dashboard/", label: "لوحة التحكم" }} />
        <main className="pub-main">
          <Card style={{ maxWidth: 620, margin: "0 auto", textAlign: "center" }}>
            <div className="logo-mark" style={{ margin: "0 auto" }}>م</div>
            <h1 style={{ marginTop: ".8rem" }}>أكاديميتك جاهزة</h1>
            <p className="muted" style={{ marginTop: ".4rem" }}>
              {academyName} على باقة {plan.name}. من لوحة التحكم تقدر تضيف كورساتك، تعدّل القالب، وتنشر موقعك.
            </p>
            <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
              <Link href={published ? `/s/?t=${slug}` : "/dashboard/subscription/"} className="btn btn-primary">{published ? "افتح موقعي" : "فعّل الباقة وانشر"}</Link>
              <Link href="/dashboard/" className="btn btn-ghost">لوحة التحكم</Link>
            </div>
          </Card>
        </main>
        <PublicFooter />
      </div>
    );
  }

  return (
    <div className="pub-shell">
      <PublicHeader links={[{ href: "/plans", label: "الباقات" }, { href: "/status", label: "الحالة" }]} cta={{ href: "/auth/", label: "عندي حساب" }} />
      <main className="pub-main">
        <div className="page-head">
          <div>
            <h1>ابدأ أكاديميتك</h1>
            <p>خمس خطوات: حساب، باقة، بيانات الأكاديمية، قالب، وهويتك البصرية.</p>
          </div>
          <Badge tone="brand">خطوة {num(step + 1)} من {num(STEPS.length)}</Badge>
        </div>

        <div className="row" style={{ marginBottom: "1rem", gap: ".4rem" }}>
          {STEPS.map((s, i) => (
            <span
              key={s}
              className="badge"
              style={{
                background: i === step ? "var(--brand)" : i < step ? "var(--brand-soft)" : "var(--surface-2)",
                color: i === step ? "#fff" : i < step ? "var(--brand)" : "var(--muted)",
              }}
            >
              {num(i + 1)}. {s}
            </span>
          ))}
        </div>

        {notice && <div style={{ marginBottom: ".8rem" }}><Notice tone={notice.tone}>{notice.text}</Notice></div>}

        <Card>
          {step === 0 && (
            <div className="stack">
              <div>
                <h2 className="card-title">اعمل حسابك</h2>
                <p className="card-sub">حساب واحد بيدير أكاديميتك كلها.</p>
              </div>
              <div className="form-grid">
                <Field label="الاسم بالكامل" error={shown.name || fieldError(error, "name")}>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: محمود عبد الرحمن" />
                </Field>
                <Field label="رقم الموبايل" error={shown.phone || fieldError(error, "phone")}>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ""))} placeholder="01xxxxxxxxx" dir="ltr" inputMode="numeric" />
                </Field>
                <Field label="البريد الإلكتروني" hint="هتستخدمه في تسجيل الدخول" error={shown.email || fieldError(error, "email")}>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" dir="ltr" />
                </Field>
                <Field label="الباسورد" hint="٦ حروف على الأقل" error={shown.password || fieldError(error, "password")}>
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" dir="ltr" />
                </Field>
              </div>
              <Field label="إنت مين؟" hint="بيظهر في دليل المنصة، والناس تفلتر بيه">
                <Select value={providerType} onChange={(e) => setProviderType(e.target.value)}>
                  {PROVIDER_TYPES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </Select>
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="stack">
              <div>
                <h2 className="card-title">اختار باقتك</h2>
                <p className="card-sub">الباقة المجانية بتفتح كل حاجة من غير كارت. الباقات المدفوعة لسه مش متاحة للشراء.</p>
              </div>
              <div className="grid-3">
                {PLANS.filter((p) => p.id !== "trial").slice(0, 3).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => { if (!(p as any).soon) setPlanId(p.id); }}
                    disabled={(p as any).soon}
                    className="card card-flat"
                    style={{
                      textAlign: "right",
                      cursor: "pointer",
                      borderColor: planId === p.id ? "var(--brand)" : "var(--line)",
                      boxShadow: planId === p.id ? "0 0 0 2px var(--brand-soft)" : undefined,
                    }}
                  >
                    <div className="row-between">
                      <strong>{p.name}</strong>
                      {(p as any).soon ? <Badge tone="warn">قريبًا</Badge> : <Badge tone="ok">متاحة دلوقتي</Badge>}
                    </div>
                    <div style={{ margin: ".4rem 0", color: "var(--brand)", fontSize: "1.35rem" }}>
                      {p.price === 0 ? "مجانًا" : `${money(p.price)} ج`}
                    </div>
                    <div className="tiny muted">{p.students}</div>
                  </button>
                ))}
              </div>
              <Notice tone="ok">مفيش بطاقة ومفيش دفع: الباقة المجانية بتتفعّل بضغطة، والباقات المدفوعة هتتاح بعدين.</Notice>
            </div>
          )}

          {step === 2 && (
            <div className="stack">
              <div>
                <h2 className="card-title">بيانات الأكاديمية</h2>
                <p className="card-sub">اسمك، مادتك، ورابط موقعك.</p>
              </div>
              <div className="form-grid">
                <Field label="اسم الأكاديمية" error={shown.academyName || fieldError(error, "academyName")}>
                  <Input value={academyName} onChange={(e) => setAcademyName(e.target.value)} placeholder="مثال: أكاديمية الفيزياء" />
                </Field>
                <Field label="المواد" hint="اختار كل اللي بتدرّسه" error={shown.subjects}>
                  <div className="row" style={{ flexWrap: "wrap", gap: ".35rem" }}>
                    {SUBJECT_LIST.map((s) => (
                      <button key={s} type="button" onClick={() => setSubjects((cur) => cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s])}
                        className={`chip ${subjects.includes(s) ? "chip-on" : ""}`}>{s}</button>
                    ))}
                  </div>
                </Field>
                <Field label="المراحل" hint="مش مرحلة واحدة — كل اللي بتشتغل معاه" error={shown.stages}>
                  <div className="stack-sm">
                    {STAGE_GROUPS.map((g) => (
                      <div key={g.label} className="row" style={{ flexWrap: "wrap", gap: ".3rem" }}>
                        <span className="tiny muted" style={{ minWidth: 56 }}>{g.label}</span>
                        {g.items.map((st) => (
                          <button key={st} type="button" onClick={() => setStages((cur) => cur.includes(st) ? cur.filter((x) => x !== st) : [...cur, st])}
                            className={`chip ${stages.includes(st) ? "chip-on" : ""}`}>{st}</button>
                        ))}
                      </div>
                    ))}
                  </div>
                </Field>
                <Field label="المدينة (اختياري)">
                  <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="القاهرة" />
                </Field>
                <Field label="رابط الأكاديمية" hint="حروف إنجليزية وأرقام وشرطات فقط" error={shown.slug || fieldError(error, "tenantSlug")}>
                  <Input
                    value={slug}
                    onChange={(e) => setSlug(sanitizeSlug(e.target.value))}
                    placeholder="physics-academy"
                    dir="ltr"
                  />
                </Field>
              </div>
              {slug && <div className="small muted">موقعك: <span className="code-inline" dir="ltr">/s/{slug}/</span></div>}
            </div>
          )}

          {step === 3 && (
            <div className="stack">
              <div>
                <h2 className="card-title">اختار شكل موقعك</h2>
                <p className="card-sub">كل قالب تخطيط مختلف، وتقدر تغيّره في أي وقت من غير ما تفقد محتواك.</p>
              </div>
              <div className="grid-3">
                {SITE_TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => { setTemplate(t.id); setBrandColor(t.colors[1]); setAccentColor(t.colors[2]); }}
                    className={`card card-flat theme-card ${template === t.id ? "current" : ""}`}
                    style={{ textAlign: "right", cursor: "pointer" }}
                  >
                    <div className="row" style={{ gap: ".35rem" }}>
                      {t.colors.map((c) => <span key={c} className="swatch" style={{ background: c }} />)}
                    </div>
                    <strong style={{ display: "block", marginTop: ".5rem" }}>{t.name}</strong>
                    <span className="tiny muted">{t.hint}</span>
                    <span className="tiny muted" style={{ display: "block", marginTop: ".3rem" }}>الواجهة: {t.hero} · خط {t.font}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="stack">
              <div>
                <h2 className="card-title">البراند والمراجعة</h2>
                <p className="card-sub">لون البراند والشعار، وبعدها ننشئ الأكاديمية.</p>
              </div>
              <div className="form-grid">
                <Field label="لون البراند">
                  <div className="row">
                    <input type="color" value={brandColor} onChange={(e) => setBrandColor(e.target.value)} style={{ width: 56, height: 40, border: "1px solid var(--line)", borderRadius: 10, background: "var(--surface)" }} />
                    <Input value={brandColor} onChange={(e) => setBrandColor(e.target.value)} dir="ltr" />
                  </div>
                </Field>
                <Field label="الشعار (اختياري)" hint="صورة أقل من ٤٠٠ كيلوبايت">
                  <Input type="file" accept="image/*" onChange={(e) => onLogo(e.target.files?.[0])} />
                </Field>
              </div>
              {logo && (
                <div className="row">
                  <img src={logo} alt="الشعار" style={{ width: 64, height: 64, borderRadius: 16, objectFit: "cover", border: "1px solid var(--line)" }} />
                  <span className="tiny muted">تم اختيار صورة الشعار</span>
                </div>
              )}
              <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
                <div className="row-between">
                  <div>
                    <div className="small bold">{academyName || "أكاديميتك"}</div>
                    <div className="tiny muted">{subjects.join("، ")} · {stages.join("، ")} · {PROVIDER_TYPES.find((p) => p.id === providerType)?.label}</div>
                    <div className="tiny muted" dir="ltr">/s/{slug || "your-slug"}/</div>
                  </div>
                  <div className="stack-sm" style={{ alignItems: "flex-end" }}>
                    <Badge tone="brand">{plan.name}</Badge>
                    <Badge>{tplInfo.name}</Badge>
                  </div>
                </div>
              </Card>
              {error && <Notice tone="error">{errorMessage(error)}</Notice>}
            </div>
          )}

          <div className="form-actions" style={{ marginTop: "1rem" }}>
            {step > 0 && <Button type="button" variant="ghost" onClick={back} disabled={busy}>رجوع</Button>}
            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={next}>التالي</Button>
            ) : (
              <Button type="button" onClick={create} disabled={busy}>
                {busy ? "بننشئ الأكاديمية…" : "إنشاء الموقع"}
              </Button>
            )}
            <Link href="/auth/" className="btn btn-ghost">عندي حساب بالفعل</Link>
          </div>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
