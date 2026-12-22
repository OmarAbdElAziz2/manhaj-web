"use client";

import { useT } from "@/lib/i18n/provider";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { arDate, arDateTime, money, moneyLabel, num } from "@/lib/format";

type Any = any;

export default function ParentHome() {
  const { t, locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const pct = (v: any) => `${num(v)}${locale === "ar" ? "٪" : "%"}`;
  const { auth, ready } = useRequireAuth(["parent"]);
  const [data, setData] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [active, setActive] = useState<string>("");
  const [tab, setTab] = useState<"progress" | "grades" | "homework" | "money" | "notes">("progress");
  const [report, setReport] = useState<Any>(null);

  const load = useCallback(async () => {
    try {
      const res = await api<Any>("/parents/dashboard");
      setData(res);
      setActive((prev) => prev || res.children?.[0]?._id || "");
      api<Any>("/parents/report").then(setReport).catch(() => {});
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
        actions={<Button variant="ghost" size="sm" onClick={load}>{L("تحديث", "Refresh")}</Button>}
      />
      {err && <ErrorBox message={err} onRetry={load} />}

      {(!data?.children || data.children.length === 0) && (
        <Card>
          <EmptyState
            title={t("pt.noChild")}
            action={<Link className="btn btn-primary" href="/s/">{L("روح لصفحة الأكاديمية", "Go to the academy page")}</Link>}
          >
            {L("اطلب من ابنك/بنتك يدخل حسابه ويجيب «كود ولي الأمر» من مساحته، وبعدها اعمل حساب ولي أمر بالكود ده.",
              "Ask your child to open their account and copy the parent code from their space, then create a parent account with that code.")}
          </EmptyState>
        </Card>
      )}

      {data?.children?.length > 0 && (
        <>
          <div className="kpi-grid">
            <div className="kpi brand">
              <span className="k-label">{L("تقدم الأسبوع", "This week")}</span>
              <span className="k-value tabular">{num(data.week?.lessonsTouched || 0)}</span>
              <span className="k-hint">{L("دروس اتقدمت فيها", "lessons worked on")}</span>
            </div>
            <div className="kpi">
              <span className="k-label">{L("متوسط الدرجات", "Average mark")}</span>
              <span className="k-value tabular">{data.week?.avg !== null && data.week?.avg !== undefined ? pct(data.week.avg) : "—"}</span>
              <span className="k-hint">{num(data.week?.gradesCount || 0)} {L("امتحان الفترة الأخيرة", "recent exams")}</span>
            </div>
            <div className="kpi">
              <span className="k-label">{L("واجبات اتسلّمت", "Homework handed in")}</span>
              <span className="k-value tabular">{num(data.week?.homeworkDone || 0)}</span>
            </div>
            <div className="kpi">
              <span className="k-label">{L("حضور حصص", "Classes attended")}</span>
              <span className="k-value tabular">{num(data.week?.attendance || 0)}</span>
            </div>
          </div>

          {(data.alerts || []).length > 0 && (
            <Card>
              <h2 className="card-title">{L("محتاج انتباهك", "Needs your attention")}</h2>
              <div className="stack-sm">
                {(data.alerts || []).map((a: Any, i: number) => (
                  <div className="list-item" key={i}>
                    <span className={`alert-dot ${a.kind}`} />
                    <span className="small" style={{ flex: 1 }}>{L(a.text, a.textEn || a.text)}</span>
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
                    <span className="avatar avatar-accent">{child.name?.[0] || L("ط", "S")}</span>
                    <div>
                      <strong>{child.name}</strong>
                      <div className="tiny muted">{child.grade || "—"} • {L("آخر ظهور", "Last seen")} {child.lastSeenAt ? arDate(child.lastSeenAt) : "—"}</div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
                    <Badge tone="brand">{L("تقدم", "Progress")} {pct(child.progressAvg)}</Badge>
                    {child.avg !== null && <Badge tone="ok">{L("متوسط", "Average")} {pct(child.avg)}</Badge>}
                    {child.homeworkPending > 0 && <Badge tone="warn">{num(child.homeworkPending)} {L("واجب للتصحيح", "to mark")}</Badge>}
                    {child.money.open > 0 && <Badge tone="danger">{num(child.money.open)} {L("فاتورة", "invoices")}</Badge>}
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
                    <h2 className="card-title">{L("الكورسات", "Courses")}</h2>
                    {child.courses.length === 0 ? <p className="muted small">{L("مشترك في كورس لسه.", "Not enrolled in a course yet.")}</p> : (
                      <div className="stack">
                        {child.courses.map((c: Any) => (
                          <div key={c.courseId}>
                            <div className="row-between small"><span>{c.title}</span><span className="tabular">{pct(c.progress)}</span></div>
                            <ProgressBar value={c.progress} />
                            <div className="tiny muted">{num(c.lessonsDone)} {L("من", "of")} {num(c.lessonsTotal)} {L("درس", "lessons")} {c.paid ? L("• مدفوع", "• paid") : L("• غير مدفوع", "• unpaid")}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                  <div className="stack">
                    <Card>
                      <h2 className="card-title">{L("الحضور", "Attendance")}</h2>
                      <div className="row-between"><span className="muted small">{L("حصص حضرها", "Classes attended")}</span><b className="tabular">{num(child.attendance.total)}</b></div>
                      <div className="row-between"><span className="muted small">{t("pt.week")}</span><b className="tabular">{num(child.attendance.week)}</b></div>
                      <div className="timeline" style={{ marginTop: ".5rem" }}>
                        {child.attendance.last.map((a: Any, i: number) => (
                          <div className="t-item" key={i}><span className="t-dot" /><span className="small">{a.title}</span><span className="tiny muted" style={{ marginInlineStart: "auto" }}>{arDate(a.at)}</span></div>
                        ))}
                      </div>
                    </Card>
                    <Card>
                      <h2 className="card-title">{L("الشهادات", "Certificates")}</h2>
                      {child.certificates.length === 0 ? <p className="muted small">{L("مفيش شهادات لسه.", "No certificates yet.")}</p> : (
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
                    <h2 className="card-title">{L("الدرجات", "Marks")}</h2>
                    {child.avgWeek !== null && child.avg !== null && child.avgWeek + 10 < child.avg && (
                      <Badge tone="danger">{L("نزلت", "Down")} {num(child.avg - child.avgWeek)} {L("نقطة", "points")}</Badge>
                    )}
                  </div>
                  {child.grades.length === 0 ? <p className="muted small">{L("مفيش امتحانات مصححة لسه.", "No marked exams yet.")}</p> : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead><tr><th>{L("الامتحان", "Exam")}</th><th>{L("الدرجة", "Mark")}</th><th>{L("النسبة", "Percentage")}</th><th>{L("التاريخ", "Date")}</th></tr></thead>
                        <tbody>
                          {child.grades.map((g: Any, i: number) => (
                            <tr key={i}>
                              <td>{g.title}</td>
                              <td className="tabular">{num(g.score)} / {num(g.max)}</td>
                              <td className="tabular"><Badge tone={g.pct >= 75 ? "ok" : g.pct >= 50 ? "warn" : "danger"}>{pct(g.pct)}</Badge></td>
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
                  <h2 className="card-title">{L("الواجبات", "Homework")}</h2>
                  {child.homework.length === 0 ? <p className="muted small">{L("مفيش تسليمات لسه.", "No submissions yet.")}</p> : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead><tr><th>{L("الواجب", "Homework")}</th><th>{L("الحالة", "Status")}</th><th>{L("الدرجة", "Mark")}</th><th>{L("التاريخ", "Date")}</th></tr></thead>
                        <tbody>
                          {child.homework.map((h: Any, i: number) => (
                            <tr key={i}>
                              <td>{h.title}{h.late ? <Badge tone="danger">{L("متأخر", "Late")}</Badge> : null}</td>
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
                  <h2 className="card-title">{L("الاشتراكات والمدفوعات", "Subscriptions and payments")}</h2>
                  <div className="kpi-grid">
                    <div className="kpi"><span className="k-label">{t("pt.totalPaid")}</span><span className="k-value tabular">{moneyLabel(child.money.paidTotal)}</span></div>
                    <div className="kpi"><span className="k-label">{L("فواتير مفتوحة", "Open invoices")}</span><span className="k-value tabular">{num(child.money.open)}</span></div>
                  </div>
                  {child.money.invoices.length === 0 ? <p className="muted small" style={{ marginTop: ".6rem" }}>{L("مفيش فواتير.", "No invoices.")}</p> : (
                    <div className="table-wrap" style={{ marginTop: ".6rem" }}>
                      <table className="data-table">
                        <thead><tr><th>{L("الفاتورة", "Invoice")}</th><th>{L("المبلغ", "Amount")}</th><th>{L("الحالة", "Status")}</th><th>{L("التاريخ", "Date")}</th></tr></thead>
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
                  <h2 className="card-title">{L("ملاحظات المدرس", "Teacher notes")}</h2>
                  {child.notes.length === 0 ? <p className="muted small">{L("مفيش ملاحظات لسه.", "No notes yet.")}</p> : (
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
                  <h2 className="card-title">{L("تقرير الأسبوع", "Weekly report")}</h2>
                  <Button size="sm" variant="ghost" onClick={() => window.print()}>{L("طباعة / PDF", "Print / PDF")}</Button>
                </div>
                <p className="small muted">
                  {locale === "ar"
                    ? `${child.name} — ${child.courses.length} كورس، تقدم ${num(child.progressAvg)}٪، ${child.homework.length} تسليم، ${child.attendance.week} حصة الأسبوع ده.${child.avg !== null ? ` متوسط الدرجات ${num(child.avg)}٪.` : ""}`
                    : `${child.name} — ${child.courses.length} courses, ${num(child.progressAvg)}% progress, ${child.homework.length} submissions, ${child.attendance.week} classes this week.${child.avg !== null ? ` Average mark ${num(child.avg)}%.` : ""}`}
                </p>
              </Card>

              {(() => {
                const r = (report?.children || []).find((c: Any) => String(c.studentId) === String(child._id));
                if (!r) return null;
                const w = r.week || {};
                return (
                  <>
                    <Card>
                      <h2 className="card-title">{L("التقرير التعليمي للأسبوع", "This week\u2019s learning report")}</h2>
                      <div className="grid-3" style={{ marginTop: ".6rem" }}>
                        <Stat label={L("دروس أكملها", "Lessons completed")} value={w.lessonsCompleted ?? 0} />
                        <Stat label={L("الالتزام بالخطة", "Plan commitment")} value={w.planCommitment != null ? pct(w.planCommitment) : "—"} />
                        <Stat label={L("واجبات سلّمها", "Homework handed in")} value={w.homeworkSubmitted ?? 0} hint={w.homeworkOverdue ? `${w.homeworkOverdue} ${L("متأخر", "late")}` : undefined} />
                        <Stat label={L("امتحانات دخلها", "Exams taken")} value={w.examsTaken ?? 0} hint={w.avgScore != null ? `${L("متوسط", "Average")} ${pct(w.avgScore)}` : undefined} />
                        <Stat label={L("أيام نشاط", "Active days")} value={`${w.activeDays ?? 0} / ${locale === "ar" ? "٧" : "7"}`} hint={w.inactiveDays != null && w.inactiveDays >= 3 ? `${L("بقاله", "Inactive for")} ${w.inactiveDays} ${L("يوم مش نشط", "days")}` : undefined} />
                        <Stat label={L("حصص مباشرة", "Live classes")} value={w.meetingsAttended ?? 0} />
                      </div>
                    </Card>

                    {(r.comparison || []).length > 0 && (
                      <Card>
                        <h2 className="card-title">{L("مقارنة بأدائه هو (مش بالطلاب التانيين)", "Compared with his own past (not with other students)")}</h2>
                        <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                          {(r.comparison || []).map((c: Any) => (
                            <div key={c.label} className="row-between small">
                              <span>{L(c.label, c.labelEn || c.label)}</span>
                              <span className="row" style={{ gap: ".4rem" }}>
                                <strong>{c.now ?? "—"}</strong>
                                <span className="tiny muted">{L("قبل:", "Before:")} {c.before ?? "—"}</span>
                                {c.change != null && <Badge tone={c.change >= 0 ? "ok" : "warn"}>{c.change >= 0 ? "+" : ""}{locale === "ar" ? `${c.change}٪` : `${c.change}%`}</Badge>}
                              </span>
                            </div>
                          ))}
                        </div>
                      </Card>
                    )}

                    <Card>
                      <h2 className="card-title">{L("ما الذي يمكنني فعله لمساعدة ابني؟", "What can I do to help my child?")}</h2>
                      <div className="stack-sm" style={{ marginTop: ".5rem" }}>
                        {(locale === "ar" ? (r.recommendations || []) : (r.recommendationsEn || r.recommendations || [])).map((rec: string) => <div key={rec} className="small">• {rec}</div>)}
                      </div>
                    </Card>

                    <Card>
                      <h2 className="card-title">{L("خطة الأسبوع الجاي", "Next week\u2019s plan")}</h2>
                      <div className="stack-sm" style={{ marginTop: ".5rem" }}>
                        {(r.nextWeek?.upcomingExams || []).length > 0 && <div className="small"><strong>{L("امتحانات قادمة:", "Upcoming exams:")}</strong> {(r.nextWeek.upcomingExams || []).map((x: Any) => x.title).join(" • ")}</div>}
                        {(r.nextWeek?.upcomingAssignments || []).length > 0 && <div className="small"><strong>{L("واجبات مطلوبة:", "Homework due:")}</strong> {(r.nextWeek.upcomingAssignments || []).map((x: Any) => x.title).join(" • ")}</div>}
                        {(r.nextWeek?.nextLessons || []).length > 0 && <div className="small"><strong>{L("دروس مطلوب يكملها:", "Lessons to finish:")}</strong> {(r.nextWeek.nextLessons || []).map((x: Any) => x.title).join(" • ")}</div>}
                        {(r.mastery?.needReview || []).length > 0 && <div className="small"><strong>{L("موضوعات تحتاج مراجعة:", "Topics to review:")}</strong> {(r.mastery.needReview || []).join(" • ")}</div>}
                        {(r.mastery?.mastered || []).length > 0 && <div className="small"><strong>{L("موضوعات أتقنها:", "Topics mastered:")}</strong> {(r.mastery.mastered || []).join(" • ")}</div>}
                        {(r.nextWeek?.teacherNotes || []).length > 0 && <div className="small"><strong>{L("ملاحظات المدرس:", "Teacher notes:")}</strong> {(r.nextWeek.teacherNotes || []).map((n: Any) => n.body).join(" • ")}</div>}
                      </div>
                    </Card>
                  </>
                );
              })()}
            </>
          )}
        </>
      )}
    </div>
  );
}
