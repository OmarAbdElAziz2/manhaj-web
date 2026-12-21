"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, Select } from "@/components/ui";
import { api, errorMessage, newIdempotencyKey } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/format";

function CourseInner() {
  const params = useSearchParams();
  const id = params.get("id") || "";
  const tenant = params.get("tenant") || "";
  const { auth, ready } = useAuth();
  const [course, setCourse] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [internalCourse, setInternalCourse] = useState<any>(null);
  const [enrollment, setEnrollment] = useState<any>(null);
  const [couponCode, setCouponCode] = useState("");
  const [voucherCode, setVoucherCode] = useState("");
  const [method, setMethod] = useState("fawry");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "warn"; text: string } | null>(null);
  const [intent, setIntent] = useState<any>(null);

  const load = useCallback(async () => {
    if (!id) {
      setLoading(false);
      setError({ code: "NOT_FOUND" });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api<any>(`/public/courses/${id}`, { query: { tenant } });
      setCourse(res.course);
      if (ready && auth) {
        try {
          const mine = await api<any>("/courses");
          const enr = (mine.enrollments || []).find((e: any) => String(e.courseId) === String(id));
          setEnrollment(enr || null);
          if (enr && (enr.paid === true || (enr.paidTotal ?? 0) > 0)) {
            const ic = await api<any>(`/courses/${id}`);
            setInternalCourse(ic.course);
          }
        } catch {
          // ignore secondary fetch failures
        }
      }
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [id, tenant, ready, auth]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const enrollAndPay = async () => {
    setNotice(null);
    setBusy("pay");
    try {
      if (!auth) return;
      if (!enrollment) {
        const enr = await api<any>("/enrollments", { method: "POST", body: { courseId: id } });
        setEnrollment(enr.enrollment);
      }
      const res = await api<any>("/payments/intent", {
        method: "POST",
        body: { courseId: id, method, idempotencyKey: newIdempotencyKey("pay") },
      });
      setIntent(res.payment);
      setNotice({ tone: "ok", text: `تم تسجيل طلب الدفع — المرجع ${res.payment?.reference || "SIM"} — المدرس بيعتمده ويفتح الكورس.` });
      if (auth.tenantSlug) load();
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  const redeemCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setBusy("coupon");
    try {
      const res = await api<any>("/coupons/redeem", {
        method: "POST",
        body: { code: couponCode.trim(), courseId: id, idempotencyKey: newIdempotencyKey("cpn") },
      });
      setNotice({ tone: "ok", text: `الكوبون اتطبق: السعر بعد الخصم ${money(res.final)} ج (خصم ${money(res.discount)} ج). الكورس اتفتح!` });
      setCouponCode("");
      await load();
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  const redeemVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setBusy("voucher");
    try {
      await api<any>("/vouchers/redeem", { method: "POST", body: { code: voucherCode.trim() } });
      setNotice({ tone: "ok", text: "كود الشحن اتستخدم والكورس اتفتح." });
      setVoucherCode("");
      await load();
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  const createPlan = async () => {
    setNotice(null);
    setBusy("installments");
    try {
      const res = await api<any>(`/courses/${id}/installments`, { method: "POST", body: { parts: 3 } });
      setNotice({ tone: "ok", text: `اتقسم على ٣ أقساط (${(res.installments || []).map((x: any) => money(x.amount)).join(" / ")} ج). ادفع أول قسط من حسابك.` });
      await load();
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  const paid = enrollment && (enrollment.paid === true || (enrollment.paidTotal ?? 0) > 0);
  const firstFreeLesson = internalCourse?.lessons?.find((l: any) => l.free && l.published);

  if (loading) return <div className="pub-shell"><PublicHeader tenantName={course?.title} /><main className="pub-main"><Loading text="بجيب بيانات الكورس…" /></main></div>;
  if (error || !course) {
    return (
      <div className="pub-shell">
        <PublicHeader />
        <main className="pub-main">
          <ErrorBox message={error ? errorMessage(error) : "الكورس مش موجود."} onRetry={load} />
          <div style={{ marginTop: "1rem" }}><Link href="/" className="btn btn-ghost">الرئيسية</Link></div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  return (
    <div className="pub-shell">
      <PublicHeader
        links={tenant ? [
          { href: `/s/${tenant}/`, label: "المتجر" },
          { href: "/plans", label: "الباقات" },
          { href: "/contests", label: "المسابقات" },
        ] : undefined}
        cta={auth ? { href: auth.role === "teacher" ? "/dashboard/" : auth.role === "parent" ? "/parent/" : "/learn/", label: "حسابي" } : undefined}
      />
      <main className="pub-main">
        <div className="grid-2" style={{ alignItems: "start", gridTemplateColumns: "minmax(0, 1.4fr) minmax(280px, .8fr)" }}>
          <div className="stack">
            <Card>
              <div className="row" style={{ marginBottom: ".5rem" }}>
                <Badge tone="brand">{course.grade || "كورس"}</Badge>
                {course.subject && <Badge>{course.subject}</Badge>}
                <Badge tone="ok">{course.freeLessons || 0} درس مجاني</Badge>
              </div>
              <h1 style={{ fontSize: "1.8rem" }}>{course.title}</h1>
              <p className="muted" style={{ marginTop: ".5rem" }}>{course.subtitle || "شرح كامل، مذكرات، وامتحانات بعد كل درس."}</p>
              <div className="row small muted" style={{ marginTop: "1rem" }}>
                <span>{course.exams || 0} امتحان منشور</span>
                <span>·</span>
                <span>تصحيح آلي ونتيجة فورية</span>
                <span>·</span>
                <span>محتوى على السيرفر</span>
              </div>
            </Card>

            <Card>
              <h2 className="section-title" style={{ marginBottom: ".75rem" }}>محتوى الكورس</h2>
              {(course.chapters || []).length === 0 ? (
                <EmptyState title="المحتوى بيتجهز">المدرس لسه بيضيف الأبواب والدروس.</EmptyState>
              ) : (
                <div className="stack">
                  {course.chapters.map((ch: any, i: number) => (
                    <div key={i}>
                      <div className="row-between" style={{ marginBottom: ".4rem" }}>
                        <strong>{ch.title}</strong>
                        <span className="tiny muted">{ch.units?.length || 0} وحدة</span>
                      </div>
                      {ch.units?.map((u: any, j: number) => (
                        <div key={j} className="card card-flat" style={{ padding: ".75rem", marginBottom: ".5rem", background: "var(--surface-2)" }}>
                          <div className="small bold" style={{ marginBottom: ".35rem" }}>{u.title}</div>
                          {(u.lessons || []).length === 0 ? (
                            <span className="tiny muted">مفيش دروس لسه</span>
                          ) : (
                            u.lessons.map((l: any, k: number) => (
                              <div key={k} className="row-between" style={{ padding: ".3rem 0" }}>
                                <span className="small">{k + 1}. {l.title}</span>
                                <span className="row" style={{ gap: ".35rem" }}>
                                  {l.free && <Badge tone="ok">مجاني</Badge>}
                                  <span className="tiny muted">{Math.round((l.durationSec || 0) / 60)} د</span>
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="stack">
            <Card>
              <div className="row-between">
                <span className="muted small">سعر الكورس</span>
                <strong style={{ fontSize: "1.7rem", color: "var(--brand)" }}>{money(course.price)} <span className="small">ج.م</span></strong>
              </div>
              <hr className="divider" />
              {notice && <div style={{ marginBottom: ".7rem" }}><Notice tone={notice.tone}>{notice.text}</Notice></div>}

              {paid ? (
                <div className="stack-sm">
                  <div className="ok-box">أنت مشترك ومدفوع — الكورس مفتوح بالكامل.</div>
                  {firstFreeLesson && (
                    <Link href={`/learn/lesson/?id=${firstFreeLesson._id || firstFreeLesson.id}`} className="btn btn-ghost btn-block">شوف الدرس المجاني</Link>
                  )}
                  <Link href="/learn/" className="btn btn-primary btn-block">روح لمساحتي</Link>
                </div>
              ) : !ready ? (
                <Loading />
              ) : !auth ? (
                <div className="stack-sm">
                  <Link href={`/auth/?next=${encodeURIComponent(`/course/?id=${id}${tenant ? `&tenant=${tenant}` : ""}`)}`} className="btn btn-primary btn-block">سجّل أو ادخل للشراء</Link>
                  <p className="tiny muted">لازم حساب طالب في الأكاديمية عشان تشترك.</p>
                </div>
              ) : auth.role !== "student" ? (
                <div className="stack-sm">
                  <div className="warn-box">شراء الكورسات متاح لحساب الطالب. أنت داخل كـ {auth.role}.</div>
                  <Link href={auth.role === "teacher" ? "/dashboard/" : "/"} className="btn btn-ghost btn-block">روح للوحتك</Link>
                </div>
              ) : (
                <div className="stack">
                  {enrollment && !paid && (
                    <div className="warn-box">أنت مسجّل في الكورس بس لسه محتاج تكمل الدفع.</div>
                  )}
                  {!enrollment && (
                    <Button onClick={enrollAndPay} disabled={busy === "pay"} className="btn-block">
                      {busy === "pay" ? "بيسجل الطلب…" : "اشترك وادفع أونلاين (محاكاة)"}
                    </Button>
                  )}
                  {enrollment && !paid && (
                    <>
                      <Field label="طريقة الدفع">
                        <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                          <option value="fawry">فوري</option>
                          <option value="vodafone">فودافون كاش</option>
                          <option value="instapay">إنستاباي</option>
                          <option value="card">بطاقة</option>
                        </Select>
                      </Field>
                      <Button onClick={enrollAndPay} disabled={busy === "pay"} className="btn-block">
                        {busy === "pay" ? "بيسجل الطلب…" : "سجّل طلب الدفع"}
                      </Button>
                    </>
                  )}
                  {intent && (
                    <div className="small muted">
                      المرجع: <span className="code-inline">{intent.reference}</span> · الحالة: {intent.status}
                    </div>
                  )}
                  <hr className="divider" />
                  <form onSubmit={redeemCoupon} className="stack-sm">
                    <Field label="كود خصم">
                      <Input value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="مثال: MHJ25" dir="ltr" />
                    </Field>
                    <Button type="submit" variant="soft" disabled={busy === "coupon" || !couponCode.trim()}>
                      {busy === "coupon" ? "بيطبق…" : "طبّق الكوبون"}
                    </Button>
                  </form>
                  <form onSubmit={redeemVoucher} className="stack-sm">
                    <Field label="كود شحن">
                      <Input value={voucherCode} onChange={(e) => setVoucherCode(e.target.value)} placeholder="MHJ-XXXX" dir="ltr" />
                    </Field>
                    <Button type="submit" variant="ghost" disabled={busy === "voucher" || !voucherCode.trim()}>
                      {busy === "voucher" ? "بيتحقق…" : "استخدم كود الشحن"}
                    </Button>
                  </form>
                  <Button variant="ghost" onClick={createPlan} disabled={busy === "installments"}>
                    {busy === "installments" ? "بيقسّم…" : "قسّط على ٣ أقساط"}
                  </Button>
                  <p className="tiny muted">كل العمليات بتتحفظ على السيرفر ومحمية من التكرار.</p>
                </div>
              )}
            </Card>

            <Card>
              <h2 className="card-title">اللي هتاخده</h2>
              <ul className="stack-sm small muted" style={{ lineHeight: 1.9 }}>
                <li>✓ شرح كامل لكل درس</li>
                <li>✓ مذكرة PDF لكل وحدة</li>
                <li>✓ امتحان بعد كل درس</li>
                <li>✓ تصحيح آلي ونتيجة فورية</li>
                <li>✓ تقارير لولي الأمر</li>
              </ul>
              {tenant && (
                <Link href={`/s/${tenant}/`} className="btn btn-ghost btn-sm" style={{ marginTop: ".8rem" }}>رجوع لمتجر الأكاديمية</Link>
              )}
            </Card>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export default function CoursePage() {
  return (
    <Suspense fallback={<Loading />}>
      <CourseInner />
    </Suspense>
  );
}
