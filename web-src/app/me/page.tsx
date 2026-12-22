"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, newIdempotencyKey } from "@/lib/api";
import { ENROLLMENT_STATUS_LABEL, PAYMENT_STATUS_LABEL, arDate, arDateTime, money, moneyLabel, num, percent } from "@/lib/format";
import { useT } from "@/lib/i18n/provider";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  Loading,
  Notice,
  PageHeader,
  ProgressBar,
  Stat,
  Tabs,
} from "@/components/ui";
import { Guard } from "@/components/Guard";
import { useOffline } from "@/lib/offline";

type Tab = "courses" | "results" | "certificates" | "invoices";

export default function MePage() {
  const { t, locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const { lowBandwidth, setLowBandwidth, pending, installable, promptInstall, online, syncState, flush } = useOffline();
  const { auth, ready, authed, denied } = useRequireAuth(["student", "parent"]);
  const [tab, setTab] = useState<Tab>("courses");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [partial, setPartial] = useState<string>("");
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "warn"; text: string } | null>(null);
  const [busy, setBusy] = useState("");

  const [profile, setProfile] = useState<any>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [children, setChildren] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setPartial("");
    // طلب واحد مجمّع لصفحة حسابي (أسرع بكتير من ٤ طلبات)
    if (auth?.role !== "parent") {
      // نعرض آخر نسخة محفوظة فورًا (لو حديثة) وبعدين نحدّثها في الخلفية
      const CACHE_KEY = "manhaj.me.overview";
      try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.at && Date.now() - parsed.at < 10 * 60 * 1000 && parsed.data) {
            const o = parsed.data;
            setProfile(o.profile || null);
            setCourses(o.courses || []);
            setEnrollments(o.enrollments || []);
            setInvoices(o.invoices || []);
            setExams(o.exams || []);
            setAttempts(o.attempts || []);
            setLoading(false);
          }
        }
      } catch {}
      try {
        const o = await api<any>("/me/overview?parts=profile,courses,invoices", { noCache: true });
        // لو الفواتير أو الشهادات مش جاية في الـoverview، بنجيبها من مسارها مباشرة
        // (كان التاب بيقول ٠ والبيانات موجودة على السيرفر)
        if (!Array.isArray(o?.invoices) || o.invoices.length === 0) {
          try { const inv = await api<any>("/invoices"); if (Array.isArray(inv?.invoices)) o.invoices = inv.invoices; } catch {}
        }
        if (!Array.isArray(o?.profile?.certificates)) {
          try { const pr = await api<any>("/profile"); if (pr?.certificates) o.profile = { ...(o.profile || {}), ...pr }; } catch {}
        }
        setProfile(o.profile || null);
        setCourses(o.courses || []);
        setEnrollments(o.enrollments || []);
        setInvoices(o.invoices || []);
        setExams(o.exams || []);
        setAttempts(o.attempts || []);
        setLoading(false);
        try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: o })); } catch {}
        return;
      } catch {}
    }
    const results = await Promise.allSettled([
      api<any>("/profile"),
      api<any>("/courses"),
      api<any>("/invoices"),
      api<any>("/exams"),
      auth?.role === "parent" ? api<any>("/parents/children", { method: "POST", body: {} }) : Promise.resolve(null),
    ]);
    const [p, c, inv, ex, kids] = results;

    if (p.status === "fulfilled") setProfile(p.value);
    if (c.status === "fulfilled") {
      setCourses(c.value.courses || []);
      setEnrollments(c.value.enrollments || []);
    }
    if (inv.status === "fulfilled") setInvoices(inv.value.invoices || []);
    if (ex.status === "fulfilled") {
      setExams(ex.value.exams || []);
      setAttempts(ex.value.attempts || []);
    }
    if (kids.status === "fulfilled" && kids.value) setChildren(kids.value.children || []);

    const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    if (failed.length === results.length) {
      setError(failed[0].reason);
    } else if (failed.length) {
      setPartial(errorMessage(failed[0].reason));
    }
    setLoading(false);
  }, [auth?.role]);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const studentId = profile?.profile?.id ? String(profile.profile.id) : "";
  const isParent = auth?.role === "parent";

  const rows = useMemo(
    () =>
      enrollments
        .map((enr) => ({ enr, course: courses.find((c) => String(c._id) === String(enr.courseId)) }))
        .filter((r) => r.course),
    [courses, enrollments]
  );

  const myAttempts = useMemo(
    () =>
      attempts
        .filter((a) => !studentId || String(a.studentId) === studentId)
        .sort((a, b) => new Date(b.submittedAt || b.startedAt || 0).getTime() - new Date(a.submittedAt || a.startedAt || 0).getTime()),
    [attempts, studentId]
  );

  const submitted = myAttempts.filter((a) => a.submittedAt);
  const avg = submitted.length
    ? Math.round(submitted.reduce((n, a) => n + (Number(a.score || 0) / Math.max(1, Number(a.maxScore || 0))) * 100, 0) / submitted.length)
    : 0;
  const paidInvoices = invoices.filter((i) => i.status === "paid");
  // المستحق = الفواتير اللي لسه محتاجة دفع فعلًا (المسترجعة والملغية مش مستحقة)
  const openInvoices = invoices.filter((i) => ["open", "pending"].includes(String(i.status || "open")));

  const examTitle = (id: any) => exams.find((e) => String(e._id) === String(id))?.title || "امتحان";
  const courseTitle = (id: any) => courses.find((c) => String(c._id) === String(id))?.title || "كورس";

  const payInstallment = async (enr: any) => {
    setNotice(null);
    setBusy(String(enr._id));
    try {
      const res = await api<any>(`/enrollments/${enr._id}/pay-installment`, {
        method: "POST",
        body: { idempotencyKey: newIdempotencyKey("inst") },
      });
      // القسط بيفتح نيّة دفع: صفحة الدفع بتكمّل، والكورس بيفتح بعد تأكيد الدفع
      if (res?.checkoutUrl && /^https?:\/\//.test(String(res.checkoutUrl))) {
        window.location.href = String(res.checkoutUrl);
        return;
      }
      if (res?.intent?._id) {
        window.location.href = `/pay/?i=${res.intent._id}`;
        return;
      }
      setNotice({ tone: "ok", text: "القسط اتفتح للدفع — كمّل من صفحة الدفع." });
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel={isParent ? "ولي الأمر" : "الطالب"}>{null}</Guard>;
  }
  if (loading) return <Loading text="بجيب حسابك وكورساتك…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  return (
    <div className="stack">
      <PageHeader
        title={profile?.profile?.name || auth?.name || "حسابي"}
        subtitle={`${auth?.tenantName || auth?.tenantSlug || "أكاديميتي"} · ${isParent ? "ملف ولي الأمر" : "مساحة الطالب"}`}
        actions={
          <>
            <Button variant="ghost" onClick={load}>تحديث</Button>
            {auth?.tenantSlug && <Link href={`/s/?t=${auth.tenantSlug}`} className="btn btn-soft btn-sm">المتجر</Link>}
          </>
        }
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {partial && <Notice tone="warn">بعض البيانات مش راجعة من السيرفر: {partial}</Notice>}

      {isParent ? (
        <>
          <div className="stat-grid">
            <Stat label={t("me.children")} value={num(children.length)} hint="متابعة كاملة" accent />
            <Stat label="اشتراكاتهم" value={num(enrollments.length)} hint="كل الكورسات" />
            <Stat label={t("me.avg")} value={percent(avg)} hint={`${num(submitted.length)} ${t("me.examsTaken")}`} />
            <Stat label={t("me.due")} value={`${moneyLabel(openInvoices.reduce((n, i) => n + Number(i.amount || 0), 0))}`} hint={`${num(openInvoices.length)} ${t("me.openInvoices")}`} />
          </div>
          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">الأبناء</h2>
              <Link href="/parent/" className="btn btn-primary btn-sm">بوابة ولي الأمر</Link>
            </div>
            {children.length === 0 ? (
              <EmptyState title={t("me.emptyChildren")}>اطلب كود ولي الأمر من المدرس وسجّل بيه.</EmptyState>
            ) : (
              <div className="grid-2">
                {children.map((c) => (
                  <div key={String(c._id)} className="card card-flat" style={{ padding: ".9rem" }}>
                    <div className="row" style={{ gap: ".6rem" }}>
                      <span className="avatar avatar-accent">{c.name?.charAt(0) || "ط"}</span>
                      <div>
                        <strong className="small">{c.name || "طالب"}</strong>
                        <div className="tiny muted">{c.grade || "بدون صف"} · XP {num(c.xp || 0)}</div>
                      </div>
                    </div>
                    <div className="tiny muted" style={{ marginTop: ".5rem" }}>
                      آخر ظهور: {c.lastSeenAt ? arDateTime(c.lastSeenAt) : "—"}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      ) : (
        <>
          <div className="stat-grid">
            <Stat label={t("me.level")} value={num(profile?.profile?.level || 1)} hint={`${num(profile?.profile?.xp || 0)} نقطة XP`} accent />
            <Stat label={t("me.avg")} value={percent(profile?.profile?.avgScore ?? avg)} hint={`${num(submitted.length)} ${t("me.examsTaken")}`} />
            <Stat label={t("me.myCourses")} value={num(rows.length)} hint={`${num(rows.filter((r) => r.enr.paid).length)} ${t("me.paid")}`} />
            <Stat label={t("me.due")} value={`${moneyLabel(openInvoices.reduce((n, i) => n + Number(i.amount || 0), 0))}`} hint={`${num(openInvoices.length)} ${t("me.openInvoices")}`} />
          </div>

          <Tabs<Tab>
            active={tab}
            onChange={setTab}
            tabs={[
              { id: "courses", label: t("me.tabCourses") },
              { id: "results", label: t("me.tabResults") },
              { id: "certificates", label: `${t("me.tabCertificates")} (${num(profile?.certificates?.length || 0)})` },
              { id: "invoices", label: `${t("me.tabInvoices")} (${num(invoices.length)})` },
            ]}
          />

          {tab === "courses" && (
            <div className="stack">
              {rows.length === 0 ? (
                <EmptyState
                  title={t("me.emptyCourses")}
                  action={auth?.tenantSlug ? <Link href={`/s/?t=${auth.tenantSlug}`} className="btn btn-primary btn-sm">{t("me.goStore")}</Link> : <Link href="/" className="btn btn-primary btn-sm">الرئيسية</Link>}
                >
                  اشترك في كورس من متجر الأكاديمية، وبعد الدفع هتلاقي دروسك هنا.
                </EmptyState>
              ) : (
                rows.map(({ enr, course }: any) => {
                  const paid = enr.paid === true || (enr.paidTotal ?? 0) > 0;
                  const parts: any[] = enr.installments || [];
                  const nextPart = parts.find((p) => p.status === "due");
                  const lessons = (course.lessons || []).filter((l: any) => l.published);
                  const nextLesson = lessons.find((l: any) => !(enr.completedLessons || []).map(String).includes(String(l._id))) || lessons[0];
                  const progress = Number(enr.progressPct || 0);
                  return (
                    <Card key={String(enr._id)}>
                      <div className="row-between" style={{ alignItems: "flex-start" }}>
                        <div>
                          <h3 className="card-title" style={{ marginBottom: ".2rem" }}>{course.title}</h3>
                          <div className="tiny muted">
                            {num(lessons.length)} درس · {moneyLabel(course.price)}
                            {parts.length > 0 && ` · ${num(parts.filter((p) => p.status === "paid").length)} / ${num(parts.length)} أقساط`}
                          </div>
                        </div>
                        <Badge tone={paid ? "ok" : "warn"}>{paid ? t("me.subscribedPaid") : t("me.pendingPay")}</Badge>
                      </div>
                      <div style={{ margin: ".7rem 0 .4rem" }}>
                        <div className="row-between tiny muted"><span>التقدم</span><span>{percent(progress)}</span></div>
                        <ProgressBar value={progress} />
                      </div>
                      {parts.length > 0 && (
                        <div className="row" style={{ gap: ".4rem", marginBottom: ".6rem" }}>
                          {parts.map((p) => (
                            <Badge key={String(p._id || p.n)} tone={p.status === "paid" ? "ok" : "warn"}>
                              قسط {num(p.n)}: {money(p.amount)} ج — {ENROLLMENT_STATUS_LABEL[p.status] || p.status}
                              {p.dueAt ? ` (${arDate(p.dueAt)})` : ""}
                            </Badge>
                          ))}
                        </div>
                      )}
                      <div className="row">
                        {paid && nextLesson ? (
                          <Link href={`/learn/lesson/?id=${nextLesson._id}`} className="btn btn-primary btn-sm">كمّل الدرس</Link>
                        ) : paid ? (
                          <span className="tiny muted">مفيش دروس منشورة لسه.</span>
                        ) : nextPart ? (
                          <Button size="sm" onClick={() => payInstallment(enr)} disabled={busy === String(enr._id)}>
                            {busy === String(enr._id) ? "بيدفع…" : `ادفع القسط الجاي (${money(nextPart.amount)} ج)`}
                          </Button>
                        ) : (
                          <Link href={`/course/?id=${course._id}${auth?.tenantSlug ? `&tenant=${auth.tenantSlug}` : ""}`} className="btn btn-primary btn-sm">أكمل الدفع</Link>
                        )}
                        {paid && <Link href={`/learn/exam/?course=${course._id}`} className="btn btn-ghost btn-sm">امتحانات الكورس</Link>}
                        <Link href={`/course/?id=${course._id}${auth?.tenantSlug ? `&tenant=${auth.tenantSlug}` : ""}`} className="btn btn-ghost btn-sm">تفاصيل الكورس</Link>
                      </div>
                    </Card>
                  );
                })
              )}
            </div>
          )}

          {tab === "results" && (
            <div className="stack">
              <Card>
                <div className="row-between" style={{ marginBottom: ".6rem" }}>
                  <h2 className="section-title">نتايجي</h2>
                  <Badge>{num(submitted.length)} امتحان</Badge>
                </div>
                {myAttempts.length === 0 ? (
                  <EmptyState title={t("me.emptyResults")} action={<Link href="/learn/exam/" className="btn btn-primary btn-sm">الامتحانات المتاحة</Link>}>
                    أول امتحان تسلّمه هتظهر درجته هنا.
                  </EmptyState>
                ) : (
                  <div className="table-wrap">
                    <table className="table" style={{ minWidth: 500 }}>
                      <thead>
                        <tr><th>الامتحان</th><th>التاريخ</th><th>الدرجة</th><th>النسبة</th><th>ملاحظات</th></tr>
                      </thead>
                      <tbody>
                        {myAttempts.map((a) => {
                          const pct = Number(a.maxScore) > 0 ? Math.round((Number(a.score || 0) / Number(a.maxScore)) * 100) : 0;
                          return (
                            <tr key={String(a._id)}>
                              <td>{examTitle(a.examId)}</td>
                              <td className="small muted">{arDate(a.submittedAt || a.startedAt)}</td>
                              <td className="tabular bold">{a.submittedAt ? `${num(a.score || 0)} / ${num(a.maxScore || 0)}` : "—"}</td>
                              <td>{a.submittedAt ? <Badge tone={pct >= 50 ? "ok" : "warn"}>{percent(pct)}</Badge> : <Badge>مفتوحة</Badge>}</td>
                              <td className="tiny muted">
                                {a.late ? "تسليم متأخر " : ""}
                                {a.tabSwitches ? `· تبديل تبويب ${num(a.tabSwitches)}` : ""}
                                {!a.late && !a.tabSwitches ? "—" : ""}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              <Card>
                <h2 className="card-title">مسابقاتي</h2>
                {(profile?.contests || []).length === 0 ? (
                  <EmptyState title="مفيش مسابقات لسه" action={<Link href="/contests/" className="btn btn-primary btn-sm">المسابقات</Link>}>
                    ادخل مسابقة من صفحة المسابقات وهتلاقي نتيجتك هنا.
                  </EmptyState>
                ) : (
                  <div className="stack-sm" style={{ marginTop: ".5rem" }}>
                    {profile.contests.map((c: any, i: number) => (
                      <div key={i} className="list-item">
                        <span className="small">{c.title}</span>
                        <span className="row" style={{ gap: ".4rem" }}>
                          <Badge tone={c.submitted ? "ok" : "warn"}>{c.submitted ? "مسلّمة" : "مفتوحة"}</Badge>
                          <span className="tabular small">{num(c.score || 0)} / {num(c.total || 0)}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {tab === "certificates" && (
            <Card>
              <h2 className="card-title">شهاداتي</h2>
              {(profile?.certificates || []).length === 0 ? (
                <EmptyState title={t("me.emptyCerts")}>الشهادات بتتصدر بعد إتمام الكورس.</EmptyState>
              ) : (
                <div className="grid-2" style={{ marginTop: ".6rem" }}>
                  {profile.certificates.map((c: any, i: number) => (
                    <div key={i} className="card card-flat" style={{ padding: ".9rem" }}>
                      <Badge tone="brand">شهادة إتمام</Badge>
                      <div className="bold" style={{ marginTop: ".5rem" }}>{c.title}</div>
                      <div className="small" style={{ color: "var(--brand)" }}>{c.courseTitle || c.course?.title || L("كورس", "Course")}</div>
                      <div className="tiny muted">الكود: <span className="code-inline">{c.code || "—"}</span></div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {tab === "invoices" && (
            <>
            <Card>
              <div className="row-between">
                <h2 className="card-title">وضع الإنترنت الضعيف</h2>
                <label className="row small" style={{ gap: ".4rem" }}>
                  <input type="checkbox" checked={lowBandwidth} onChange={(e) => setLowBandwidth(e.target.checked)} />
                  {lowBandwidth ? "مفعّل" : "مقفول"}
                </label>
              </div>
              <p className="small muted" style={{ marginTop: ".35rem" }}>
                بيخفّف الصور والحركات ويأجّل غير المهم، وبيحفظ اللي بتعمله لو النت قطع لحد ما يرجع. {pending.length > 0 ? `${pending.length} عملية مستنية المزامنة.` : ""}
              </p>
              <div className="row" style={{ marginTop: ".6rem", gap: ".4rem", flexWrap: "wrap" }}>
                {installable && <Button variant="soft" onClick={() => promptInstall()}>ثبّت التطبيق على جهازك</Button>}
                {!online && <Badge tone="warn">مفيش إنترنت — الشغل بيتحفظ هنا</Badge>}
                {pending.length > 0 && (
                  <Button variant="ghost" onClick={() => flush()} disabled={syncState === "syncing"}>
                    {syncState === "syncing" ? "بزامن…" : `زامن ${pending.length} عملية`}
                  </Button>
                )}
              </div>
            </Card>
            <Card>
              <div className="row-between" style={{ marginBottom: ".6rem" }}>
                <h2 className="section-title">{t("me.invoices")}</h2>
                <Badge>{num(invoices.length)} فاتورة</Badge>
              </div>
              {invoices.length === 0 ? (
                <EmptyState title={t("me.emptyInvoices")}>أول ما تشترك في كورس، الفاتورة هتظهر هنا.</EmptyState>
              ) : (
                <div className="table-wrap">
                  <table className="table" style={{ minWidth: 420 }}>
                    <thead>
                      <tr><th>التاريخ</th><th>البيان</th><th>المبلغ</th><th>الحالة</th></tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv) => (
                        <tr key={String(inv._id)}>
                          <td className="small muted">{arDate(inv.createdAt || inv.issuedAt)}</td>
                          <td>{inv.title || courseTitle(inv.courseId)}</td>
                          <td className="tabular bold">{moneyLabel(inv.amount)}</td>
                          <td><Badge tone={inv.status === "paid" ? "ok" : inv.status === "refunded" ? "danger" : "warn"}>{PAYMENT_STATUS_LABEL[inv.status] || inv.status || "—"}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {paidInvoices.length > 0 && (
                <p className="tiny muted" style={{ marginTop: ".6rem" }}>
                  {L("إجمالي المدفوع:", "Total paid:")} {moneyLabel(paidInvoices.reduce((n, i) => n + Number(i.amount || 0), 0))}
                </p>
              )}
            </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
