"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, newIdempotencyKey } from "@/lib/api";
import { ENROLLMENT_STATUS_LABEL, PAYMENT_STATUS_LABEL, PAYMENT_STATUS_LABEL_EN, arDate, arDateTime, money, moneyLabel, num, percent, systemTextLabel } from "@/lib/format";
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

  const examTitle = (id: any) => exams.find((e) => String(e._id) === String(id))?.title || L("امتحان", "Exam");
  const courseTitle = (id: any) => courses.find((c) => String(c._id) === String(id))?.title || L("كورس", "Course");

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
      setNotice({ tone: "ok", text: L("القسط اتفتح للدفع — كمّل من صفحة الدفع.", "The instalment is open for payment — finish it on the payment page.") });
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel={isParent ? L("ولي الأمر", "Parent") : L("الطالب", "Student")}>{null}</Guard>;
  }
  if (loading) return <Loading text={L("بجيب حسابك وكورساتك…", "Loading your account and courses…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  return (
    <div className="stack">
      <PageHeader
        title={profile?.profile?.name || auth?.name || L("حسابي", "My account")}
        subtitle={`${auth?.tenantName || auth?.tenantSlug || L("أكاديميتي", "My academy")} · ${isParent ? L("ملف ولي الأمر", "Parent profile") : L("مساحة الطالب", "Student space")}`}
        actions={
          <>
            <Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>
            {auth?.tenantSlug && <Link href={`/s/?t=${auth.tenantSlug}`} className="btn btn-soft btn-sm">{L("المتجر", "Store")}</Link>}
          </>
        }
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {partial && <Notice tone="warn">{L("بعض البيانات مش راجعة من السيرفر:", "Some data did not come back from the server:")} {partial}</Notice>}

      {isParent ? (
        <>
          <div className="stat-grid">
            <Stat label={t("me.children")} value={num(children.length)} hint={L("متابعة كاملة", "full follow-up")} accent />
            <Stat label={L("اشتراكاتهم", "Enrolments")} value={num(enrollments.length)} hint={L("كل الكورسات", "all courses")} />
            <Stat label={t("me.avg")} value={percent(avg)} hint={`${num(submitted.length)} ${t("me.examsTaken")}`} />
            <Stat label={t("me.due")} value={`${moneyLabel(openInvoices.reduce((n, i) => n + Number(i.amount || 0), 0))}`} hint={`${num(openInvoices.length)} ${t("me.openInvoices")}`} />
          </div>
          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">{L("الأبناء", "Children")}</h2>
              <Link href="/parent/" className="btn btn-primary btn-sm">{L("بوابة ولي الأمر", "Parent portal")}</Link>
            </div>
            {children.length === 0 ? (
              <EmptyState title={t("me.emptyChildren")}>{L("اطلب كود ولي الأمر من المدرس وسجّل بيه.", "Ask the teacher for the parent code and sign up with it.")}</EmptyState>
            ) : (
              <div className="grid-2">
                {children.map((c) => (
                  <div key={String(c._id)} className="card card-flat" style={{ padding: ".9rem" }}>
                    <div className="row" style={{ gap: ".6rem" }}>
                      <span className="avatar avatar-accent">{c.name?.charAt(0) || L("ط", "S")}</span>
                      <div>
                        <strong className="small">{c.name || L("طالب", "Student")}</strong>
                        <div className="tiny muted">{c.grade || L("بدون صف", "no grade")} · XP {num(c.xp || 0)}</div>
                      </div>
                    </div>
                    <div className="tiny muted" style={{ marginTop: ".5rem" }}>
                      {L("آخر ظهور:", "Last seen:")} {c.lastSeenAt ? arDateTime(c.lastSeenAt) : "—"}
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
            <Stat label={t("me.level")} value={num(profile?.profile?.level || 1)} hint={`${num(profile?.profile?.xp || 0)} ${L("نقطة XP", "XP")}`} accent />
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
                  {L("اشترك في كورس من متجر الأكاديمية، وبعد الدفع هتلاقي دروسك هنا.", "Subscribe to a course from the academy store; once you have paid your lessons appear here.")}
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
                            {num(lessons.length)} {L("درس", "lessons")} · {moneyLabel(course.price)}
                            {parts.length > 0 && ` · ${num(parts.filter((p) => p.status === "paid").length)} / ${num(parts.length)} ${L("أقساط", "instalments")}`}
                          </div>
                        </div>
                        <Badge tone={paid ? "ok" : "warn"}>{paid ? t("me.subscribedPaid") : t("me.pendingPay")}</Badge>
                      </div>
                      <div style={{ margin: ".7rem 0 .4rem" }}>
                        <div className="row-between tiny muted"><span>{L("التقدم", "Progress")}</span><span>{percent(progress)}</span></div>
                        <ProgressBar value={progress} />
                      </div>
                      {parts.length > 0 && (
                        <div className="row" style={{ gap: ".4rem", marginBottom: ".6rem" }}>
                          {parts.map((p) => (
                            <Badge key={String(p._id || p.n)} tone={p.status === "paid" ? "ok" : "warn"}>
                              {L("قسط", "Instalment")} {num(p.n)}: {money(p.amount)} {L("ج", "EGP")} — {ENROLLMENT_STATUS_LABEL[p.status] || p.status}
                              {p.dueAt ? ` (${arDate(p.dueAt)})` : ""}
                            </Badge>
                          ))}
                        </div>
                      )}
                      <div className="row">
                        {paid && nextLesson ? (
                          <Link href={`/learn/lesson/?id=${nextLesson._id}`} className="btn btn-primary btn-sm">{L("كمّل الدرس", "Continue the lesson")}</Link>
                        ) : paid ? (
                          <span className="tiny muted">{L("مفيش دروس منشورة لسه.", "No lessons published yet.")}</span>
                        ) : nextPart ? (
                          <Button size="sm" onClick={() => payInstallment(enr)} disabled={busy === String(enr._id)}>
                            {busy === String(enr._id) ? L("بيدفع…", "Paying…") : `${L("ادفع القسط الجاي", "Pay the next instalment")} (${money(nextPart.amount)} ${L("ج", "EGP")})`}
                          </Button>
                        ) : (
                          <Link href={`/course/?id=${course._id}${auth?.tenantSlug ? `&tenant=${auth.tenantSlug}` : ""}`} className="btn btn-primary btn-sm">{L("أكمل الدفع", "Finish payment")}</Link>
                        )}
                        {paid && <Link href={`/learn/exam/?course=${course._id}`} className="btn btn-ghost btn-sm">{L("امتحانات الكورس", "Course exams")}</Link>}
                        <Link href={`/course/?id=${course._id}${auth?.tenantSlug ? `&tenant=${auth.tenantSlug}` : ""}`} className="btn btn-ghost btn-sm">{L("تفاصيل الكورس", "Course details")}</Link>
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
                  <h2 className="section-title">{L("نتايجي", "My results")}</h2>
                  <Badge>{num(submitted.length)} {L("امتحان", "exams")}</Badge>
                </div>
                {myAttempts.length === 0 ? (
                  <EmptyState title={t("me.emptyResults")} action={<Link href="/learn/exam/" className="btn btn-primary btn-sm">{L("الامتحانات المتاحة", "Available exams")}</Link>}>
                    {L("أول امتحان تسلّمه هتظهر درجته هنا.", "Your first submitted exam mark will appear here.")}
                  </EmptyState>
                ) : (
                  <div className="table-wrap">
                    <table className="table" style={{ minWidth: 500 }}>
                      <thead>
                        <tr><th>{L("الامتحان", "Exam")}</th><th>{L("التاريخ", "Date")}</th><th>{L("الدرجة", "Mark")}</th><th>{L("النسبة", "Percentage")}</th><th>{L("ملاحظات", "Notes")}</th></tr>
                      </thead>
                      <tbody>
                        {myAttempts.map((a) => {
                          const pct = Number(a.maxScore) > 0 ? Math.round((Number(a.score || 0) / Number(a.maxScore)) * 100) : 0;
                          return (
                            <tr key={String(a._id)}>
                              <td>{examTitle(a.examId)}</td>
                              <td className="small muted">{arDate(a.submittedAt || a.startedAt)}</td>
                              <td className="tabular bold">{a.submittedAt ? `${num(a.score || 0)} / ${num(a.maxScore || 0)}` : "—"}</td>
                              <td>{a.submittedAt ? <Badge tone={pct >= 50 ? "ok" : "warn"}>{percent(pct)}</Badge> : <Badge>{L("مفتوحة", "Open")}</Badge>}</td>
                              <td className="tiny muted">
                                {a.late ? L("تسليم متأخر ", "Late submission ") : ""}
                                {a.tabSwitches ? `· ${L("تبديل تبويب", "tab switches")} ${num(a.tabSwitches)}` : ""}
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
                <h2 className="card-title">{L("مسابقاتي", "My contests")}</h2>
                {(profile?.contests || []).length === 0 ? (
                  <EmptyState title={L("مفيش مسابقات لسه", "No contests yet")} action={<Link href="/contests/" className="btn btn-primary btn-sm">{L("المسابقات", "Contests")}</Link>}>
                    {L("ادخل مسابقة من صفحة المسابقات وهتلاقي نتيجتك هنا.", "Join a contest from the contests page and your result appears here.")}
                  </EmptyState>
                ) : (
                  <div className="stack-sm" style={{ marginTop: ".5rem" }}>
                    {profile.contests.map((c: any, i: number) => (
                      <div key={i} className="list-item">
                        <span className="small">{c.title}</span>
                        <span className="row" style={{ gap: ".4rem" }}>
                          <Badge tone={c.submitted ? "ok" : "warn"}>{c.submitted ? L("مسلّمة", "Submitted") : L("مفتوحة", "Open")}</Badge>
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
              <h2 className="card-title">{L("شهاداتي", "My certificates")}</h2>
              {(profile?.certificates || []).length === 0 ? (
                <EmptyState title={t("me.emptyCerts")}>{L("الشهادات بتتصدر بعد إتمام الكورس.", "Certificates are issued after you finish the course.")}</EmptyState>
              ) : (
                <div className="grid-2" style={{ marginTop: ".6rem" }}>
                  {profile.certificates.map((c: any, i: number) => (
                    <div key={i} className="card card-flat" style={{ padding: ".9rem" }}>
                      <Badge tone="brand">{L("شهادة إتمام", "Certificate of completion")}</Badge>
                      <div className="bold" style={{ marginTop: ".5rem" }}>{c.title}</div>
                      <div className="small" style={{ color: "var(--brand)" }}>{c.courseTitle || c.course?.title || L("كورس", "Course")}</div>
                      <div className="tiny muted">{L("الكود:", "Code:")} <span className="code-inline">{c.code || "—"}</span></div>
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
                <h2 className="card-title">{L("وضع الإنترنت الضعيف", "Low-bandwidth mode")}</h2>
                <label className="row small" style={{ gap: ".4rem" }}>
                  <input type="checkbox" checked={lowBandwidth} onChange={(e) => setLowBandwidth(e.target.checked)} />
                  {lowBandwidth ? L("مفعّل", "On") : L("مقفول", "Off")}
                </label>
              </div>
              <p className="small muted" style={{ marginTop: ".35rem" }}>
                {L("بيخفّف الصور والحركات ويأجّل غير المهم، وبيحفظ اللي بتعمله لو النت قطع لحد ما يرجع.", "It lightens images and animation, postpones what is not urgent, and keeps what you do if the connection drops until it returns.")}{" "}{pending.length > 0 ? `${pending.length} عملية مستنية المزامنة.` : ""}
              </p>
              <div className="row" style={{ marginTop: ".6rem", gap: ".4rem", flexWrap: "wrap" }}>
                {installable && <Button variant="soft" onClick={() => promptInstall()}>{L("ثبّت التطبيق على جهازك", "Install the app on your device")}</Button>}
                {!online && <Badge tone="warn">{L("مفيش إنترنت — الشغل بيتحفظ هنا", "No connection — work is saved here")}</Badge>}
                {pending.length > 0 && (
                  <Button variant="ghost" onClick={() => flush()} disabled={syncState === "syncing"}>
                    {syncState === "syncing" ? L("بزامن…", "Syncing…") : `${L("زامن", "Sync")} ${pending.length} ${L("عملية", "changes")}`}
                  </Button>
                )}
              </div>
            </Card>
            <Card>
              <div className="row-between" style={{ marginBottom: ".6rem" }}>
                <h2 className="section-title">{t("me.invoices")}</h2>
                <Badge>{num(invoices.length)} {L("فاتورة", "invoices")}</Badge>
              </div>
              {invoices.length === 0 ? (
                <EmptyState title={t("me.emptyInvoices")}>{L("أول ما تشترك في كورس، الفاتورة هتظهر هنا.", "Once you subscribe to a course, the invoice appears here.")}</EmptyState>
              ) : (
                <div className="table-wrap">
                  <table className="table" style={{ minWidth: 420 }}>
                    <thead>
                      <tr><th>{L("التاريخ", "Date")}</th><th>{L("البيان", "Description")}</th><th>{L("المبلغ", "Amount")}</th><th>{L("الحالة", "Status")}</th></tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv) => (
                        <tr key={String(inv._id)}>
                          <td className="small muted">{arDate(inv.createdAt || inv.issuedAt)}</td>
                          <td>{systemTextLabel(inv.title, locale) || courseTitle(inv.courseId)}</td>
                          <td className="tabular bold">{moneyLabel(inv.amount)}</td>
                          <td><Badge tone={inv.status === "paid" ? "ok" : inv.status === "refunded" ? "danger" : "warn"}>{(locale === "ar" ? PAYMENT_STATUS_LABEL[inv.status] : PAYMENT_STATUS_LABEL_EN[inv.status]) || inv.status || "—"}</Badge></td>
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
