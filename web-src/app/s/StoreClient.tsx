"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, errorMessage, getStoredAuth, setStoredAuth, go } from "@/lib/api";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice } from "@/components/ui";
import { num } from "@/lib/format";
import { CURRENCY_SYMBOL, priceLabel } from "@/lib/course";
import { useT } from "@/lib/i18n/provider";

type Any = any;

export default function StoreClient() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const params = useSearchParams();
  const router = useRouter();
  const slug = params.get("t") || "";
  const urlCode = params.get("code") || "";
  const [data, setData] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [mode, setMode] = useState<"login" | "signup" | "parent">("signup");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [busy, setBusy] = useState(false);
  const busyRef = React.useRef(false);
  const [authMsg, setAuthMsg] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode] = useState("");
  const [me, setMe] = useState<Any>(getStoredAuth());
  const [codeIn, setCodeIn] = useState("");
  const [codeName, setCodeName] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeMsg, setCodeMsg] = useState("");

  const load = useCallback(async () => {
    if (!slug) { setErr(L("محتاج كود الأكاديمية في اللينك: /s/?t=code", "The link needs the academy code: /s/?t=code")); setLoading(false); return; }
    try {
      const res = await api<Any>("/public/teacher", { query: { tenant: slug }, token: null });
      setData(res);
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (urlCode) setCodeIn(urlCode.toUpperCase()); }, [urlCode]);

  const enterWithCode = async () => {
    const c = codeIn.trim().toUpperCase();
    if (!c) return;
    setCodeBusy(true);
    setCodeMsg("");
    try {
      const res = await api<Any>("/access/redeem", {
        method: "POST", token: null,
        body: { code: c, name: codeName.trim() || undefined },
      });
      const stored = {
        token: res.token, userId: res.userId, tenantId: res.tenantId, role: "student",
        name: res.name, tenantSlug: res.tenantSlug, tenantName: res.tenantName,
      };
      setStoredAuth(stored);
      setMe(stored);
      setCodeMsg(L(`دخلت ✓ — ${res.enrolled || res.courses} كورس مفتوح لك`, `You're in ✓ — ${res.enrolled || res.courses} courses unlocked`));
      setTimeout(() => { go("/learn/"); }, 600);
    } catch (e: any) {
      const map: Record<string, string> = {
        CODE_INVALID: L("الكود مش موجود. اتأكد من الحروف.", "That code doesn't exist. Check the letters."),
        CODE_EXPIRED: L("الكود ده انتهت مدته.", "That code has expired."),
        CODE_REVOKED: L("الكود ده اتوقف.", "That code was switched off."),
        CODE_FULL: L("الكود ده وصل لأقصى عدد استخدامات — اطلب كود جديد من المدرس.", "That code has reached its use limit — ask your teacher for a new one."),
        CODE_REQUIRED: L("اكتب الكود الأول.", "Type the code first."),
        SERVER_ERROR: L("حصلت مشكلة في السيرفر — جرّب تاني بعد لحظة.", "Something went wrong on the server — try again in a moment."),
      };
      // الزائر لازم يشوف سبب واضح دايمًا، حتى لو الكود مش في القايمة
      const text = map[e?.code] || (e?.code && e.code !== "HTTP_500" ? errorMessage(e) : "") || L("مش قادر أدخلك بالكود ده — جرّب تاني أو اطلب كود جديد.", "I can't let you in with that code — try again or ask for a new one.");
      setCodeMsg(text);
    } finally {
      setCodeBusy(false);
    }
  };

  const submitAuth = async () => {
    setBusy(true);
    setAuthMsg("");
    const domEmail = (document.getElementById("stu-email") as HTMLInputElement | null)?.value || "";
    const domPass = (document.getElementById("stu-password") as HTMLInputElement | null)?.value || "";
    const email = form.email || domEmail;
    const password = form.password || domPass;
    if (busyRef.current) return;      // ضغطة تانية بالسريع مايعملش حساب تاني
    busyRef.current = true;
    setBusy(true);
    try {
      const scope = (code.trim() || slug).trim();
      const body: Any = mode === "login"
        ? { email, password, ...(code.trim() ? { tenantSlug: scope } : {}) }
        : mode === "parent"
          ? { role: "parent", tenantSlug: scope, name: form.name, email, phone: form.phone, password, code: (document.getElementById("parent-code") as HTMLInputElement | null)?.value?.trim() || "" }
          : { role: "student", tenantSlug: scope, name: form.name, email, phone: form.phone, password };
      const res = await api<Any>(mode === "login" ? "/auth/login" : "/auth/signup", { method: "POST", body, token: null });
      const stored = {
        token: res.token, userId: res.userId, tenantId: res.tenantId,
        role: res.role, name: form.name, tenantSlug: slug, tenantName: data?.tenant?.name,
      };
      setStoredAuth(stored);
      setMe(stored);
      // تسخين صفحة «حسابي» في الخلفية + تخزين نسخة أولى عشان أول فتح يبان فورًا
      if (res.role !== "parent") {
        api<any>("/me/overview", { noCache: true })
          .then((o) => { try { sessionStorage.setItem("manhaj.me.overview", JSON.stringify({ at: Date.now(), data: o })); } catch {} })
          .catch(() => {});
      }
      setAuthMsg(mode === "login" ? L("دخلت ✓", "Signed in ✓") : L("حسابك اتعمل ✓", "Your account is ready ✓"));
      const home = res.role === "parent" ? "/parent" : "/learn";
      setTimeout(() => { go(`${home}/`); }, 600);
      setForm({ name: "", email: "", phone: "", password: "" });
    } catch (e: any) {
      if (e?.code === "EMAIL_TAKEN") {
        setAuthMsg(L("الإيميل ده مسجل بالفعل في الأكاديمية — جرّب تدخل بيه أو استخدم إيميل تاني.", "That email is already registered in the academy — try signing in with it or use another email."));
      } else if (e?.code === "EMAIL_INVALID") {
        setAuthMsg(L("الإيميل مش صحيح — اكتب إيميل زي name@example.com.", "That email isn't valid — use one like name@example.com."));
      } else if (e?.code === "PASSWORD_TOO_SHORT") {
        setAuthMsg(L("الباسورد لازم ٦ حروف على الأقل.", "The password needs at least 6 characters."));
      } else if (e?.code === "PHONE_INVALID") {
        setAuthMsg(L("رقم الموبايل مش صحيح.", "That mobile number isn't valid."));
      } else if (e?.code === "NAME_INVALID") {
        setAuthMsg(L("اكتب اسمك كامل (٣ حروف على الأقل).", "Write your full name (at least 3 characters)."));
      } else if (e?.code === "AMBIGUOUS_EMAIL") {
        setNeedCode(true);
        setAuthMsg(L("الإيميل ده متسجل في أكتر من أكاديمية — اكتب كود الأكاديمية تحت.", "That email is registered in more than one academy — enter the academy code below."));
      } else if (e?.code === "WRONG_TENANT") {
        setAuthMsg(L("الحساب ده مش تابع للأكاديمية دي.", "That account doesn't belong to this academy."));
      } else {
        setAuthMsg(errorMessage(e));
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const tenant = data?.tenant;
  const courses: Any[] = data?.courses || [];
  const stats = data?.stats || {};
  const brand = tenant?.site?.brandColor || undefined;

  if (loading) return <Loading />;

  return (
    <div className="pub-shell" style={brand ? ({ ["--brand" as any]: brand }) : undefined}>
      <header className="pub-header">
        <div className="pub-header-inner">
          <div className="row" style={{ gap: ".6rem" }}>
            <span className="logo-mark">{tenant?.name?.trim()?.[0] || L("م", "M")}</span>
            <div>
              <strong>{tenant?.name || L("أكاديمية", "Academy")}</strong>
              <div className="tiny muted">
                {tenant?.teacherName ? L(`مع ${tenant.teacherName} • `, `with ${tenant.teacherName} • `) : ""}{L("على منصة منهاج", "on the Manhaj platform")}
              </div>
            </div>
          </div>
          <nav className="row" style={{ gap: ".5rem" }}>
            <a className="btn btn-ghost btn-sm" href="#courses">{L("الكورسات", "Courses")}</a>
            <a className="btn btn-ghost btn-sm" href="#join">{me ? L("حسابي", "My account") : L("دخول / تسجيل", "Sign in / sign up")}</a>
            <Link className="btn btn-primary btn-sm" href="/">{L("منهاج", "Manhaj")}</Link>
          </nav>
        </div>
      </header>

      <main className="pub-main">
        {err && <ErrorBox message={err} onRetry={load} />}

        <section className="store-hero">
          <div>
            <Badge tone="brand">{tenant?.kind === "academy" ? L("أكاديمية", "Academy") : L("مدرس", "Teacher")}</Badge>
            <h1 style={{ marginTop: ".6rem" }}>{tenant?.name || L("أكاديمية", "Academy")}</h1>
            <p className="muted">
              {tenant?.site?.content?.tagline || L("كورسات منظمة، متابعة مستمرة، وحصص مباشرة — كل حاجة في مكان واحد.", "Organised courses, steady follow-up, and live classes — everything in one place.")}
            </p>
            <div className="row" style={{ marginTop: "1rem", gap: ".5rem", flexWrap: "wrap" }}>
              <a className="btn btn-primary" href="#courses">{L("اتفرج على الكورسات", "Browse the courses")}</a>
              <a className="btn btn-ghost" href="#join">{me ? L("روح لمساحتي", "Go to my space") : L("اعمل حساب طالب", "Create a student account")}</a>
            </div>
            <div className="builder-meta" style={{ marginTop: "1rem" }}>
              <span><b>{num(stats.courses || courses.length)}</b> {L("كورس", "courses")}</span>
              <span><b>{num(stats.students || 0)}</b> {L("طالب", "students")}</span>
              <span><b>{num(stats.contests || 0)}</b> {L("مسابقة", "contests")}</span>
            </div>
          </div>
          <div className="hero-card">
            <h3>{L("ليه تنضم؟", "Why join?")}</h3>
            <ul className="timeline" style={{ marginTop: ".6rem" }}>
              <li className="t-item"><span className="t-dot" /><span>{L("دروس فيديو وملفات وشرح مكتوب لكل درس", "Video lessons, files and written explanations for every lesson")}</span></li>
              <li className="t-item"><span className="t-dot" /><span>{L("اسأل المعلم في أي وقت — المساعد بيجاوب من المحتوى", "Ask the teacher any time — the assistant answers from the content")}</span></li>
              <li className="t-item"><span className="t-dot" /><span>{L("واجبات بتتصحح، وحصص مباشرة من غير أي برنامج", "Marked assignments and live classes without installing anything")}</span></li>
              <li className="t-item"><span className="t-dot" /><span>{L("تقدمك وشهادتك في حسابك", "Your progress and certificate in your account")}</span></li>
            </ul>
          </div>
        </section>

        <section id="code" style={{ marginTop: "1.2rem" }}>
          <Card className="code-card">
            <div>
              <h2 className="card-title">{L("عندك كود دخول؟", "Have an access code?")}</h2>
              <p className="tiny muted">{L("اكتب الكود وهتدخل المحتوى على طول — من غير ما تعمل حساب.", "Type the code and you're straight into the content — no account needed.")}</p>
            </div>
            <div className="row" style={{ gap: ".5rem", flexWrap: "wrap" }}>
              <Input
                dir="ltr"
                placeholder={L("مثال: N7K4M2QX", "e.g. N7K4M2QX")}
                value={codeIn}
                onChange={(e) => setCodeIn(e.target.value.toUpperCase())}
                style={{ maxWidth: 190, letterSpacing: ".08em", fontWeight: 700 }}
              />
              <Input
                placeholder={L("اسمك (اختياري)", "Your name (optional)")}
                value={codeName}
                onChange={(e) => setCodeName(e.target.value)}
                style={{ maxWidth: 180 }}
              />
              <Button onClick={enterWithCode} disabled={codeBusy || !codeIn.trim()}>
                {codeBusy ? L("بيدخل…", "Signing in…") : L("ادخل بالكود", "Enter with the code")}
              </Button>
            </div>
            {codeMsg && <Notice tone={codeMsg.includes("✓") ? "ok" : "error"}>{codeMsg}</Notice>}
          </Card>
        </section>

        <section id="courses">
          <div className="row-between" style={{ marginBottom: ".8rem" }}>
            <h2>{L("الكورسات", "Courses")}</h2>
            <span className="tiny muted">{L(`${courses.length} كورس منشور`, `${courses.length} published courses`)}</span>
          </div>
          {courses.length === 0 ? (
            <Card><EmptyState title={L("مفيش كورسات منشورة لسه", "No published courses yet")}>{L("المدرس لسه بيجهّز المحتوى.", "The teacher is still preparing the content.")}</EmptyState></Card>
          ) : (
            <div className="meet-grid">
              {courses.map((c: Any) => (
                <Card key={c.id} className="meet-card">
                  <div className="row-between">
                    <Badge>{c.grade || L("عام", "General")}</Badge>
                    <strong className="tabular">
                      {c.price > 0 ? `${num(c.price)} ${CURRENCY_SYMBOL.EGP}` : L("مجاني", "Free")}
                    </strong>
                  </div>
                  <strong>{c.title}</strong>
                  <div className="tiny muted">{c.subtitle || c.subject || ""}</div>
                  <div className="tiny muted">{num(c.lessons)} {L("درس", "lessons")} • {num(c.freeLessons)} {L("معاينة مجانية", "free previews")}</div>
                  <Link className="btn btn-primary btn-sm" href={`/course/?id=${c.id}&t=${slug}`}>{L("التفاصيل والاشتراك", "Details and enrolment")}</Link>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section id="join" className="split" style={{ marginTop: "1.4rem" }}>
          <Card>
            <h2 className="card-title">{me ? L("أنت مسجل", "You're signed in") : mode === "signup" ? L("حساب طالب جديد", "New student account") : L("دخول الطلاب", "Student sign-in")}</h2>
            {!me && (
              <p className="small muted" style={{ marginTop: "-.2rem" }}>
                {L("في", "At")} <b>{tenant?.name || L("الأكاديمية", "the academy")}</b>{tenant?.teacherName ? <> {L("مع", "with")} <b>{tenant.teacherName}</b></> : null} — {L("الحساب ده بيخص الأكاديمية دي بس.", "this account belongs to this academy only.")}
              </p>
            )}
            {me ? (
              <div className="stack">
                <p className="small">{L("مسجل باسم", "Signed in as")} <b>{me.name || L("طالب", "Student")}</b> {L("في", "at")} {tenant?.name}.</p>
                <div className="row" style={{ gap: ".5rem", flexWrap: "wrap" }}>
                  <Link className="btn btn-primary btn-sm" href="/learn">{L("روح لمساحتي", "Go to my space")}</Link>
                  <Button size="sm" variant="ghost" onClick={() => { setStoredAuth(null); setMe(null); }}>{L("خروج", "Sign out")}</Button>
                </div>
                <p className="tiny muted">
                  {L("حسابك هنا منفصل تمامًا: بياناتك ودرجاتك وشاتك مع المدرس بتخص", "Your account here is fully separate: your details, marks and chat with the teacher belong to")} {tenant?.name} {L("بس — مش بتظهر في أكاديمية تانية.", "only and never show in another academy.")}
                </p>
              </div>
            ) : (
              <div className="stack">
                {authMsg && <Notice tone={authMsg.includes("✓") ? "ok" : "error"}>{authMsg}</Notice>}
                <div className="tabs" style={{ margin: 0 }}>
                  <button className={`tab ${mode === "signup" ? "active" : ""}`} onClick={() => setMode("signup")}>{L("حساب طالب", "Student account")}</button>
                  <button className={`tab ${mode === "login" ? "active" : ""}`} onClick={() => setMode("login")}>{L("عندي حساب", "I have an account")}</button>
                  <button className={`tab ${mode === "parent" ? "active" : ""}`} onClick={() => setMode("parent")}>{L("ولي أمر", "Parent")}</button>
                </div>
                {mode !== "login" && (
                  <Field label={L("الاسم", "Name")}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
                )}
                <Field label={L("الإيميل", "Email")}><Input id="stu-email" dir="ltr" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
                {mode !== "login" && (
                  <Field label={L("الموبايل", "Mobile")}><Input dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
                )}
                {mode === "parent" && (
                  <Field label={L("كود ولي الأمر", "Parent code")} hint={L("الكود اللي ابنك جابه من مساحته", "The code your child got from their space")}>
                    <Input id="parent-code" dir="ltr" placeholder="P1A2B3" />
                  </Field>
                )}
                <Field label={L("الباسورد", "Password")} hint={L("٦ حروف على الأقل", "At least 6 characters")}><Input id="stu-password" dir="ltr" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
                {needCode && (
                  <Field label={L("كود الأكاديمية", "Academy code")} hint={L("بس لو إيميلك متسجل في أكتر من أكاديمية", "Only if your email is registered in more than one academy")}>
                    <Input dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder={slug} />
                  </Field>
                )}
                <Button onClick={submitAuth} disabled={busy || !form.email || !form.password || (mode !== "login" && !form.name)}>
                  {busy ? L("لحظة…", "One moment…") : mode === "login" ? L("دخول", "Sign in") : L("اعمل الحساب", "Create the account")}
                </Button>
                <p className="tiny muted">
                  {L("مفيش كود؟ مش مشكلة — الحساب بيتسجل على", "No code? No problem — the account is created at")} {tenant?.name} {L("من اللينك اللي انت فيه.", "from the link you're on.")}
                </p>
              </div>
            )}
          </Card>

          <Card>
            <h2 className="card-title">{L("تواصل", "Get in touch")}</h2>
            <p className="small muted">{L("لو عندك سؤال قبل الاشتراك، كلم الأكاديمية.", "If you have a question before enrolling, contact the academy.")}</p>
            <div className="stack-sm" style={{ marginTop: ".6rem" }}>
              <div className="list-item"><span className="small">{L("لينك الأكاديمية", "Academy link")}</span><code className="code-inline">/s/?t={slug}</code></div>
              <div className="list-item"><span className="small">{L("الموقع", "Site")}</span><span className="small muted">{L("منهاج", "Manhaj")}</span></div>
            </div>
          </Card>
        </section>
      </main>
    </div>
  );
}
