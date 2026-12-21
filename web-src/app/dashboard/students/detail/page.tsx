"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, newIdempotencyKey } from "@/lib/api";
import { arDate, money, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, ProgressBar, Stat, Textarea } from "@/components/ui";

function StudentDetailInner() {
  const params = useSearchParams();
  const id = params.get("id") || "";
  const { ready, authed } = useRequireAuth(["teacher"]);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "warn"; text: string } | null>(null);
  const [parentCode, setParentCode] = useState("");
  const [reportText, setReportText] = useState("");
  const [busy, setBusy] = useState("");
  const [certCourse, setCertCourse] = useState("");

  const load = useCallback(async () => {
    if (!id) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const res = await api<any>(`/students/${id}`);
      setData(res);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (ready && authed && id) load();
  }, [ready, authed, id, load]);

  const issueParentCode = async () => {
    setNotice(null);
    setBusy("code");
    try {
      const res = await api<any>("/parents/code", { method: "POST", body: { studentId: id } });
      setParentCode(res.code);
      setNotice({ tone: "ok", text: `كود ولي الأمر: ${res.code}` });
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  const sendReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportText.trim()) return;
    setNotice(null);
    setBusy("report");
    try {
      await api("/parents/report", { method: "POST", body: { studentId: id, body: reportText.trim(), channel: "inapp" } });
      setReportText("");
      setNotice({ tone: "ok", text: "التقرير اتبعت لولي الأمر." });
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  const issueCertificate = async (courseId: string) => {
    setNotice(null);
    setBusy("cert");
    try {
      const res = await api<any>("/certificates", { method: "POST", body: { studentId: id, courseId } });
      setNotice({ tone: "ok", text: `الشهادة اتصدرت: ${res.certificate?.serial || res.certificate?.code || ""}` });
      setCertCourse("");
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  if (!ready || !authed) return <Loading />;
  if (!id) return <EmptyState title="اختار طالب" action={<Link href="/dashboard/students/" className="btn btn-primary">رجوع للطلاب</Link>} />;
  if (loading) return <Loading text="بجيب ملف الطالب…" />;
  if (error || !data?.student) {
    return (
      <div className="stack">
        <ErrorBox message={error ? errorMessage(error) : "الطالب مش موجود."} onRetry={load} />
        <div><Link href="/dashboard/students/" className="btn btn-ghost">ارجع للطلاب</Link></div>
      </div>
    );
  }

  const s = data.student;
  const attempts: any[] = data.attempts || [];
  const submitted = attempts.filter((a) => a.submittedAt);
  const avgScore = submitted.length
    ? Math.round(submitted.reduce((n, a) => n + (a.maxScore ? (a.score / a.maxScore) * 100 : 0), 0) / submitted.length)
    : 0;

  return (
    <div className="stack">
      <PageHeader
        title={s.name || "ملف الطالب"}
        subtitle={`${s.grade || "—"} · ${s.phone || "—"}${s.email ? ` · ${s.email}` : ""}`}
        actions={
          <>
            <Link href="/dashboard/students/" className="btn btn-ghost btn-sm">رجوع</Link>
            <Button size="sm" variant="soft" onClick={issueParentCode} disabled={busy === "code"}>
              {busy === "code" ? "بيصدر…" : "إصدار كود ولي الأمر"}
            </Button>
          </>
        }
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {parentCode && (
        <Card>
          <div className="row-between">
            <div>
              <strong>كود ولي الأمر</strong>
              <p className="tiny muted">اديه لولي الأمر عشان يسجل في بوابة أولياء الأمور.</p>
            </div>
            <span className="code-inline" style={{ fontSize: "1rem", padding: ".35rem .7rem" }}>{parentCode}</span>
          </div>
        </Card>
      )}

      <div className="stat-grid">
        <Stat label="نقاط XP" value={num(s.xp || 0)} accent />
        <Stat label="متوسط الدرجات" value={`${avgScore}%`} hint={`${submitted.length} امتحان مسلّم`} />
        <Stat label="دقائق المشاهدة" value={num(data.watchedMinutes || 0)} hint="من سجل المشاهدة" />
        <Stat label="آخر ظهور" value={s.lastSeenAt ? arDate(s.lastSeenAt) : "—"} hint="على المنصة" />
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card>
          <h2 className="section-title" style={{ marginBottom: ".6rem" }}>الكورسات</h2>
          {(data.courses || []).length === 0 ? (
            <EmptyState title="مشترك في كورس لسه">أول ما يشترك في كورس هيظهر هنا مع تقدمه.</EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table" style={{ minWidth: 420 }}>
                <thead>
                  <tr><th>الكورس</th><th>الدفع</th><th>التقدم</th><th>الأقساط</th></tr>
                </thead>
                <tbody>
                  {data.courses.map((c: any) => (
                    <tr key={c.courseId}>
                      <td className="bold small">{c.title || "—"}</td>
                      <td><Badge tone={c.paid ? "ok" : "warn"}>{c.paid ? "مدفوع" : "غير مدفوع"}</Badge></td>
                      <td style={{ minWidth: 100 }}>
                        <div className="tiny muted">{c.progressPct || 0}% · {c.completedLessons || 0} درس</div>
                        <ProgressBar value={c.progressPct || 0} />
                      </td>
                      <td className="tiny muted">
                        {c.installments?.parts ? `${c.installments.paidParts}/${c.installments.parts}${c.installments.nextAmount ? ` · ${money(c.installments.nextAmount)} ج` : ""}` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(data.courses || []).some((c: any) => (c.progressPct || 0) >= 100) && (
            <div className="row" style={{ marginTop: ".8rem" }}>
              <select className="field" style={{ maxWidth: 280 }} value={certCourse} onChange={(e) => setCertCourse(e.target.value)}>
                <option value="">اختار كورس مكتمل لإصدار شهادة</option>
                {(data.courses || []).filter((c: any) => (c.progressPct || 0) >= 100).map((c: any) => (
                  <option key={c.courseId} value={c.courseId}>{c.title}</option>
                ))}
              </select>
              <Button size="sm" variant="soft" disabled={!certCourse || busy === "cert"} onClick={() => issueCertificate(certCourse)}>إصدار شهادة</Button>
            </div>
          )}
        </Card>

        <div className="stack">
          <Card>
            <h2 className="section-title" style={{ marginBottom: ".6rem" }}>آخر الامتحانات</h2>
            {attempts.length === 0 ? (
              <p className="small muted">مفيش محاولات امتحانات لسه.</p>
            ) : (
              attempts.slice(0, 8).map((a: any, i: number) => (
                <div key={i} className="list-item">
                  <div>
                    <div className="small bold tabular">{a.score ?? 0} / {a.maxScore ?? 0}</div>
                    <div className="tiny muted">{arDate(a.submittedAt || a.startedAt)}</div>
                  </div>
                  <Badge tone={a.submittedAt ? "ok" : "warn"}>{a.submittedAt ? "مسلّم" : "مفتوح"}</Badge>
                </div>
              ))
            )}
          </Card>

          <Card>
            <h2 className="section-title" style={{ marginBottom: ".6rem" }}>المسابقات</h2>
            {(data.contests || []).length === 0 ? (
              <p className="small muted">مشاركش في مسابقات لسه.</p>
            ) : (
              data.contests.map((c: any, i: number) => (
                <div key={i} className="list-item">
                  <span className="small bold">{c.title}</span>
                  <Badge tone={c.submitted ? "brand" : "warn"}>{c.submitted ? `${c.score}/${c.total}` : "لم يسلّم"}</Badge>
                </div>
              ))
            )}
          </Card>

          <Card>
            <h2 className="section-title" style={{ marginBottom: ".6rem" }}>الفواتير</h2>
            {(data.invoices || []).length === 0 ? (
              <p className="small muted">مفيش فواتير.</p>
            ) : (
              data.invoices.map((inv: any, i: number) => (
                <div key={i} className="list-item">
                  <div>
                    <div className="small bold">{inv.title}</div>
                    <div className="tiny muted">{arDate(inv.issuedAt || inv.createdAt)}</div>
                  </div>
                  <div className="row">
                    <span className="small bold tabular">{money(inv.amount)} ج</span>
                    <Badge tone={inv.status === "paid" ? "ok" : "warn"}>{inv.status === "paid" ? "مدفوعة" : "مفتوحة"}</Badge>
                  </div>
                </div>
              ))
            )}
          </Card>
        </div>
      </div>

      <Card>
        <h2 className="section-title" style={{ marginBottom: ".5rem" }}>إرسال تقرير لولي الأمر</h2>
        <p className="small muted" style={{ marginBottom: ".6rem" }}>لازم يكون في كود ولي أمر صادر للطالب الأول.</p>
        <form onSubmit={sendReport} className="stack-sm">
          <Textarea value={reportText} onChange={(e) => setReportText(e.target.value)} placeholder="اكتب ملاحظاتك عن مستوى الطالب..." rows={4} />
          <div className="form-actions">
            <Button type="submit" disabled={busy === "report" || !reportText.trim()}>{busy === "report" ? "بيبعت…" : "إرسال التقرير"}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default function StudentDetailPage() {
  return (
    <Suspense fallback={<Loading />}>
      <StudentDetailInner />
    </Suspense>
  );
}
