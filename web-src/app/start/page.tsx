"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Button, Card, Field, Input, Loading, Notice, Select } from "@/components/ui";
import { api, errorMessage, fieldError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, num, PLANS, THEMES } from "@/lib/format";

const SUBJECTS = ["فيزياء", "كيمياء", "أحياء", "رياضيات", "لغة عربية", "لغة إنجليزية", "دراسات", "علوم"];
const GRADES = ["الأول الثانوي", "الثاني الثانوي", "الثالث الثانوي", "الإعدادي", "الابتدائي", "كل المراحل"];
const STEPS = ["الحساب", "الباقة", "الأكاديمية", "القالب", "البراند"];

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
  const [planId, setPlanId] = useState("trial");
  const [academyName, setAcademyName] = useState("");
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [grade, setGrade] = useState(GRADES[2]);
  const [city, setCity] = useState("");
  const [slug, setSlug] = useState("");
  const [theme, setTheme] = useState("noor");
  const [brandColor, setBrandColor] = useState("#0e5c4a");
  const [logo, setLogo] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<any>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "warn"; text: string } | null>(null);
  const [done, setDone] = useState(false);

  const plan = PLANS.find((p) => p.id === planId) || PLANS[0];
  const themeInfo = THEMES.find((t) => t.id === theme) || THEMES[0];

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
    }
    return p;
  }, [step, name, phone, email, password, academyName, slug]);

  const next = () => {
    setNotice(null);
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
      });
      const site = {
        published: true,
        brandColor,
        logo: logo || undefined,
        content: {
          headline: academyName.trim(),
          subheadline: `${subject} — ${grade}. شرح من الصفر، امتحانات بتصحيح آلي، ومتابعة لكل طالب.`,
          ctaText: "ابدأ من أول درس",
          coursesTitle: "الكورسات المتاحة",
          aboutTitle: "عن المدرس",
          aboutText: `${name.trim()} — ${academyName.trim()}${city ? `، ${city}` : ""}.`,
          contactTitle: "تواصل",
          contactText: "سجّل، اختار الكورس، وابدأ أول درس في دقايق.",
        },
      };
      try {
        await api("/tenant", { method: "PATCH", token: session.token, body: { kind, theme, site, brandColor } });
      } catch (e) {
        setNotice({ tone: "warn", text: `الحساب اتعمل، لكن إعدادات الموقع محتاجة مراجعة: ${errorMessage(e)}` });
      }
      patchAuth({ tenantName: academyName.trim(), tenantSlug: slug.trim() });
      setDone(true);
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
              <Link href={`/s/${slug}/`} className="btn btn-primary">افتح موقعي</Link>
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
                <Field label="الاسم بالكامل" error={problems.name || fieldError(error, "name")}>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: محمود عبد الرحمن" />
                </Field>
                <Field label="رقم الموبايل" error={problems.phone || fieldError(error, "phone")}>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ""))} placeholder="01xxxxxxxxx" dir="ltr" inputMode="numeric" />
                </Field>
                <Field label="البريد الإلكتروني" hint="هتستخدمه في تسجيل الدخول" error={problems.email || fieldError(error, "email")}>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" dir="ltr" />
                </Field>
                <Field label="الباسورد" hint="٦ حروف على الأقل" error={problems.password || fieldError(error, "password")}>
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" dir="ltr" />
                </Field>
              </div>
              <Field label="نوع الأكاديمية">
                <Select value={kind} onChange={(e) => setKind(e.target.value as "teacher" | "centre")}>
                  <option value="teacher">مدرس — أكاديمية شخصية</option>
                  <option value="centre">سنتر — عدة مدرسين وقاعات</option>
                </Select>
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="stack">
              <div>
                <h2 className="card-title">اختار باقتك</h2>
                <p className="card-sub">ابدأ بالتجربة ١٤ يوم من غير بطاقة. الترقية بتتم بعد مراجعة فريق المنصة.</p>
              </div>
              <div className="grid-3">
                {PLANS.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlanId(p.id)}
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
                      {p.current && <Badge tone="accent">الأكثر اختيارًا</Badge>}
                    </div>
                    <div style={{ margin: ".4rem 0", color: "var(--brand)", fontSize: "1.35rem" }}>
                      {p.price === 0 ? "مجانًا" : `${money(p.price)} ج`}
                    </div>
                    <div className="tiny muted">{p.students}</div>
                  </button>
                ))}
              </div>
              <Notice tone="warn">الدفع محاكاة بالكامل: مفيش بطاقة ومفيش تحصيل حقيقي في النسخة دي.</Notice>
            </div>
          )}

          {step === 2 && (
            <div className="stack">
              <div>
                <h2 className="card-title">بيانات الأكاديمية</h2>
                <p className="card-sub">اسمك، مادتك، ورابط موقعك.</p>
              </div>
              <div className="form-grid">
                <Field label="اسم الأكاديمية" error={problems.academyName || fieldError(error, "academyName")}>
                  <Input value={academyName} onChange={(e) => setAcademyName(e.target.value)} placeholder="مثال: أكاديمية الفيزياء" />
                </Field>
                <Field label="المادة">
                  <Select value={subject} onChange={(e) => setSubject(e.target.value)}>
                    {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                </Field>
                <Field label="المرحلة">
                  <Select value={grade} onChange={(e) => setGrade(e.target.value)}>
                    {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                  </Select>
                </Field>
                <Field label="المدينة (اختياري)">
                  <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="القاهرة" />
                </Field>
                <Field label="رابط الأكاديمية" hint="حروف إنجليزية وأرقام وشرطات فقط" error={problems.slug || fieldError(error, "tenantSlug")}>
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
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => { setTheme(t.id); setBrandColor(t.colors[1]); }}
                    className={`card card-flat theme-card ${theme === t.id ? "current" : ""}`}
                    style={{ textAlign: "right", cursor: "pointer" }}
                  >
                    <div className="row" style={{ gap: ".35rem" }}>
                      {t.colors.map((c) => <span key={c} className="swatch" style={{ background: c }} />)}
                    </div>
                    <strong style={{ display: "block", marginTop: ".5rem" }}>{t.name}</strong>
                    <span className="tiny muted">{t.desc}</span>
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
                    <div className="tiny muted">{subject} · {grade} · {kind === "centre" ? "سنتر" : "مدرس"}</div>
                    <div className="tiny muted" dir="ltr">/s/{slug || "your-slug"}/</div>
                  </div>
                  <div className="stack-sm" style={{ alignItems: "flex-end" }}>
                    <Badge tone="brand">{plan.name}</Badge>
                    <Badge>{themeInfo.name}</Badge>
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
