"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, num } from "@/lib/format";
import { Avatar, Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Stat, Tabs, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;
type Tab = "summary" | "courses" | "attendance" | "grades" | "notes" | "parent";

export default function StudentDetailPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const ST: Record<string, string> = { active: L("نشط", "Active"), paused: L("موقوف", "Paused"), left: L("سايب", "Left") };
  const [id, setId] = useState("");
  const [data, setData] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Any>(null);
  const [tab, setTab] = useState<Tab>("summary");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteKind, setNoteKind] = useState("note");
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attStatus, setAttStatus] = useState("present");
  const [grade, setGrade] = useState({ title: "", score: "", max: "20" });
  const [parentForm, setParentForm] = useState({ name: "", phone: "", email: "" });
  const [status, setStatus] = useState("active");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setId(p.get("id") || "");
  }, []);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true); setError(null);
    try {
      const res = await api<Any>(`/students/${id}/full`);
      setData(res);
      setStatus(res.student?.status || "active");
    } catch (e) { setError(e); } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { if (ready && authed && id) load(); }, [ready, authed, id, load]);

  const addNote = async () => {
    if (!noteBody.trim()) return;
    setBusy("note"); setMsg("");
    try {
      await api(`/students/${id}/notes`, { method: "POST", body: { body: noteBody.trim(), kind: noteKind } });
      setNoteBody(""); setMsg(L("الملاحظة اتسجلت.", "The note was saved.")); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const markAttendance = async () => {
    setBusy("att"); setMsg("");
    try {
      await api("/attendance", { method: "POST", body: { date: attDate, entries: [{ studentId: id, status: attStatus }] } });
      setMsg(L(`الحضور اتسجل: ${attDate}`, `Attendance recorded: ${attDate}`)); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const addGrade = async () => {
    setBusy("grade"); setMsg("");
    try {
      await api("/grades", { method: "POST", body: { studentId: id, title: grade.title, score: Number(grade.score), max: Number(grade.max) } });
      setGrade({ title: "", score: "", max: "20" }); setMsg(L("الدرجة اتسجلت.", "The mark was recorded.")); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const inviteParent = async () => {
    setBusy("parent"); setMsg("");
    try {
      const res = await api<Any>(`/students/${id}/parent`, { method: "POST", body: parentForm });
      setMsg(L(`كود ولي الأمر: ${res.code} — يدخل بيه من باب الأكاديمية ويشوف ابنه بس.`, `Parent code: ${res.code} — they sign in with it at the academy door and see only their own child.`));
      setParentForm({ name: "", phone: "", email: "" }); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const changeStatus = async (next: string) => {
    setBusy("status");
    try {
      await api(`/students/${id}`, { method: "PATCH", body: { status: next } });
      setStatus(next); setMsg(L("حالة الطالب اتحدثت.", "The student's status was updated.")); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  if (!ready || !authed || loading) return <Loading />;
  if (error && !data) return <ErrorBox message={errorMessage(error)} onRetry={load} />;
  const s = data?.student || {};

  return (
    <div className="stack">
      <PageHeader
        title={s.name || L("ملف الطالب", "Student record")}
        subtitle={`${s.grade || "—"} · ${L("انضم", "joined")} ${s.joinedAt ? arDate(s.joinedAt) : "—"} · ${s.source === "manual" ? L("مضاف بإيدك", "added by you") : s.source === "code" ? L("دخل بكود", "joined with a code") : L("سجل بنفسه", "signed up themselves")}`}
        actions={
          <div className="row" style={{ gap: ".4rem" }}>
            <Link href="/dashboard/students/" className="btn btn-ghost btn-sm">{L("رجوع للطلاب", "Back to the students")}</Link>
            <Select value={status} onChange={(e) => changeStatus(e.target.value)}>
              <option value="active">{L("نشط", "Active")}</option>
              <option value="paused">{L("موقوف", "Paused")}</option>
              <option value="left">{L("سايب", "Left")}</option>
            </Select>
          </div>
        }
      />

      {msg && <Notice>{msg}</Notice>}
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}

      <div className="stat-grid">
        <Stat label={L("كورسات", "Courses")} value={num(data?.enrollments?.length || 0)} hint={L("مشترك فيها", "enrolled in")} accent />
        <Stat label={L("مدفوع", "Paid")} value={num(data?.payments?.filter((p: Any) => p.status === "paid").reduce((n: number, p: Any) => n + (p.amount || 0), 0))} hint={L("إجمالي المدفوع", "total paid")} />
        <Stat label={L("متوسط الدرجات", "Average mark")} value={`${data?.average || 0}%`} hint={L(`${data?.grades?.length || 0} درجة`, `${data?.grades?.length || 0} marks`)} />
        <Stat label={L("الحضور", "Attendance")} value={`${data?.attendanceCounts?.present || 0} / ${(data?.attendanceCounts?.present || 0) + (data?.attendanceCounts?.absent || 0)}`} hint={L("حضر / إجمالي", "attended / total")} />
      </div>

      <Tabs
        active={tab}
        onChange={(v) => setTab(v as Tab)}
        tabs={[
          { id: "summary", label: L("نظرة عامة", "Overview") },
          { id: "courses", label: L("الكورسات والمدفوعات", "Courses and payments") },
          { id: "attendance", label: L("الحضور", "Attendance") },
          { id: "grades", label: L("الدرجات", "Marks") },
          { id: "notes", label: L(`الملاحظات (${data?.notes?.length || 0})`, `Notes (${data?.notes?.length || 0})`) },
          { id: "parent", label: L("ولي الأمر", "Parent") },
        ]}
      />

      {tab === "summary" && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <Card>
            <h3 style={{ marginTop: 0 }}>{L("بيانات الطالب", "Student details")}</h3>
            <div className="stack" style={{ gap: ".35rem" }}>
              <div className="row-between"><span className="muted small">{L("الاسم", "Name")}</span><span>{s.name || "—"}</span></div>
              <div className="row-between"><span className="muted small">{L("الموبايل", "Mobile")}</span><span dir="ltr">{s.phone || "—"}</span></div>
              <div className="row-between"><span className="muted small">{L("الإيميل", "Email")}</span><span dir="ltr">{s.email || "—"}</span></div>
              <div className="row-between"><span className="muted small">{L("الصف", "Grade")}</span><span>{s.grade || "—"}</span></div>
              <div className="row-between"><span className="muted small">{L("الحالة", "Status")}</span><Badge tone={s.status === "active" ? "ok" : s.status === "paused" ? "warn" : "default"}>{ST[s.status] || s.status}</Badge></div>
              <div className="row-between"><span className="muted small">{L("آخر ظهور", "Last seen")}</span><span>{s.lastSeenAt ? arDate(s.lastSeenAt) : "—"}</span></div>
            </div>
          </Card>
          <Card>
            <h3 style={{ marginTop: 0 }}>{L("اشتراكاته", "Their enrolments")}</h3>
            {(data?.enrollments || []).length === 0 ? <EmptyState title={L("مش مشترك في كورس بعد", "Not enrolled in a course yet")}>{L("ابعته له رابط الكورس أو ضيفه بكود دخول.", "Send them the course link or add them with an access code.")}</EmptyState> : (
              <div className="stack" style={{ gap: ".5rem" }}>
                {data.enrollments.map((e: Any) => (
                  <div key={e.id} className="row-between" style={{ borderBottom: "1px solid var(--line,#eee)", paddingBottom: ".4rem" }}>
                    <div>
                      <div className="small bold">{e.course}</div>
                      <div className="tiny muted">{e.progressPct}% {L("مكتمل", "complete")} · {num(e.paidTotal)} {L("مدفوع من", "paid of")} {num(e.totalPrice)}</div>
                    </div>
                    <Badge tone={e.paid ? "ok" : "warn"}>{e.paid ? L("مدفوع", "Paid") : L("متأخر", "Overdue")}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === "courses" && (
        <Card>
          <h3 style={{ marginTop: 0 }}>{L("الكورسات والمدفوعات", "Courses and payments")}</h3>
          {(data?.enrollments || []).length === 0 && (data?.payments || []).length === 0 ? (
            <EmptyState title={L("مفيش اشتراكات ولا مدفوعات", "No enrolments and no payments")} />
          ) : (
            <div className="stack">
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>{L("الكورس", "Course")}</th><th>{L("التقدم", "Progress")}</th><th>{L("مدفوع", "Paid")}</th><th>{L("السعر", "Price")}</th><th>{L("الحالة", "Status")}</th></tr></thead>
                  <tbody>
                    {(data?.enrollments || []).map((e: Any) => (
                      <tr key={e.id}>
                        <td className="small">{e.course}</td>
                        <td className="tabular">{e.progressPct}%</td>
                        <td className="tabular">{num(e.paidTotal)}</td>
                        <td className="tabular">{num(e.totalPrice)}</td>
                        <td><Badge tone={e.paid ? "ok" : "warn"}>{e.paid ? L("مفتوح", "Open") : L("بانتظار الدفع", "Awaiting payment")}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(data?.payments || []).length > 0 && (
                <>
                  <h4 style={{ margin: ".4rem 0" }}>{L("سجل المدفوعات", "Payment history")}</h4>
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>{L("الكورس", "Course")}</th><th>{L("المبلغ", "Amount")}</th><th>{L("الطريقة", "Method")}</th><th>{L("المرجع", "Reference")}</th><th>{L("الحالة", "Status")}</th></tr></thead>
                      <tbody>
                        {data.payments.map((p: Any) => (
                          <tr key={p.id}>
                            <td className="small">{p.course}</td>
                            <td className="tabular">{num(p.amount)}</td>
                            <td className="small">{p.method || "—"}</td>
                            <td className="tiny" dir="ltr">{p.reference || "—"}</td>
                            <td><Badge tone={p.status === "paid" ? "ok" : p.status === "pending" ? "warn" : "default"}>{p.status === "paid" ? L("مدفوع", "Paid") : p.status === "pending" ? L("مستني تأكيد", "Awaiting confirmation") : p.status}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </Card>
      )}

      {tab === "attendance" && (
        <Card>
          <h3 style={{ marginTop: 0 }}>{L("الحضور", "Attendance")}</h3>
          <div className="row" style={{ gap: ".4rem", flexWrap: "wrap", marginBottom: ".7rem" }}>
            <Input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} style={{ maxWidth: 170 }} />
            <Select value={attStatus} onChange={(e) => setAttStatus(e.target.value)}>
              <option value="present">{L("حضر", "Present")}</option>
              <option value="absent">{L("غاب", "Absent")}</option>
              <option value="late">{L("متأخر", "Late")}</option>
              <option value="excused">{L("غائب بعذر", "Excused")}</option>
            </Select>
            <Button onClick={markAttendance} disabled={busy === "att"}>{busy === "att" ? L("بيسجل…", "Recording…") : L("سجّل", "Record")}</Button>
          </div>
          <div className="row" style={{ gap: ".5rem", marginBottom: ".6rem" }}>
            <Badge tone="ok">{L("حضر", "Present")} {data?.attendanceCounts?.present || 0}</Badge>
            <Badge tone="warn">{L("غاب", "Absent")} {data?.attendanceCounts?.absent || 0}</Badge>
            <Badge tone="default">{L("متأخر", "Late")} {data?.attendanceCounts?.late || 0}</Badge>
            <Badge tone="default">{L("بعذر", "Excused")} {data?.attendanceCounts?.excused || 0}</Badge>
          </div>
          {(data?.attendance || []).length === 0 ? <EmptyState title={L("مفيش سجل حضور", "No attendance record")} /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>{L("التاريخ", "Date")}</th><th>{L("الحالة", "Status")}</th><th>{L("الكورس", "Course")}</th><th>{L("ملاحظة", "Note")}</th></tr></thead>
                <tbody>
                  {data.attendance.map((a: Any) => (
                    <tr key={a.id}>
                      <td className="small" dir="ltr">{a.date}</td>
                      <td><Badge tone={a.status === "present" ? "ok" : a.status === "absent" ? "danger" : "warn"}>{a.status === "present" ? L("حضر", "Present") : a.status === "absent" ? L("غاب", "Absent") : a.status === "late" ? L("متأخر", "Late") : L("بعذر", "Excused")}</Badge></td>
                      <td className="small">{a.course || "—"}</td>
                      <td className="tiny muted">{a.note || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "grades" && (
        <Card>
          <h3 style={{ marginTop: 0 }}>{L("الدرجات", "Marks")}</h3>
          <div className="row" style={{ gap: ".4rem", flexWrap: "wrap", marginBottom: ".7rem" }}>
            <Input value={grade.title} onChange={(e) => setGrade({ ...grade, title: e.target.value })} placeholder={L("اسم الاختبار / الواجب", "Test / assignment name")} style={{ maxWidth: 240 }} />
            <Input value={grade.score} onChange={(e) => setGrade({ ...grade, score: e.target.value })} placeholder={L("الدرجة", "Mark")} style={{ maxWidth: 100 }} />
            <Input value={grade.max} onChange={(e) => setGrade({ ...grade, max: e.target.value })} placeholder={L("من", "Out of")} style={{ maxWidth: 100 }} />
            <Button onClick={addGrade} disabled={busy === "grade" || !grade.title.trim() || grade.score === ""}>{L("سجّل الدرجة", "Record the mark")}</Button>
          </div>
          {(data?.grades || []).length === 0 ? <EmptyState title={L("مفيش درجات مسجلة", "No marks recorded")} /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>{L("الاختبار", "Test")}</th><th>{L("الدرجة", "Mark")}</th><th>{L("النسبة", "Percent")}</th><th>{L("الكورس", "Course")}</th><th>{L("التاريخ", "Date")}</th></tr></thead>
                <tbody>
                  {data.grades.map((g: Any) => (
                    <tr key={g.id}>
                      <td className="small">{g.title}</td>
                      <td className="tabular">{g.score} / {g.max}</td>
                      <td className="tabular">{g.max ? Math.round((g.score / g.max) * 100) : 0}%</td>
                      <td className="small">{g.course || "—"}</td>
                      <td className="tiny muted" dir="ltr">{g.date || "—"}</td>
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
          <h3 style={{ marginTop: 0 }}>{L("ملاحظات المدرس", "Teacher notes")}</h3>
          <div className="row" style={{ gap: ".4rem", marginBottom: ".7rem", alignItems: "flex-start" }}>
            <Textarea value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder={L("اكتب ملاحظة عن الطالب…", "Write a note about the student…")} rows={2} />
            <div className="stack" style={{ gap: ".3rem", minWidth: 150 }}>
              <Select value={noteKind} onChange={(e) => setNoteKind(e.target.value)}>
                <option value="note">{L("ملاحظة", "Note")}</option>
                <option value="call">{L("مكالمة", "Call")}</option>
                <option value="warning">{L("تنبيه", "Warning")}</option>
                <option value="praise">{L("تحفيز", "Encouragement")}</option>
              </Select>
              <Button onClick={addNote} disabled={busy === "note" || !noteBody.trim()}>{L("إضافة", "Add")}</Button>
            </div>
          </div>
          {(data?.notes || []).length === 0 ? <EmptyState title={L("مفيش ملاحظات", "No notes")}>{L("أول ملاحظة هتتسجل هنا وتفضل في ملفه.", "The first note lands here and stays on their record.")}</EmptyState> : (
            <div className="stack" style={{ gap: ".5rem" }}>
              {data.notes.map((n: Any) => (
                <div key={n.id} style={{ border: "1px solid var(--line,#eee)", borderRadius: 10, padding: ".5rem .6rem" }}>
                  <div className="row-between">
                    <Badge tone={n.kind === "warning" ? "danger" : n.kind === "praise" ? "ok" : "default"}>{n.kind === "warning" ? L("تنبيه", "Warning") : n.kind === "praise" ? L("تحفيز", "Encouragement") : n.kind === "call" ? L("مكالمة", "Call") : L("ملاحظة", "Note")}</Badge>
                    <span className="tiny muted">{n.at ? arDate(n.at) : ""} · {n.author}</span>
                  </div>
                  <div className="small" style={{ marginTop: ".3rem" }}>{n.body}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "parent" && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <Card>
            <h3 style={{ marginTop: 0 }}>{L("ولي الأمر", "Parent")}</h3>
            {(data?.parents || []).length === 0 ? (
              <>
                <p className="small muted" style={{ marginTop: 0 }}>{L("مفيش ولي أمر مربوط بالطالب. اعمل دعوة وهات كود يدخل بيه من باب الأكاديمية ويشوف ابنه بس.", "No parent is linked to this student. Create an invite and get a code they sign in with at the academy door to see only their own child.")}</p>
                <div className="stack" style={{ gap: ".4rem" }}>
                  <Field label={L("اسم ولي الأمر", "Parent's name")}><Input value={parentForm.name} onChange={(e) => setParentForm({ ...parentForm, name: e.target.value })} /></Field>
                  <Field label={L("الموبايل", "Mobile")}><Input value={parentForm.phone} onChange={(e) => setParentForm({ ...parentForm, phone: e.target.value })} /></Field>
                  <Field label={L("الإيميل", "Email")}><Input value={parentForm.email} onChange={(e) => setParentForm({ ...parentForm, email: e.target.value })} /></Field>
                  <Button onClick={inviteParent} disabled={busy === "parent" || !parentForm.name.trim()}>{busy === "parent" ? L("بيدعو…", "Inviting…") : L("اعمل دعوة ولي أمر", "Create a parent invite")}</Button>
                </div>
              </>
            ) : (
              <div className="stack" style={{ gap: ".5rem" }}>
                {data.parents.map((p: Any) => (
                  <div key={p.id} style={{ border: "1px solid var(--line,#eee)", borderRadius: 10, padding: ".5rem .6rem" }}>
                    <div className="row" style={{ gap: ".5rem" }}><Avatar name={p.name} /><div><div className="bold small">{p.name}</div><div className="tiny muted" dir="ltr">{p.phone || p.email || "—"}</div></div></div>
                    <div className="tiny muted" style={{ marginTop: ".3rem" }}>{L("كود الدخول:", "Access code:")} <strong dir="ltr">{p.code}</strong></div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <h3 style={{ marginTop: 0 }}>{L("المجموعات", "Groups")}</h3>
            {(data?.cohorts || []).length === 0 ? <EmptyState title={L("مش في مجموعة", "Not in a group")}>{L("ضيفه لمجموعة من صفحة الطلاب.", "Add them to a group from the students page.")}</EmptyState> : (
              <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
                {data.cohorts.map((c: Any, i: number) => <Badge key={i} tone="brand">{c.name}</Badge>)}
              </div>
            )}
            <div className="tiny muted" style={{ marginTop: ".8rem" }}>{L("الحضور والدرجات والملاحظات كلها على السيرفر — بتفضل مع الطالب حتى لو غيّر جهازه.", "Attendance, marks and notes all live on the server — they stay with the student even if they change device.")}</div>
          </Card>
        </div>
      )}
    </div>
  );
}
