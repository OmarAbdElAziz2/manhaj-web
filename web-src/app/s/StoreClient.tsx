"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, errorMessage, getStoredAuth, setStoredAuth, go } from "@/lib/api";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice } from "@/components/ui";
import { num } from "@/lib/format";
import { CURRENCY_SYMBOL, priceLabel } from "@/lib/course";

type Any = any;

export default function StoreClient() {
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
    if (!slug) { setErr("محتاج كود الأكاديمية في اللينك: /s/?t=code"); setLoading(false); return; }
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
      setCodeMsg(`دخلت ✓ — ${res.enrolled || res.courses} كورس مفتوح لك`);
      setTimeout(() => { go("/learn/"); }, 600);
    } catch (e: any) {
      const map: Record<string, string> = {
        CODE_INVALID: "الكود مش موجود. اتأكد من الحروف.",
        CODE_EXPIRED: "الكود ده انتهت مدته.",
        CODE_REVOKED: "الكود ده اتوقف.",
        CODE_FULL: "الكود ده وصل لأقصى عدد استخدامات — اطلب كود جديد من المدرس.",
        CODE_REQUIRED: "اكتب الكود الأول.",
        SERVER_ERROR: "حصلت مشكلة في السيرفر — جرّب تاني بعد لحظة.",
      };
      // الزائر لازم يشوف سبب واضح دايمًا، حتى لو الكود مش في القايمة
      const text = map[e?.code] || (e?.code && e.code !== "HTTP_500" ? errorMessage(e) : "") || "مش قادر أدخلك بالكود ده — جرّب تاني أو اطلب كود جديد.";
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
      setAuthMsg(mode === "login" ? "دخلت ✓" : "حسابك اتعمل ✓");
      const home = res.role === "parent" ? "/parent" : "/learn";
      setTimeout(() => { go(`${home}/`); }, 600);
      setForm({ name: "", email: "", phone: "", password: "" });
    } catch (e: any) {
      if (e?.code === "EMAIL_TAKEN") {
        setAuthMsg("الإيميل ده مسجل بالفعل في الأكاديمية — جرّب تدخل بيه أو استخدم إيميل تاني.");
      } else if (e?.code === "EMAIL_INVALID") {
        setAuthMsg("الإيميل مش صحيح — اكتب إيميل زي name@example.com.");
      } else if (e?.code === "PASSWORD_TOO_SHORT") {
        setAuthMsg("الباسورد لازم ٦ حروف على الأقل.");
      } else if (e?.code === "PHONE_INVALID") {
        setAuthMsg("رقم الموبايل مش صحيح.");
      } else if (e?.code === "NAME_INVALID") {
        setAuthMsg("اكتب اسمك كامل (٣ حروف على الأقل).");
      } else if (e?.code === "AMBIGUOUS_EMAIL") {
        setNeedCode(true);
        setAuthMsg("الإيميل ده متسجل في أكتر من أكاديمية — اكتب كود الأكاديمية تحت.");
      } else if (e?.code === "WRONG_TENANT") {
        setAuthMsg("الحساب ده مش تابع للأكاديمية دي.");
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
            <span className="logo-mark">{tenant?.name?.trim()?.[0] || "م"}</span>
            <div>
              <strong>{tenant?.name || "أكاديمية"}</strong>
              <div className="tiny muted">
                {tenant?.teacherName ? `مع ${tenant.teacherName} • ` : ""}على منصة منهاج
              </div>
            </div>
          </div>
          <nav className="row" style={{ gap: ".5rem" }}>
            <a className="btn btn-ghost btn-sm" href="#courses">الكورسات</a>
            <a className="btn btn-ghost btn-sm" href="#join">{me ? "حسابي" : "دخول / تسجيل"}</a>
            <Link className="btn btn-primary btn-sm" href="/">منهاج</Link>
          </nav>
        </div>
      </header>

      <main className="pub-main">
        {err && <ErrorBox message={err} onRetry={load} />}

        <section className="store-hero">
          <div>
            <Badge tone="brand">{tenant?.kind === "academy" ? "أكاديمية" : "مدرس"}</Badge>
            <h1 style={{ marginTop: ".6rem" }}>{tenant?.name || "أكاديمية"}</h1>
            <p className="muted">
              {tenant?.site?.content?.tagline || "كورسات منظمة، متابعة مستمرة، وحصص مباشرة — كل حاجة في مكان واحد."}
            </p>
            <div className="row" style={{ marginTop: "1rem", gap: ".5rem", flexWrap: "wrap" }}>
              <a className="btn btn-primary" href="#courses">اتفرج على الكورسات</a>
              <a className="btn btn-ghost" href="#join">{me ? "روح لمساحتي" : "اعمل حساب طالب"}</a>
            </div>
            <div className="builder-meta" style={{ marginTop: "1rem" }}>
              <span><b>{num(stats.courses || courses.length)}</b> كورس</span>
              <span><b>{num(stats.students || 0)}</b> طالب</span>
              <span><b>{num(stats.contests || 0)}</b> مسابقة</span>
            </div>
          </div>
          <div className="hero-card">
            <h3>ليه تنضم؟</h3>
            <ul className="timeline" style={{ marginTop: ".6rem" }}>
              <li className="t-item"><span className="t-dot" /><span>دروس فيديو وملفات وشرح مكتوب لكل درس</span></li>
              <li className="t-item"><span className="t-dot" /><span>اسأل المعلم في أي وقت — المساعد بيجاوب من المحتوى</span></li>
              <li className="t-item"><span className="t-dot" /><span>واجبات بتتصحح، وحصص مباشرة من غير أي برنامج</span></li>
              <li className="t-item"><span className="t-dot" /><span>تقدمك وشهادتك في حسابك</span></li>
            </ul>
          </div>
        </section>

        <section id="code" style={{ marginTop: "1.2rem" }}>
          <Card className="code-card">
            <div>
              <h2 className="card-title">عندك كود دخول؟</h2>
              <p className="tiny muted">اكتب الكود وهتدخل المحتوى على طول — من غير ما تعمل حساب.</p>
            </div>
            <div className="row" style={{ gap: ".5rem", flexWrap: "wrap" }}>
              <Input
                dir="ltr"
                placeholder="مثال: N7K4M2QX"
                value={codeIn}
                onChange={(e) => setCodeIn(e.target.value.toUpperCase())}
                style={{ maxWidth: 190, letterSpacing: ".08em", fontWeight: 700 }}
              />
              <Input
                placeholder="اسمك (اختياري)"
                value={codeName}
                onChange={(e) => setCodeName(e.target.value)}
                style={{ maxWidth: 180 }}
              />
              <Button onClick={enterWithCode} disabled={codeBusy || !codeIn.trim()}>
                {codeBusy ? "بيدخل…" : "ادخل بالكود"}
              </Button>
            </div>
            {codeMsg && <Notice tone={codeMsg.includes("✓") ? "ok" : "error"}>{codeMsg}</Notice>}
          </Card>
        </section>

        <section id="courses">
          <div className="row-between" style={{ marginBottom: ".8rem" }}>
            <h2>الكورسات</h2>
            <span className="tiny muted">{courses.length} كورس منشور</span>
          </div>
          {courses.length === 0 ? (
            <Card><EmptyState title="مفيش كورسات منشورة لسه">المدرس لسه بيجهّز المحتوى.</EmptyState></Card>
          ) : (
            <div className="meet-grid">
              {courses.map((c: Any) => (
                <Card key={c.id} className="meet-card">
                  <div className="row-between">
                    <Badge>{c.grade || "عام"}</Badge>
                    <strong className="tabular">
                      {c.price > 0 ? `${num(c.price)} ${CURRENCY_SYMBOL.EGP}` : "مجاني"}
                    </strong>
                  </div>
                  <strong>{c.title}</strong>
                  <div className="tiny muted">{c.subtitle || c.subject || ""}</div>
                  <div className="tiny muted">{num(c.lessons)} درس • {num(c.freeLessons)} معاينة مجانية</div>
                  <Link className="btn btn-primary btn-sm" href={`/course/?id=${c.id}&t=${slug}`}>التفاصيل والاشتراك</Link>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section id="join" className="split" style={{ marginTop: "1.4rem" }}>
          <Card>
            <h2 className="card-title">{me ? "أنت مسجل" : mode === "signup" ? "حساب طالب جديد" : "دخول الطلاب"}</h2>
            {!me && (
              <p className="small muted" style={{ marginTop: "-.2rem" }}>
                في <b>{tenant?.name || "الأكاديمية"}</b>{tenant?.teacherName ? <> مع <b>{tenant.teacherName}</b></> : null} — الحساب ده بيخص الأكاديمية دي بس.
              </p>
            )}
            {me ? (
              <div className="stack">
                <p className="small">مسجل باسم <b>{me.name || "طالب"}</b> في {tenant?.name}.</p>
                <div className="row" style={{ gap: ".5rem", flexWrap: "wrap" }}>
                  <Link className="btn btn-primary btn-sm" href="/learn">روح لمساحتي</Link>
                  <Button size="sm" variant="ghost" onClick={() => { setStoredAuth(null); setMe(null); }}>خروج</Button>
                </div>
                <p className="tiny muted">
                  حسابك هنا منفصل تمامًا: بياناتك ودرجاتك وشاتك مع المدرس بتخص {tenant?.name} بس — مش بتظهر في أكاديمية تانية.
                </p>
              </div>
            ) : (
              <div className="stack">
                {authMsg && <Notice tone={authMsg.includes("✓") ? "ok" : "error"}>{authMsg}</Notice>}
                <div className="tabs" style={{ margin: 0 }}>
                  <button className={`tab ${mode === "signup" ? "active" : ""}`} onClick={() => setMode("signup")}>حساب طالب</button>
                  <button className={`tab ${mode === "login" ? "active" : ""}`} onClick={() => setMode("login")}>عندي حساب</button>
                  <button className={`tab ${mode === "parent" ? "active" : ""}`} onClick={() => setMode("parent")}>ولي أمر</button>
                </div>
                {mode !== "login" && (
                  <Field label="الاسم"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
                )}
                <Field label="الإيميل"><Input id="stu-email" dir="ltr" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
                {mode !== "login" && (
                  <Field label="الموبايل"><Input dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
                )}
                {mode === "parent" && (
                  <Field label="كود ولي الأمر" hint="الكود اللي ابنك جابه من مساحته">
                    <Input id="parent-code" dir="ltr" placeholder="P1A2B3" />
                  </Field>
                )}
                <Field label="الباسورد" hint="٦ حروف على الأقل"><Input id="stu-password" dir="ltr" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
                {needCode && (
                  <Field label="كود الأكاديمية" hint="بس لو إيميلك متسجل في أكتر من أكاديمية">
                    <Input dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder={slug} />
                  </Field>
                )}
                <Button onClick={submitAuth} disabled={busy || !form.email || !form.password || (mode !== "login" && !form.name)}>
                  {busy ? "لحظة…" : mode === "login" ? "دخول" : "اعمل الحساب"}
                </Button>
                <p className="tiny muted">
                  مفيش كود؟ مش مشكلة — الحساب بيتسجل على {tenant?.name} من اللينك اللي انت فيه.
                </p>
              </div>
            )}
          </Card>

          <Card>
            <h2 className="card-title">تواصل</h2>
            <p className="small muted">لو عندك سؤال قبل الاشتراك، كلم الأكاديمية.</p>
            <div className="stack-sm" style={{ marginTop: ".6rem" }}>
              <div className="list-item"><span className="small">لينك الأكاديمية</span><code className="code-inline">/s/?t={slug}</code></div>
              <div className="list-item"><span className="small">الموقع</span><span className="small muted">منهاج</span></div>
            </div>
          </Card>
        </section>
      </main>
    </div>
  );
}
