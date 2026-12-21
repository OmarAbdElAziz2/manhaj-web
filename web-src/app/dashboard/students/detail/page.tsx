"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, num } from "@/lib/format";
import { Avatar, Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Stat, Tabs, Textarea } from "@/components/ui";

type Any = any;
type Tab = "summary" | "courses" | "attendance" | "grades" | "notes" | "parent";

export default function StudentDetailPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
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
      setNoteBody(""); setMsg("الملاحظة اتسجلت."); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const markAttendance = async () => {
    setBusy("att"); setMsg("");
    try {
      await api("/attendance", { method: "POST", body: { date: attDate, entries: [{ studentId: id, status: attStatus }] } });
      setMsg(`الحضور اتسجل: ${attDate}`); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const addGrade = async () => {
    setBusy("grade"); setMsg("");
    try {
      await api("/grades", { method: "POST", body: { studentId: id, title: grade.title, score: Number(grade.score), max: Number(grade.max) } });
      setGrade({ title: "", score: "", max: "20" }); setMsg("الدرجة اتسجلت."); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const inviteParent = async () => {
    setBusy("parent"); setMsg("");
    try {
      const res = await api<Any>(`/students/${id}/parent`, { method: "POST", body: parentForm });
      setMsg(`كود ولي الأمر: ${res.code} — يدخل بيه من باب الأكاديمية ويشوف ابنه بس.`);
      setParentForm({ name: "", phone: "", email: "" }); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const changeStatus = async (next: string) => {
    setBusy("status");
    try {
      await api(`/students/${id}`, { method: "PATCH", body: { status: next } });
      setStatus(next); setMsg("حالة الطالب اتحدثت."); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  if (!ready || !authed || loading) return <Loading />;
  if (error && !data) return <ErrorBox message={errorMessage(error)} onRetry={load} />;
  const s = data?.student || {};

  return (
    <div className="stack">
      <PageHeader
        title={s.name || "ملف الطالب"}
        subtitle={`${s.grade || "—"} · انضم ${s.joinedAt ? arDate(s.joinedAt) : "—"} · ${s.source === "manual" ? "مضاف بإيدك" : s.source === "code" ? "دخل بكود" : "سجل بنفسه"}`}
        actions={
          <div className="row" style={{ gap: ".4rem" }}>
            <Link href="/dashboard/students/" className="btn btn-ghost btn-sm">رجوع للطلاب</Link>
            <Select value={status} onChange={(e) => changeStatus(e.target.value)}>
              <option value="active">نشط</option>
              <option value="paused">موقوف</option>
              <option value="left">سايب</option>
            </Select>
          </div>
        }
      />

      {msg && <Notice>{msg}</Notice>}
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}

      <div className="stat-grid">
        <Stat label="كورسات" value={num(data?.enrollments?.length || 0)} hint="مشترك فيها" accent />
        <Stat label="مدفوع" value={num(data?.payments?.filter((p: Any) => p.status === "paid").reduce((n: number, p: Any) => n + (p.amount || 0), 0))} hint="إجمالي المدفوع" />
        <Stat label="متوسط الدرجات" value={`${data?.average || 0}%`} hint={`${data?.grades?.length || 0} درجة`} />
        <Stat label="الحضور" value={`${data?.attendanceCounts?.present || 0} / ${(data?.attendanceCounts?.present || 0) + (data?.attendanceCounts?.absent || 0)}`} hint="حضر / إجمالي" />
      </div>

      <Tabs
        active={tab}
        onChange={(v) => setTab(v as Tab)}
        tabs={[
          { id: "summary", label: "نظرة عامة" },
          { id: "courses", label: "الكورسات والمدفوعات" },
          { id: "attendance", label: "الحضور" },
          { id: "grades", label: "الدرجات" },
          { id: "notes", label: `الملاحظات (${data?.notes?.length || 0})` },
          { id: "parent", label: "ولي الأمر" },
        ]}
      />

      {tab === "summary" && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <Card>
            <h3 style={{ marginTop: 0 }}>بيانات الطالب</h3>
            <div className="stack" style={{ gap: ".35rem" }}>
              <div className="row-between"><span className="muted small">الاسم</span><span>{s.name || "—"}</span></div>
              <div className="row-between"><span className="muted small">الموبايل</span><span dir="ltr">{s.phone || "—"}</span></div>
              <div className="row-between"><span className="muted small">الإيميل</span><span dir="ltr">{s.email || "—"}</span></div>
              <div className="row-between"><span className="muted small">الصف</span><span>{s.grade || "—"}</span></div>
              <div className="row-between"><span className="muted small">الحالة</span><Badge tone={s.status === "active" ? "ok" : s.status === "paused" ? "warn" : "default"}>{s.status === "active" ? "نشط" : s.status === "paused" ? "موقوف" : "سايب"}</Badge></div>
              <div className="row-between"><span className="muted small">آخر ظهور</span><span>{s.lastSeenAt ? arDate(s.lastSeenAt) : "—"}</span></div>
            </div>
          </Card>
          <Card>
            <h3 style={{ marginTop: 0 }}>اشتراكاته</h3>
            {(data?.enrollments || []).length === 0 ? <EmptyState title="مش مشترك في كورس بعد">ابعته له رابط الكورس أو ضيفه بكود دخول.</EmptyState> : (
              <div className="stack" style={{ gap: ".5rem" }}>
                {data.enrollments.map((e: Any) => (
                  <div key={e.id} className="row-between" style={{ borderBottom: "1px solid var(--line,#eee)", paddingBottom: ".4rem" }}>
                    <div>
                      <div className="small bold">{e.course}</div>
                      <div className="tiny muted">{e.progressPct}% مكتمل · {num(e.paidTotal)} مدفوع من {num(e.totalPrice)}</div>
                    </div>
                    <Badge tone={e.paid ? "ok" : "warn"}>{e.paid ? "مدفوع" : "متأخر"}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === "courses" && (
        <Card>
          <h3 style={{ marginTop: 0 }}>الكورسات والمدفوعات</h3>
          {(data?.enrollments || []).length === 0 && (data?.payments || []).length === 0 ? (
            <EmptyState title="مفيش اشتراكات ولا مدفوعات" />
          ) : (
            <div className="stack">
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>الكورس</th><th>التقدم</th><th>مدفوع</th><th>السعر</th><th>الحالة</th></tr></thead>
                  <tbody>
                    {(data?.enrollments || []).map((e: Any) => (
                      <tr key={e.id}>
                        <td className="small">{e.course}</td>
                        <td className="tabular">{e.progressPct}%</td>
                        <td className="tabular">{num(e.paidTotal)}</td>
                        <td className="tabular">{num(e.totalPrice)}</td>
                        <td><Badge tone={e.paid ? "ok" : "warn"}>{e.paid ? "مفتوح" : "بانتظار الدفع"}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(data?.payments || []).length > 0 && (
                <>
                  <h4 style={{ margin: ".4rem 0" }}>سجل المدفوعات</h4>
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>الكورس</th><th>المبلغ</th><th>الطريقة</th><th>المرجع</th><th>الحالة</th></tr></thead>
                      <tbody>
                        {data.payments.map((p: Any) => (
                          <tr key={p.id}>
                            <td className="small">{p.course}</td>
                            <td className="tabular">{num(p.amount)}</td>
                            <td className="small">{p.method || "—"}</td>
                            <td className="tiny" dir="ltr">{p.reference || "—"}</td>
                            <td><Badge tone={p.status === "paid" ? "ok" : p.status === "pending" ? "warn" : "default"}>{p.status === "paid" ? "مدفوع" : p.status === "pending" ? "مستني تأكيد" : p.status}</Badge></td>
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
          <h3 style={{ marginTop: 0 }}>الحضور</h3>
          <div className="row" style={{ gap: ".4rem", flexWrap: "wrap", marginBottom: ".7rem" }}>
            <Input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} style={{ maxWidth: 170 }} />
            <Select value={attStatus} onChange={(e) => setAttStatus(e.target.value)}>
              <option value="present">حضر</option>
              <option value="absent">غاب</option>
              <option value="late">متأخر</option>
              <option value="excused">غائب بعذر</option>
            </Select>
            <Button onClick={markAttendance} disabled={busy === "att"}>{busy === "att" ? "بيسجل…" : "سجّل"}</Button>
          </div>
          <div className="row" style={{ gap: ".5rem", marginBottom: ".6rem" }}>
            <Badge tone="ok">حضر {data?.attendanceCounts?.present || 0}</Badge>
            <Badge tone="warn">غاب {data?.attendanceCounts?.absent || 0}</Badge>
            <Badge tone="default">متأخر {data?.attendanceCounts?.late || 0}</Badge>
            <Badge tone="default">بعذر {data?.attendanceCounts?.excused || 0}</Badge>
          </div>
          {(data?.attendance || []).length === 0 ? <EmptyState title="مفيش سجل حضور" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>التاريخ</th><th>الحالة</th><th>الكورس</th><th>ملاحظة</th></tr></thead>
                <tbody>
                  {data.attendance.map((a: Any) => (
                    <tr key={a.id}>
                      <td className="small" dir="ltr">{a.date}</td>
                      <td><Badge tone={a.status === "present" ? "ok" : a.status === "absent" ? "danger" : "warn"}>{a.status === "present" ? "حضر" : a.status === "absent" ? "غاب" : a.status === "late" ? "متأخر" : "بعذر"}</Badge></td>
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
          <h3 style={{ marginTop: 0 }}>الدرجات</h3>
          <div className="row" style={{ gap: ".4rem", flexWrap: "wrap", marginBottom: ".7rem" }}>
            <Input value={grade.title} onChange={(e) => setGrade({ ...grade, title: e.target.value })} placeholder="اسم الاختبار / الواجب" style={{ maxWidth: 240 }} />
            <Input value={grade.score} onChange={(e) => setGrade({ ...grade, score: e.target.value })} placeholder="الدرجة" style={{ maxWidth: 100 }} />
            <Input value={grade.max} onChange={(e) => setGrade({ ...grade, max: e.target.value })} placeholder="من" style={{ maxWidth: 100 }} />
            <Button onClick={addGrade} disabled={busy === "grade" || !grade.title.trim() || grade.score === ""}>سجّل الدرجة</Button>
          </div>
          {(data?.grades || []).length === 0 ? <EmptyState title="مفيش درجات مسجلة" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>الاختبار</th><th>الدرجة</th><th>النسبة</th><th>الكورس</th><th>التاريخ</th></tr></thead>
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
          <h3 style={{ marginTop: 0 }}>ملاحظات المدرس</h3>
          <div className="row" style={{ gap: ".4rem", marginBottom: ".7rem", alignItems: "flex-start" }}>
            <Textarea value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder="اكتب ملاحظة عن الطالب…" rows={2} />
            <div className="stack" style={{ gap: ".3rem", minWidth: 150 }}>
              <Select value={noteKind} onChange={(e) => setNoteKind(e.target.value)}>
                <option value="note">ملاحظة</option>
                <option value="call">مكالمة</option>
                <option value="warning">تنبيه</option>
                <option value="praise">تحفيز</option>
              </Select>
              <Button onClick={addNote} disabled={busy === "note" || !noteBody.trim()}>إضافة</Button>
            </div>
          </div>
          {(data?.notes || []).length === 0 ? <EmptyState title="مفيش ملاحظات">أول ملاحظة هتتسجل هنا وتفضل في ملفه.</EmptyState> : (
            <div className="stack" style={{ gap: ".5rem" }}>
              {data.notes.map((n: Any) => (
                <div key={n.id} style={{ border: "1px solid var(--line,#eee)", borderRadius: 10, padding: ".5rem .6rem" }}>
                  <div className="row-between">
                    <Badge tone={n.kind === "warning" ? "danger" : n.kind === "praise" ? "ok" : "default"}>{n.kind === "warning" ? "تنبيه" : n.kind === "praise" ? "تحفيز" : n.kind === "call" ? "مكالمة" : "ملاحظة"}</Badge>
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
            <h3 style={{ marginTop: 0 }}>ولي الأمر</h3>
            {(data?.parents || []).length === 0 ? (
              <>
                <p className="small muted" style={{ marginTop: 0 }}>مفيش ولي أمر مربوط بالطالب. اعمل دعوة وهات كود يدخل بيه من باب الأكاديمية ويشوف ابنه بس.</p>
                <div className="stack" style={{ gap: ".4rem" }}>
                  <Field label="اسم ولي الأمر"><Input value={parentForm.name} onChange={(e) => setParentForm({ ...parentForm, name: e.target.value })} /></Field>
                  <Field label="الموبايل"><Input value={parentForm.phone} onChange={(e) => setParentForm({ ...parentForm, phone: e.target.value })} /></Field>
                  <Field label="الإيميل"><Input value={parentForm.email} onChange={(e) => setParentForm({ ...parentForm, email: e.target.value })} /></Field>
                  <Button onClick={inviteParent} disabled={busy === "parent" || !parentForm.name.trim()}>{busy === "parent" ? "بيدعو…" : "اعمل دعوة ولي أمر"}</Button>
                </div>
              </>
            ) : (
              <div className="stack" style={{ gap: ".5rem" }}>
                {data.parents.map((p: Any) => (
                  <div key={p.id} style={{ border: "1px solid var(--line,#eee)", borderRadius: 10, padding: ".5rem .6rem" }}>
                    <div className="row" style={{ gap: ".5rem" }}><Avatar name={p.name} /><div><div className="bold small">{p.name}</div><div className="tiny muted" dir="ltr">{p.phone || p.email || "—"}</div></div></div>
                    <div className="tiny muted" style={{ marginTop: ".3rem" }}>كود الدخول: <strong dir="ltr">{p.code}</strong></div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <h3 style={{ marginTop: 0 }}>المجموعات</h3>
            {(data?.cohorts || []).length === 0 ? <EmptyState title="مش في مجموعة">ضيفه لمجموعة من صفحة الطلاب.</EmptyState> : (
              <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
                {data.cohorts.map((c: Any, i: number) => <Badge key={i} tone="brand">{c.name}</Badge>)}
              </div>
            )}
            <div className="tiny muted" style={{ marginTop: ".8rem" }}>الحضور والدرجات والملاحظات كلها على السيرفر — بتفضل مع الطالب حتى لو غيّر جهازه.</div>
          </Card>
        </div>
      )}
    </div>
  );
}
