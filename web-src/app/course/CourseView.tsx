"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, errorMessage, getStoredAuth, BASE_PATH } from "@/lib/api";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice } from "@/components/ui";
import { num } from "@/lib/format";
import { CURRENCY_SYMBOL, KIND_ICON, KIND_LABEL, Lesson, lessonDuration } from "@/lib/course";

type Any = any;

type Node = { title: string; lessons: { id?: string; _id?: string; title: string; free?: boolean; durationSec?: number; kind?: string }[] };

export default function CoursePage() {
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
    if (!id) { setErr("محتاج رقم الكورس في اللينك"); setLoading(false); return; }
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
    COUPON_INVALID: "الكوبون مش صحيح.",
    COUPON_EXPIRED: "الكوبون انتهت مدته.",
    COUPON_LIMIT_REACHED: "الكوبون خلص عدد مرات استخدامه.",
    COUPON_WRONG_COURSE: "الكوبون مش متاح للكورس ده.",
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
        setMsg("اتسجلت في الكورس ✓ — تقدر تبدأ فورًا.");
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
      setMsg("اتعمل طلب الدفع — كمّله من صفحة الدفع.");
    } catch (e: any) {
      const code = String(e?.message || "");
      setErr(COUPON_ERRORS[code] || errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loading />;
  if (!course) return <Card><ErrorBox message={err || "الكورس مش موجود"} onRetry={load} /></Card>;

  const price = Number(course.price || 0);
  const finalPrice = Math.round((price - (price * Number(course.discountPercent || 0)) / 100) * 100) / 100;
  const sym = CURRENCY_SYMBOL[course.currency || "EGP"] || "ج.م";

  return (
    <div className="pub-shell">
      <header className="pub-header">
        <div className="pub-header-inner">
          <Link href={slug ? `/s/?t=${slug}` : "/"} className="btn btn-ghost btn-sm">← رجوع</Link>
          <Link href="/" className="btn btn-primary btn-sm">منهاج</Link>
        </div>
      </header>

      <main className="pub-main">
        {err && <ErrorBox message={err} onRetry={load} />}
        {msg && <Notice>{msg}</Notice>}
        {preview && <Notice tone="warn">دي معاينة: بتشوف الدروس المجانية بس. اشترك عشان تفتح الباقي.</Notice>}

        <section className="store-hero">
          <div>
            <div className="chips" style={{ marginBottom: ".5rem" }}>
              {course.grade && <Badge>{course.grade}</Badge>}
              {course.subject && <Badge>{course.subject}</Badge>}
              {course.level && <Badge>{course.level}</Badge>}
              {course.certificate && <Badge tone="brand">شهادة إتمام</Badge>}
            </div>
            <h1>{course.title}</h1>
            {course.subtitle && <p className="muted">{course.subtitle}</p>}
            <div className="builder-meta" style={{ marginTop: ".8rem" }}>
              <span><b>{num(chapters.length)}</b> باب</span>
              <span><b>{num(lessonCount)}</b> درس</span>
              <span><b>{num(freeCount)}</b> معاينة مجانية</span>
              {course.instructor?.name && <span>المدرس: <b>{course.instructor.name}</b></span>}
            </div>
          </div>

          <Card className="buy-card">
            <div className="row-between">
              <strong className="tabular" style={{ fontSize: "1.35rem" }}>
                {finalPrice > 0 ? `${num(finalPrice)} ${sym}` : "مجاني"}
              </strong>
              {Number(course.discountPercent) > 0 && <Badge tone="accent">-{num(course.discountPercent)}٪</Badge>}
            </div>
            {Number(course.discountPercent) > 0 && <div className="tiny muted">بدل {num(price)} {sym}</div>}

            {!auth ? (
              <>
                <p className="small muted">سجل دخول طالب عشان تشترك وتتابع تقدمك.</p>
                <Link className="btn btn-primary btn-block" href={`/s/?t=${slug}#join`}>دخول / حساب جديد</Link>
              </>
            ) : enrolled ? (
              <Link className="btn btn-primary btn-block" href="/learn">كمّل الكورس</Link>
            ) : (
              <>
                <Button className="btn-block" onClick={enroll} disabled={busy}>
                  {busy ? "لحظة…" : price > 0 ? "ادفع وافتح الكورس" : "اشترك مجانًا"}
                </Button>
                {Number(course.monthlyPrice || 0) > 0 && price > 0 && (
                  <div className="row" style={{ gap: ".4rem", marginBottom: ".4rem" }}>
                    <Button variant={buyMode === "full" ? "primary" : "ghost"} size="sm" onClick={() => setBuyMode("full")}>
                      دفعة واحدة
                    </Button>
                    <Button variant={buyMode === "monthly" ? "primary" : "ghost"} size="sm" onClick={() => setBuyMode("monthly")}>
                      شهري ({num(course.monthlyPrice)} {sym})
                    </Button>
                  </div>
                )}
                {price > 0 && (
                  <Field label="عندك كوبون؟" hint="بيتخصم من المبلغ على صفحة الدفع">
                    <Input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="كود الخصم" />
                  </Field>
                )}
              </>
            )}
            <ul className="tiny muted" style={{ marginTop: ".6rem", display: "grid", gap: ".25rem" }}>
              <li>• وصول كامل لكل الدروس والملفات</li>
              <li>• اسأل المعلم في أي وقت</li>
              <li>• واجبات وتصحيح</li>
              <li>• حصص مباشرة</li>
            </ul>
          </Card>
        </section>

        <div className="split">
          <div className="stack">
            {course.description && (
              <Card>
                <h2 className="card-title">عن الكورس</h2>
                <p className="small" style={{ whiteSpace: "pre-wrap" }}>{course.description}</p>
              </Card>
            )}

            <Card>
              <div className="row-between">
                <h2 className="card-title">المحتوى</h2>
                <span className="tiny muted">{lessonCount} درس</span>
              </div>
              {chapters.length === 0 && <EmptyState title="المحتوى بيتجهّز">لسه مفيش دروس مضافة — المدرس بيجهّزها.</EmptyState>}
              {chapters.map((ch, ci) => (
                <details key={ci} open={ci === 0} className="curriculum">
                  <summary>
                    <strong>{ch.title}</strong>
                    <span className="tiny muted">{ch.units.reduce((n, u) => n + u.lessons.length, 0)} درس</span>
                  </summary>
                  {ch.units.map((u, ui) => (
                    <div key={ui} className="cur-unit">
                      <div className="tiny muted" style={{ padding: ".3rem .2rem" }}>{u.title}</div>
                      {u.lessons.map((l, li) => {
                        const lid = l.id || l._id;
                        const locked = !enrolled && !l.free;
                        return (
                          <div className="cur-lesson" key={li}>
                            <span className={`kind-chip kind-${l.kind || "video"}`}>{KIND_ICON[l.kind || "video"]}</span>
                            <span style={{ flex: 1 }}>{l.title}</span>
                            {l.free && <Badge tone="accent">معاينة</Badge>}
                            <span className="tiny muted tabular">{lessonDuration(l.durationSec)}</span>
                            {locked ? (
                              <span className="tiny muted">🔒</span>
                            ) : (
                              <Link className="tiny" style={{ color: "var(--brand)" }} href={`/learn/lesson/?id=${lid}${auth?.role === "teacher" ? "&preview=1" : ""}`}>افتح</Link>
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
                <h2 className="card-title">أسئلة متكررة</h2>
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
                <h2 className="card-title">هتطلع بإيه؟</h2>
                <ul className="timeline">
                  {(course.outcomes || []).map((o: string, i: number) => (
                    <li className="t-item" key={i}><span className="t-dot" /><span className="small">{o}</span></li>
                  ))}
                </ul>
              </Card>
            )}
            {course.instructor?.name && (
              <Card>
                <h2 className="card-title">المدرس</h2>
                <div className="row" style={{ gap: ".6rem" }}>
                  <span className="avatar">{course.instructor.name[0]}</span>
                  <div>
                    <strong className="small">{course.instructor.name}</strong>
                    <div className="tiny muted">{course.instructor.bio || "مدرس على منهاج"}</div>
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
