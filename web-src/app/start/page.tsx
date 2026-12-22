"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { useT } from "@/lib/i18n/provider";
import { Badge, Button, Card, Field, Input, Loading, Notice, Select } from "@/components/ui";
import { api, errorMessage, fieldError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, num, PLANS } from "@/lib/format";
import { SITE_TEMPLATES, PROVIDER_TYPES, STAGE_GROUPS, SUBJECT_LIST, siteLabelEn } from "@/lib/site-templates";

const SUBJECTS = ["فيزياء", "كيمياء", "أحياء", "رياضيات", "لغة عربية", "لغة إنجليزية", "دراسات", "علوم"];
const GRADES = ["الأول الثانوي", "الثاني الثانوي", "الثالث الثانوي", "الإعدادي", "الابتدائي", "كل المراحل"];
const STEPS = ["الحساب", "الباقة", "الأكاديمية", "القالب", "البراند"];
const STEPS_EN = ["Account", "Plan", "Academy", "Template", "Brand"];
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
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
      if (name.trim().length < 3) p.name = L("اكتب اسمك بالكامل.", "Write your full name.");
      if (!/^\d{11}$/.test(phone.trim())) p.phone = L("رقم الموبايل لازم ١١ رقم.", "The phone number must be 11 digits.");
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) p.email = L("اكتب بريد إلكتروني صحيح — هتستخدمه في الدخول.", "Write a valid email — you will sign in with it.");
      if (password.length < 6) p.password = L("الباسورد لازم ٦ حروف على الأقل.", "The password needs at least 6 characters.");
    }
    if (step === 2) {
      if (academyName.trim().length < 2) p.academyName = L("اكتب اسم الأكاديمية.", "Write the academy name.");
      if (slug.trim().length < 3) p.slug = L("الرابط لازم ٣ حروف على الأقل.", "The link needs at least 3 characters.");
      if (!subjects.length) p.subjects = L("اختار مادة واحدة على الأقل.", "Pick at least one subject.");
      if (!stages.length) p.stages = L("اختار مرحلة واحدة على الأقل.", "Pick at least one stage.");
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
      setNotice({ tone: "warn", text: L("اللوجو كبير — اختار صورة أقل من ٤٠٠ كيلوبايت.", "The logo is too big — pick an image under 400 KB.") });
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
        setNotice({ tone: "warn", text: `${L("الحساب اتعمل، لكن تفعيل الباقة محتاج محاولة تانية من لوحة التحكم:", "The account was created, but activating the plan needs another try from the dashboard:")} ${errorMessage(e)}` });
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
        setNotice({ tone: "warn", text: `${L("موقعك اتعمل وهو محفوظ كمسودة، والنشر محتاج خطوة من لوحة التحكم:", "Your site was created and saved as a draft, and publishing needs a step from the dashboard:")} ${errorMessage(e)}` });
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
          links={[{ href: "/plans", label: "الباقات", labelEn: "Plans" }, { href: "/status", label: "الحالة", labelEn: "Status" }]}
          cta={{ href: auth.role === "teacher" ? "/dashboard/" : "/me/", label: "حسابي", labelEn: "My account" }}
        />
        <main className="pub-main">
          <Card style={{ maxWidth: 560, margin: "0 auto" }}>
            <h1 className="section-title">{L("أنت داخل بالفعل", "You are already signed in")}</h1>
            <p className="small muted" style={{ marginTop: ".4rem" }}>
              {L("حسابك مسجّل كـ", "Your account is signed in as")} {auth.role === "teacher" ? L("مدرس", "a teacher") : auth.role === "parent" ? L("ولي أمر", "a parent") : auth.role === "platform_admin" ? L("أدمن منصة", "a platform admin") : L("طالب", "a student")}.
              لو عايز تعمل أكاديمية تانية، سجّل خروج الأول.
            </p>
            <div className="row" style={{ marginTop: ".9rem" }}>
              <Link href={auth.role === "teacher" ? "/dashboard/" : auth.role === "parent" ? "/parent/" : "/learn/"} className="btn btn-primary">
                روح للوحة التحكم
              </Link>
              <Link href="/plans/" className="btn btn-ghost">{L("الباقات", "Plans")}</Link>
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
        <PublicHeader links={[{ href: "/plans", label: "الباقات", labelEn: "Plans" }]} cta={{ href: "/dashboard/", label: "لوحة التحكم", labelEn: "Dashboard" }} />
        <main className="pub-main">
          <Card style={{ maxWidth: 620, margin: "0 auto", textAlign: "center" }}>
            <div className="logo-mark" style={{ margin: "0 auto" }}>م</div>
            <h1 style={{ marginTop: ".8rem" }}>{L("أكاديميتك جاهزة", "Your academy is ready")}</h1>
            <p className="muted" style={{ marginTop: ".4rem" }}>
              {academyName} على باقة {plan.name}. من لوحة التحكم تقدر تضيف كورساتك، تعدّل القالب، وتنشر موقعك.
            </p>
            <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
              <Link href={published ? `/s/?t=${slug}` : "/dashboard/subscription/"} className="btn btn-primary">{published ? L("افتح موقعي", "Open my site") : L("فعّل الباقة وانشر", "Activate the plan and publish")}</Link>
              <Link href="/dashboard/" className="btn btn-ghost">{L("لوحة التحكم", "Dashboard")}</Link>
            </div>
          </Card>
        </main>
        <PublicFooter />
      </div>
    );
  }

  return (
    <div className="pub-shell">
      <PublicHeader links={[{ href: "/plans", label: "الباقات", labelEn: "Plans" }, { href: "/status", label: "الحالة", labelEn: "Status" }]} cta={{ href: "/auth/", label: "عندي حساب", labelEn: "I have an account" }} />
      <main className="pub-main">
        <div className="page-head">
          <div>
            <h1>ابدأ أكاديميتك</h1>
            <p>خمس خطوات: حساب، باقة، بيانات الأكاديمية، قالب، وهويتك البصرية.</p>
          </div>
          <Badge tone="brand">{L("خطوة", "Step")} {num(step + 1)} {L("من", "of")} {num(STEPS.length)}</Badge>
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
              {num(i + 1)}. {locale === "ar" ? s : STEPS_EN[i]}
            </span>
          ))}
        </div>

        {notice && <div style={{ marginBottom: ".8rem" }}><Notice tone={notice.tone}>{notice.text}</Notice></div>}

        <Card>
          {step === 0 && (
            <div className="stack">
              <div>
                <h2 className="card-title">{L("اعمل حسابك", "Create your account")}</h2>
                <p className="card-sub">{L("حساب واحد بيدير أكاديميتك كلها.", "One account runs your whole academy.")}</p>
              </div>
              <div className="form-grid">
                <Field label={L("الاسم بالكامل", "Full name")} error={shown.name || fieldError(error, "name")}>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={L("مثال: محمود عبد الرحمن", "For example: Mahmoud Abdelrahman")} />
                </Field>
                <Field label={L("رقم الموبايل", "Mobile number")} error={shown.phone || fieldError(error, "phone")}>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ""))} placeholder="01xxxxxxxxx" dir="ltr" inputMode="numeric" />
                </Field>
                <Field label={L("البريد الإلكتروني", "Email")} hint={L("هتستخدمه في تسجيل الدخول", "You will sign in with it")} error={shown.email || fieldError(error, "email")}>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" dir="ltr" />
                </Field>
                <Field label={L("الباسورد", "Password")} hint={L("٦ حروف على الأقل", "At least 6 characters")} error={shown.password || fieldError(error, "password")}>
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" dir="ltr" />
                </Field>
              </div>
              <Field label={L("إنت مين؟", "Who are you?")} hint={L("بيظهر في دليل المنصة، والناس تفلتر بيه", "It shows in the platform directory and people filter by it")}>
                <Select value={providerType} onChange={(e) => setProviderType(e.target.value)}>
                  {PROVIDER_TYPES.map((p) => <option key={p.id} value={p.id}>{L(p.label, siteLabelEn(p.label))}</option>)}
                </Select>
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="stack">
              <div>
                <h2 className="card-title">{L("اختار باقتك", "Pick your plan")}</h2>
                <p className="card-sub">{L("الباقة المجانية بتفتح كل حاجة من غير كارت. الباقات المدفوعة لسه مش متاحة للشراء.", "The free plan opens everything with no card. The paid plans are not on sale yet.")}</p>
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
                      {(p as any).soon ? <Badge tone="warn">{L("قريبًا", "Soon")}</Badge> : <Badge tone="ok">{L("متاحة دلوقتي", "Available now")}</Badge>}
                    </div>
                    <div style={{ margin: ".4rem 0", color: "var(--brand)", fontSize: "1.35rem" }}>
                      {p.price === 0 ? L("مجانًا", "Free") : `${money(p.price)} ${L("ج", "EGP")}`}
                    </div>
                    <div className="tiny muted">{p.students}</div>
                  </button>
                ))}
              </div>
              <Notice tone="ok">{L("مفيش بطاقة ومفيش دفع: الباقة المجانية بتتفعّل بضغطة، والباقات المدفوعة هتتاح بعدين.", "No card and no payment: the free plan activates in one click, and the paid plans open later.")}</Notice>
            </div>
          )}

          {step === 2 && (
            <div className="stack">
              <div>
                <h2 className="card-title">{L("بيانات الأكاديمية", "Academy details")}</h2>
                <p className="card-sub">{L("اسمك، مادتك، ورابط موقعك.", "Your name, your subject and your site link.")}</p>
              </div>
              <div className="form-grid">
                <Field label={L("اسم الأكاديمية", "Academy name")} error={shown.academyName || fieldError(error, "academyName")}>
                  <Input value={academyName} onChange={(e) => setAcademyName(e.target.value)} placeholder={L("مثال: أكاديمية الفيزياء", "For example: The Physics Academy")} />
                </Field>
                <Field label={L("المواد", "Subjects")} hint={L("اختار كل اللي بتدرّسه", "Pick everything you teach")} error={shown.subjects}>
                  <div className="row" style={{ flexWrap: "wrap", gap: ".35rem" }}>
                    {SUBJECT_LIST.map((s) => (
                      <button key={s} type="button" onClick={() => setSubjects((cur) => cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s])}
                        className={`chip ${subjects.includes(s) ? "chip-on" : ""}`}>{L(s, siteLabelEn(s))}</button>
                    ))}
                  </div>
                </Field>
                <Field label={L("المراحل", "Stages")} hint={L("مش مرحلة واحدة — كل اللي بتشتغل معاه", "Not just one — every stage you work with")} error={shown.stages}>
                  <div className="stack-sm">
                    {STAGE_GROUPS.map((g) => (
                      <div key={g.label} className="row" style={{ flexWrap: "wrap", gap: ".3rem" }}>
                        <span className="tiny muted" style={{ minWidth: 56 }}>{L(g.label, siteLabelEn(g.label))}</span>
                        {g.items.map((st) => (
                          <button key={st} type="button" onClick={() => setStages((cur) => cur.includes(st) ? cur.filter((x) => x !== st) : [...cur, st])}
                            className={`chip ${stages.includes(st) ? "chip-on" : ""}`}>{L(st, siteLabelEn(st))}</button>
                        ))}
                      </div>
                    ))}
                  </div>
                </Field>
                <Field label={L("المدينة (اختياري)", "City (optional)")}>
                  <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder={L("القاهرة", "Cairo")} />
                </Field>
                <Field label={L("رابط الأكاديمية", "Academy link")} hint={L("حروف إنجليزية وأرقام وشرطات فقط", "English letters, numbers and dashes only")} error={shown.slug || fieldError(error, "tenantSlug")}>
                  <Input
                    value={slug}
                    onChange={(e) => setSlug(sanitizeSlug(e.target.value))}
                    placeholder="physics-academy"
                    dir="ltr"
                  />
                </Field>
              </div>
              {slug && <div className="small muted">{L("موقعك:", "Your site:")} <span className="code-inline" dir="ltr">/s/{slug}/</span></div>}
            </div>
          )}

          {step === 3 && (
            <div className="stack">
              <div>
                <h2 className="card-title">{L("اختار شكل موقعك", "Pick the look of your site")}</h2>
                <p className="card-sub">{L("كل قالب تخطيط مختلف، وتقدر تغيّره في أي وقت من غير ما تفقد محتواك.", "Each template is a different layout, and you can change it any time without losing your content.")}</p>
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
                    <strong style={{ display: "block", marginTop: ".5rem" }}>{L(t.name, siteLabelEn(t.name))}</strong>
                    <span className="tiny muted">{L(t.hint, siteLabelEn(t.hint))}</span>
                    <span className="tiny muted" style={{ display: "block", marginTop: ".3rem" }}>{L("الواجهة", "Hero")}: {L(t.hero, siteLabelEn(t.hero))} · {L("خط", "font")} {t.font}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="stack">
              <div>
                <h2 className="card-title">{L("البراند والمراجعة", "Brand and review")}</h2>
                <p className="card-sub">{L("لون البراند والشعار، وبعدها ننشئ الأكاديمية.", "The brand colour and the logo, then we create the academy.")}</p>
              </div>
              <div className="form-grid">
                <Field label={L("لون البراند", "Brand colour")}>
                  <div className="row">
                    <input type="color" value={brandColor} onChange={(e) => setBrandColor(e.target.value)} style={{ width: 56, height: 40, border: "1px solid var(--line)", borderRadius: 10, background: "var(--surface)" }} />
                    <Input value={brandColor} onChange={(e) => setBrandColor(e.target.value)} dir="ltr" />
                  </div>
                </Field>
                <Field label={L("الشعار (اختياري)", "Logo (optional)")} hint={L("صورة أقل من ٤٠٠ كيلوبايت", "An image under 400 KB")}>
                  <Input type="file" accept="image/*" onChange={(e) => onLogo(e.target.files?.[0])} />
                </Field>
              </div>
              {logo && (
                <div className="row">
                  <img src={logo} alt={L("الشعار", "Logo")} style={{ width: 64, height: 64, borderRadius: 16, objectFit: "cover", border: "1px solid var(--line)" }} />
                  <span className="tiny muted">{L("تم اختيار صورة الشعار", "Logo image selected")}</span>
                </div>
              )}
              <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
                <div className="row-between">
                  <div>
                    <div className="small bold">{academyName || L("أكاديميتك", "Your academy")}</div>
                    <div className="tiny muted">{subjects.map((x) => L(x, siteLabelEn(x))).join("، ")} · {stages.map((x) => L(x, siteLabelEn(x))).join("، ")} · {(() => { const l = PROVIDER_TYPES.find((p) => p.id === providerType)?.label; return l ? L(l, siteLabelEn(l)) : l; })()}</div>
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
            {step > 0 && <Button type="button" variant="ghost" onClick={back} disabled={busy}>{L("رجوع", "Back")}</Button>}
            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={next}>{L("التالي", "Next")}</Button>
            ) : (
              <Button type="button" onClick={create} disabled={busy}>
                {busy ? L("بننشئ الأكاديمية…", "Creating the academy…") : L("إنشاء الموقع", "Create the site")}
              </Button>
            )}
            <Link href="/auth/" className="btn btn-ghost">{L("عندي حساب بالفعل", "I already have an account")}</Link>
          </div>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
