"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, errorMessage, getStoredAuth, BASE_PATH } from "@/lib/api";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice } from "@/components/ui";
import { num } from "@/lib/format";
import { CURRENCY_SYMBOL, KIND_ICON, KIND_LABEL, Lesson, lessonDuration } from "@/lib/course";
import { useT } from "@/lib/i18n/provider";

type Any = any;

type Node = { title: string; lessons: { id?: string; _id?: string; title: string; free?: boolean; durationSec?: number; kind?: string }[] };

export default function CoursePage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const params = useSearchParams();
  const id = params.get("id") || "";
  const slug = params.get("t") || getStoredAuth()?.tenantSlug || "";
  const [course, setCourse] = useState<Any>(null);
  const [enrolled, setEnrolled] = useState(false);
  const [preview, setPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [coupon, setCoupon] = useState("");
  const [buyMode, setBuyMode] = useState<"full" | "monthly">("full");
  const [busy, setBusy] = useState(false);
  const auth = getStoredAuth();

  const load = useCallback(async () => {
    if (!id) { setErr(L("محتاج رقم الكورس في اللينك", "The link needs the course id")); setLoading(false); return; }
    try {
      if (auth?.token) {
        const res = await api<Any>(`/courses/${id}`);
        setCourse(normalize(res.course));
        setEnrolled(!res.preview);
        setPreview(!!res.preview);
      } else {
        const res = await api<Any>(`/public/courses/${id}`, { query: { tenant: slug }, token: null });
        setCourse(normalize(res.course));
      }
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [id, slug, auth?.token]);

  useEffect(() => { load(); }, [load]);

  const chapters: { title: string; units: Node[] }[] = course?.chapters || [];
  const treeCount = chapters.reduce((n, ch) => n + ch.units.reduce((m, u) => m + u.lessons.length, 0), 0);
  const treeFree = chapters.reduce((n, ch) => n + ch.units.reduce((m, u) => m + u.lessons.filter((l) => l.free).length, 0), 0);
  // لو الشجرة فاضية بنحسب من قايمة الدروس نفسها — عشان العدد ميطلعش صفر وكورس فيه درس
  const flatLessons: any[] = (course?.lessons || []) as any[];
  const lessonCount = treeCount || flatLessons.length;
  const freeCount = treeCount ? treeFree : flatLessons.filter((l) => l?.free).length;

  const COUPON_ERRORS: Record<string, string> = {
    COUPON_INVALID: L("الكوبون مش صحيح.", "That coupon isn't valid."),
    COUPON_EXPIRED: L("الكوبون انتهت مدته.", "That coupon has expired."),
    COUPON_LIMIT_REACHED: L("الكوبون خلص عدد مرات استخدامه.", "That coupon has reached its use limit."),
    COUPON_WRONG_COURSE: L("الكوبون مش متاح للكورس ده.", "That coupon isn't available for this course."),
  };

  const enroll = async () => {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const monthlyPrice = Number(course?.monthlyPrice || 0);
      const useMonthly = buyMode === "monthly" && monthlyPrice > 0;
      const price = useMonthly ? monthlyPrice : Number(course?.price || 0);
      if (price <= 0) {
        await api("/enrollments", { method: "POST", body: { courseId: id } });
        setMsg(L("اتسجلت في الكورس ✓ — تقدر تبدأ فورًا.", "You're enrolled ✓ — you can start right away."));
        setEnrolled(true);
        await load();
        return;
      }
      // مفتاح تكرار لكل محاولة: نفس الضغطة مايعملش عمليتين
      const key = `course:${id}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
      const res = await api<Any>("/payments/intent", {
        method: "POST",
        body: { kind: useMonthly ? "course_monthly" : "course", courseId: id, couponCode: coupon.trim() || undefined, idempotencyKey: key },
      });
      if (res?.checkoutUrl && /^https?:\/\//.test(String(res.checkoutUrl))) { window.location.href = res.checkoutUrl; return; }
      const intentId = res?.intent?._id || res?.intent?.id;
      if (intentId) { window.location.href = `${BASE_PATH}/pay/?i=${intentId}`; return; }
      setMsg(L("اتعمل طلب الدفع — كمّله من صفحة الدفع.", "Your payment request was created — finish it on the payment page."));
    } catch (e: any) {
      const code = String(e?.message || "");
      setErr(COUPON_ERRORS[code] || errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loading />;
  if (!course) return <Card><ErrorBox message={err || L("الكورس مش موجود", "The course doesn't exist")} onRetry={load} /></Card>;

  const price = Number(course.price || 0);
  const finalPrice = Math.round((price - (price * Number(course.discountPercent || 0)) / 100) * 100) / 100;
  const sym = (course.currency || "EGP") === "EGP" ? L("ج.م", "EGP") : (CURRENCY_SYMBOL[course.currency || "EGP"] || L("ج.م", "EGP"));

  return (
    <div className="pub-shell">
      <header className="pub-header">
        <div className="pub-header-inner">
          <Link href={slug ? `/s/?t=${slug}` : "/"} className="btn btn-ghost btn-sm">{L("← رجوع", "← Back")}</Link>
          <Link href="/" className="btn btn-primary btn-sm">{L("منهاج", "Manhaj")}</Link>
        </div>
      </header>

      <main className="pub-main">
        {err && <ErrorBox message={err} onRetry={load} />}
        {msg && <Notice>{msg}</Notice>}
        {preview && <Notice tone="warn">{L("دي معاينة: بتشوف الدروس المجانية بس. اشترك عشان تفتح الباقي.", "This is a preview: you see the free lessons only. Enrol to unlock the rest.")}</Notice>}

        <section className="store-hero">
          <div>
            <div className="chips" style={{ marginBottom: ".5rem" }}>
              {course.grade && <Badge>{course.grade}</Badge>}
              {course.subject && <Badge>{course.subject}</Badge>}
              {course.level && <Badge>{course.level}</Badge>}
              {course.certificate && <Badge tone="brand">{L("شهادة إتمام", "Certificate on completion")}</Badge>}
            </div>
            <h1>{course.title}</h1>
            {course.subtitle && <p className="muted">{course.subtitle}</p>}
            <div className="builder-meta" style={{ marginTop: ".8rem" }}>
              <span><b>{num(chapters.length)}</b> {L("باب", "chapters")}</span>
              <span><b>{num(lessonCount)}</b> {L("درس", "lessons")}</span>
              <span><b>{num(freeCount)}</b> {L("معاينة مجانية", "free previews")}</span>
              {course.instructor?.name && <span>{L("المدرس:", "Teacher:")} <b>{course.instructor.name}</b></span>}
            </div>
          </div>

          <Card className="buy-card">
            <div className="row-between">
              <strong className="tabular" style={{ fontSize: "1.35rem" }}>
                {finalPrice > 0 ? `${num(finalPrice)} ${sym}` : L("مجاني", "Free")}
              </strong>
              {Number(course.discountPercent) > 0 && <Badge tone="accent">-{num(course.discountPercent)}٪</Badge>}
            </div>
            {Number(course.discountPercent) > 0 && <div className="tiny muted">{L("بدل", "Instead of")} {num(price)} {sym}</div>}

            {!auth ? (
              <>
                <p className="small muted">{L("سجل دخول طالب عشان تشترك وتتابع تقدمك.", "Sign in as a student to enrol and track your progress.")}</p>
                <Link className="btn btn-primary btn-block" href={`/s/?t=${slug}#join`}>{L("دخول / حساب جديد", "Sign in / new account")}</Link>
              </>
            ) : enrolled ? (
              <Link className="btn btn-primary btn-block" href="/learn">{L("كمّل الكورس", "Continue the course")}</Link>
            ) : (
              <>
                <Button className="btn-block" onClick={enroll} disabled={busy}>
                  {busy ? L("لحظة…", "One moment…") : price > 0 ? L("ادفع وافتح الكورس", "Pay and unlock the course") : L("اشترك مجانًا", "Enrol for free")}
                </Button>
                {Number(course.monthlyPrice || 0) > 0 && price > 0 && (
                  <div className="row" style={{ gap: ".4rem", marginBottom: ".4rem" }}>
                    <Button variant={buyMode === "full" ? "primary" : "ghost"} size="sm" onClick={() => setBuyMode("full")}>
                      {L("دفعة واحدة", "One payment")}
                    </Button>
                    <Button variant={buyMode === "monthly" ? "primary" : "ghost"} size="sm" onClick={() => setBuyMode("monthly")}>
                      {L("شهري", "Monthly")} ({num(course.monthlyPrice)} {sym})
                    </Button>
                  </div>
                )}
                {price > 0 && (
                  <Field label={L("عندك كوبون؟", "Have a coupon?")} hint={L("بيتخصم من المبلغ على صفحة الدفع", "It's deducted from the amount on the payment page")}>
                    <Input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder={L("كود الخصم", "Discount code")} />
                  </Field>
                )}
              </>
            )}
            <ul className="tiny muted" style={{ marginTop: ".6rem", display: "grid", gap: ".25rem" }}>
              <li>• {L("وصول كامل لكل الدروس والملفات", "Full access to every lesson and file")}</li>
              <li>• {L("اسأل المعلم في أي وقت", "Ask the teacher any time")}</li>
              <li>• {L("واجبات وتصحيح", "Assignments and marking")}</li>
              <li>• {L("حصص مباشرة", "Live classes")}</li>
            </ul>
          </Card>
        </section>

        <div className="split">
          <div className="stack">
            {course.description && (
              <Card>
                <h2 className="card-title">{L("عن الكورس", "About the course")}</h2>
                <p className="small" style={{ whiteSpace: "pre-wrap" }}>{course.description}</p>
              </Card>
            )}

            <Card>
              <div className="row-between">
                <h2 className="card-title">{L("المحتوى", "Content")}</h2>
                <span className="tiny muted">{lessonCount} {L("درس", "lessons")}</span>
              </div>
              {chapters.length === 0 && <EmptyState title={L("المحتوى بيتجهّز", "The content is being prepared")}>{L("لسه مفيش دروس مضافة — المدرس بيجهّزها.", "No lessons added yet — your teacher is preparing them.")}</EmptyState>}
              {chapters.map((ch, ci) => (
                <details key={ci} open={ci === 0} className="curriculum">
                  <summary>
                    <strong>{ch.title}</strong>
                    <span className="tiny muted">{ch.units.reduce((n, u) => n + u.lessons.length, 0)} {L("درس", "lessons")}</span>
                  </summary>
                  {ch.units.map((u, ui) => (
                    <div key={ui} className="cur-unit">
                      <div className="tiny muted" style={{ padding: ".3rem .2rem" }}>{u.title === "دروس" ? L("دروس", "Lessons") : u.title}</div>
                      {u.lessons.map((l, li) => {
                        const lid = l.id || l._id;
                        const locked = !enrolled && !l.free;
                        return (
                          <div className="cur-lesson" key={li}>
                            <span className={`kind-chip kind-${l.kind || "video"}`}>{KIND_ICON[l.kind || "video"]}</span>
                            <span style={{ flex: 1 }}>{l.title}</span>
                            {l.free && <Badge tone="accent">{L("معاينة", "Preview")}</Badge>}
                            <span className="tiny muted tabular">{lessonDuration(l.durationSec)}</span>
                            {locked ? (
                              <span className="tiny muted">🔒</span>
                            ) : (
                              <Link className="tiny" style={{ color: "var(--brand)" }} href={`/learn/lesson/?id=${lid}${auth?.role === "teacher" ? "&preview=1" : ""}`}>{L("افتح", "Open")}</Link>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </details>
              ))}
            </Card>

            {(course.faq || []).length > 0 && (
              <Card>
                <h2 className="card-title">{L("أسئلة متكررة", "Frequently asked questions")}</h2>
                {(course.faq || []).map((f: Any, i: number) => (
                  <details key={i} className="faq-item">
                    <summary>{f.q}</summary>
                    <p className="small muted">{f.a}</p>
                  </details>
                ))}
              </Card>
            )}
          </div>

          <div className="stack">
            {(course.outcomes || []).length > 0 && (
              <Card>
                <h2 className="card-title">{L("هتطلع بإيه؟", "What you'll walk away with")}</h2>
                <ul className="timeline">
                  {(course.outcomes || []).map((o: string, i: number) => (
                    <li className="t-item" key={i}><span className="t-dot" /><span className="small">{o}</span></li>
                  ))}
                </ul>
              </Card>
            )}
            {course.instructor?.name && (
              <Card>
                <h2 className="card-title">{L("المدرس", "The teacher")}</h2>
                <div className="row" style={{ gap: ".6rem" }}>
                  <span className="avatar">{course.instructor.name[0]}</span>
                  <div>
                    <strong className="small">{course.instructor.name}</strong>
                    <div className="tiny muted">{course.instructor.bio || L("مدرس على منهاج", "A teacher on Manhaj")}</div>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function normalize(raw: Any): Any {
  if (!raw) return null;
  const unitsRaw: Any[] = raw.units || [];
  const lessonsRaw: Any[] = raw.lessons || [];
  const withId = (l: Any) => ({ ...l, id: l.id || l._id });
  const lessonsOfUnit = (unitId: Any) => lessonsRaw.filter((l: Any) => String(l.unitId) === String(unitId)).map(withId);
  const unitNode = (u: Any) => ({ title: u.title, lessons: (u.lessons || []).length ? u.lessons.map(withId) : lessonsOfUnit(u._id) });
  const chaptersRaw: Any[] = raw.chapters || [];
  const chapters = chaptersRaw.map((ch: Any) => {
    // الكورس بيخزّن الوحدات والدروس في مصفوفتين مسطحتين مربوطين بـchapterId وunitId
    const chUnits = unitsRaw.filter((u: Any) => String(u.chapterId) === String(ch._id));
    if ((ch.units || []).length) return { title: ch.title, units: ch.units.map(unitNode) };
    if (chUnits.length) return { title: ch.title, units: chUnits.map(unitNode) };
    return { title: ch.title, units: [{ title: "دروس", lessons: lessonsOfUnit(ch._id) }] };
  });
  // كورس من غير أبواب: نعرض وحداته زي ما هي بدل ما الصفحة تطلع فاضية
  if (!chapters.length && (unitsRaw.length || lessonsRaw.length)) {
    if (unitsRaw.length) chapters.push({ title: "", units: unitsRaw.map(unitNode) });
    else chapters.push({ title: "", units: [{ title: "دروس", lessons: lessonsRaw.map(withId) }] });
  }
  return { ...raw, chapters };
}
