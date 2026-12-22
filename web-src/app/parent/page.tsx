"use client";

import { useT } from "@/lib/i18n/provider";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, PageHeader, ProgressBar } from "@/components/ui";
import { arDate, arDateTime, money, moneyLabel, num } from "@/lib/format";

type Any = any;

export default function ParentHome() {
  const { t } = useT();
  const { auth, ready } = useRequireAuth(["parent"]);
  const [data, setData] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [active, setActive] = useState<string>("");
  const [tab, setTab] = useState<"progress" | "grades" | "homework" | "money" | "notes">("progress");

  const load = useCallback(async () => {
    try {
      const res = await api<Any>("/parents/dashboard");
      setData(res);
      setActive((prev) => prev || res.children?.[0]?._id || "");
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (ready && auth) load(); }, [ready, auth, load]);

  const child = useMemo(() => (data?.children || []).find((c: Any) => c._id === active) || data?.children?.[0], [data, active]);

  if (!ready || loading) return <Loading />;

  return (
    <div className="stack">
      <PageHeader
        title={t("pt.title")}
        subtitle={t("pt.sub")}
        actions={<Button variant="ghost" size="sm" onClick={load}>تحديث</Button>}
      />
      {err && <ErrorBox message={err} onRetry={load} />}

      {(!data?.children || data.children.length === 0) && (
        <Card>
          <EmptyState
            title={t("pt.noChild")}
            action={<Link className="btn btn-primary" href="/s/">روح لصفحة الأكاديمية</Link>}
          >
            اطلب من ابنك/بنتك يدخل حسابه ويجيب «كود ولي الأمر» من مساحته، وبعدها اعمل حساب ولي أمر بالكود ده.
          </EmptyState>
        </Card>
      )}

      {data?.children?.length > 0 && (
        <>
          <div className="kpi-grid">
            <div className="kpi brand">
              <span className="k-label">تقدم الأسبوع</span>
              <span className="k-value tabular">{num(data.week?.lessonsTouched || 0)}</span>
              <span className="k-hint">دروس اتقدمت فيها</span>
            </div>
            <div className="kpi">
              <span className="k-label">متوسط الدرجات</span>
              <span className="k-value tabular">{data.week?.avg !== null && data.week?.avg !== undefined ? `${num(data.week.avg)}٪` : "—"}</span>
              <span className="k-hint">{num(data.week?.gradesCount || 0)} امتحان الفترة الأخيرة</span>
            </div>
            <div className="kpi">
              <span className="k-label">واجبات اتسلّمت</span>
              <span className="k-value tabular">{num(data.week?.homeworkDone || 0)}</span>
            </div>
            <div className="kpi">
              <span className="k-label">حضور حصص</span>
              <span className="k-value tabular">{num(data.week?.attendance || 0)}</span>
            </div>
          </div>

          {(data.alerts || []).length > 0 && (
            <Card>
              <h2 className="card-title">محتاج انتباهك</h2>
              <div className="stack-sm">
                {(data.alerts || []).map((a: Any, i: number) => (
                  <div className="list-item" key={i}>
                    <span className={`alert-dot ${a.kind}`} />
                    <span className="small" style={{ flex: 1 }}>{a.text}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {data.children.length > 1 && (
            <div className="tabs">
              {data.children.map((c: Any) => (
                <button key={c._id} className={`tab ${c._id === active ? "active" : ""}`} onClick={() => setActive(c._id)}>{c.name}</button>
              ))}
            </div>
          )}

          {child && (
            <>
              <Card>
                <div className="row-between" style={{ flexWrap: "wrap", gap: ".6rem" }}>
                  <div className="row" style={{ gap: ".7rem" }}>
                    <span className="avatar avatar-accent">{child.name?.[0] || "ط"}</span>
                    <div>
                      <strong>{child.name}</strong>
                      <div className="tiny muted">{child.grade || "—"} • آخر ظهور {child.lastSeenAt ? arDate(child.lastSeenAt) : "—"}</div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
                    <Badge tone="brand">تقدم {num(child.progressAvg)}٪</Badge>
                    {child.avg !== null && <Badge tone="ok">متوسط {num(child.avg)}٪</Badge>}
                    {child.homeworkPending > 0 && <Badge tone="warn">{num(child.homeworkPending)} واجب للتصحيح</Badge>}
                    {child.money.open > 0 && <Badge tone="danger">{num(child.money.open)} فاتورة</Badge>}
                  </div>
                </div>
                <div style={{ marginTop: ".7rem" }}><ProgressBar value={child.progressAvg} /></div>
              </Card>

              <div className="tabs">
                {[
                  { id: "progress", label: t("pt.progress") },
                  { id: "grades", label: t("pt.grades") },
                  { id: "homework", label: t("pt.assignments") },
                  { id: "money", label: t("pt.payments") },
                  { id: "notes", label: t("pt.notes") },
                ].map((t) => (
                  <button key={t.id} className={`tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id as any)}>{t.label}</button>
                ))}
              </div>

              {tab === "progress" && (
                <div className="split">
                  <Card>
                    <h2 className="card-title">الكورسات</h2>
                    {child.courses.length === 0 ? <p className="muted small">مشترك في كورس لسه.</p> : (
                      <div className="stack">
                        {child.courses.map((c: Any) => (
                          <div key={c.courseId}>
                            <div className="row-between small"><span>{c.title}</span><span className="tabular">{num(c.progress)}٪</span></div>
                            <ProgressBar value={c.progress} />
                            <div className="tiny muted">{num(c.lessonsDone)} من {num(c.lessonsTotal)} درس {c.paid ? "• مدفوع" : "• غير مدفوع"}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                  <div className="stack">
                    <Card>
                      <h2 className="card-title">الحضور</h2>
                      <div className="row-between"><span className="muted small">حصص حضرها</span><b className="tabular">{num(child.attendance.total)}</b></div>
                      <div className="row-between"><span className="muted small">{t("pt.week")}</span><b className="tabular">{num(child.attendance.week)}</b></div>
                      <div className="timeline" style={{ marginTop: ".5rem" }}>
                        {child.attendance.last.map((a: Any, i: number) => (
                          <div className="t-item" key={i}><span className="t-dot" /><span className="small">{a.title}</span><span className="tiny muted" style={{ marginInlineStart: "auto" }}>{arDate(a.at)}</span></div>
                        ))}
                      </div>
                    </Card>
                    <Card>
                      <h2 className="card-title">الشهادات</h2>
                      {child.certificates.length === 0 ? <p className="muted small">مفيش شهادات لسه.</p> : (
                        <div className="stack-sm">
                          {child.certificates.map((c: Any, i: number) => (
                            <div className="list-item" key={i}><span className="small">{c.title}</span><span className="tiny muted">{c.serial}</span></div>
                          ))}
                        </div>
                      )}
                    </Card>
                  </div>
                </div>
              )}

              {tab === "grades" && (
                <Card>
                  <div className="row-between">
                    <h2 className="card-title">الدرجات</h2>
                    {child.avgWeek !== null && child.avg !== null && child.avgWeek + 10 < child.avg && (
                      <Badge tone="danger">نزلت {num(child.avg - child.avgWeek)} نقطة</Badge>
                    )}
                  </div>
                  {child.grades.length === 0 ? <p className="muted small">مفيش امتحانات مصححة لسه.</p> : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead><tr><th>الامتحان</th><th>الدرجة</th><th>النسبة</th><th>التاريخ</th></tr></thead>
                        <tbody>
                          {child.grades.map((g: Any, i: number) => (
                            <tr key={i}>
                              <td>{g.title}</td>
                              <td className="tabular">{num(g.score)} / {num(g.max)}</td>
                              <td className="tabular"><Badge tone={g.pct >= 75 ? "ok" : g.pct >= 50 ? "warn" : "danger"}>{num(g.pct)}٪</Badge></td>
                              <td className="tiny">{arDate(g.at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              )}

              {tab === "homework" && (
                <Card>
                  <h2 className="card-title">الواجبات</h2>
                  {child.homework.length === 0 ? <p className="muted small">مفيش تسليمات لسه.</p> : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead><tr><th>الواجب</th><th>الحالة</th><th>الدرجة</th><th>تاريخ</th></tr></thead>
                        <tbody>
                          {child.homework.map((h: Any, i: number) => (
                            <tr key={i}>
                              <td>{h.title}{h.late ? <Badge tone="danger">متأخر</Badge> : null}</td>
                              <td><Badge tone={h.status === "graded" ? "ok" : "warn"}>{h.status === "graded" ? t("pt.graded") : t("pt.pending")}</Badge></td>
                              <td className="tabular">{h.status === "graded" ? `${num(h.mark)}/${num(h.max)}` : "—"}</td>
                              <td className="tiny">{arDate(h.at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              )}

              {tab === "money" && (
                <Card>
                  <h2 className="card-title">الاشتراكات والمدفوعات</h2>
                  <div className="kpi-grid">
                    <div className="kpi"><span className="k-label">{t("pt.totalPaid")}</span><span className="k-value tabular">{moneyLabel(child.money.paidTotal)}</span></div>
                    <div className="kpi"><span className="k-label">فواتير مفتوحة</span><span className="k-value tabular">{num(child.money.open)}</span></div>
                  </div>
                  {child.money.invoices.length === 0 ? <p className="muted small" style={{ marginTop: ".6rem" }}>مفيش فواتير.</p> : (
                    <div className="table-wrap" style={{ marginTop: ".6rem" }}>
                      <table className="data-table">
                        <thead><tr><th>الفاتورة</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th></tr></thead>
                        <tbody>
                          {child.money.invoices.map((v: Any, i: number) => (
                            <tr key={i}>
                              <td>{v.title}</td>
                              <td className="tabular">{money(v.amount)}</td>
                              <td><Badge tone={v.status === "paid" ? "ok" : "warn"}>{v.status === "paid" ? t("pt.paid") : t("pt.open")}</Badge></td>
                              <td className="tiny">{arDate(v.at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              )}

              {tab === "notes" && (
                <Card>
                  <h2 className="card-title">ملاحظات المدرس</h2>
                  {child.notes.length === 0 ? <p className="muted small">مفيش ملاحظات لسه.</p> : (
                    <div className="qa-list">
                      {child.notes.map((n: Any, i: number) => (
                        <div className="qa-item" key={i}>
                          <div className="tiny muted">{arDateTime(n.at)}</div>
                          <div className="a" style={{ color: "var(--ink)" }}>{n.body}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              <Card>
                <div className="row-between">
                  <h2 className="card-title">تقرير الأسبوع</h2>
                  <Button size="sm" variant="ghost" onClick={() => window.print()}>طباعة / PDF</Button>
                </div>
                <p className="small muted">
                  {child.name} — {child.courses.length} كورس، تقدم {num(child.progressAvg)}٪، {child.homework.length} تسليم، {child.attendance.week} حصة الأسبوع ده.
                  {child.avg !== null ? ` متوسط الدرجات ${num(child.avg)}٪.` : ""}
                </p>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
