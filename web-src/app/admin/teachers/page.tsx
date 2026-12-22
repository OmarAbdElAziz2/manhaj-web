"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, moneyLabel, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Stat } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;

function download(name: string, data: Any) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminTeachersPage() {
  const { ready, authed } = useRequireAuth(["platform_admin"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [rows, setRows] = useState<Any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Any>(null);
  const [q, setQ] = useState("");
  const [typing, setTyping] = useState("");
  const [openId, setOpenId] = useState("");
  const [detail, setDetail] = useState<Any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [toast, setToast] = useState("");
  const [delErr, setDelErr] = useState("");
  const [busy, setBusy] = useState("");
  const [edit, setEdit] = useState<Any>(null);
  const editRef = useRef<Any>(null);
  useEffect(() => { editRef.current = edit; }, [edit]);
  const [pass, setPass] = useState("");
  const [studentEdit, setStudentEdit] = useState<Any>(null);
  const [studentPass, setStudentPass] = useState("");
  const [importSlug, setImportSlug] = useState("");
  const [delTarget, setDelTarget] = useState<Any>(null);
  const [delCode, setDelCode] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api<Any>(`/admin/teachers${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      setRows(res.teachers || []);
    } catch (e) { setError(e); } finally { setLoading(false); }
  }, [q]);
  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);
  useEffect(() => { const t = setTimeout(() => setQ(typing), 400); return () => clearTimeout(t); }, [typing]);

  const open = async (tenantId: string) => {
    if (openId === tenantId) { setOpenId(""); setDetail(null); return; }
    setOpenId(tenantId); setDetail(null); setDetailLoading(true); setMsg("");
    try {
      const res = await api<Any>(`/admin/teachers/${tenantId}`);
      setDetail(res);
      setEdit({
        userId: res.teacher?.id, name: res.teacher?.name || "", email: res.teacher?.email || "",
        phone: res.teacher?.phone || "", active: res.teacher?.active !== false,
        academyName: res.tenant?.name || "", plan: res.tenant?.plan || "free", status: res.tenant?.status || "active",
        endsAt: res.tenant?.endsAt ? String(res.tenant.endsAt).slice(0, 10) : "",
      });
    } catch (e) { setError(e); } finally { setDetailLoading(false); }
  };

  const saveTeacher = async () => {
    // بنقرا أحدث قيمة من الـref — لو المستخدم غيّر الحالة وضغط حفظ بسرعة، مينفعش نرسل القيمة القديمة
    const cur: Any = editRef.current || edit;
    if (!cur?.userId) return;
    setBusy("teacher"); setMsg("");
    try {
      await api(`/admin/teachers/${cur.userId}/update`, { method: "PATCH", body: {
        name: cur.name, email: cur.email, phone: cur.phone, active: cur.active,
        academyName: cur.academyName, plan: cur.plan, status: cur.status,
        endsAt: cur.endsAt || null, ...(pass ? { password: pass } : {}),
      }});
      setMsg(L("بيانات المدرس اتحدثت.", "The teacher's details were updated.")); setPass("");
      await open(openId);
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const saveStudent = async () => {
    if (!studentEdit?.id) return;
    setBusy("student"); setMsg("");
    try {
      await api(`/admin/students/${studentEdit.id}/update`, { method: "PATCH", body: {
        name: studentEdit.name, phone: studentEdit.phone, email: studentEdit.email,
        grade: studentEdit.grade, status: studentEdit.status,
        ...(studentPass ? { password: studentPass } : {}),
      }});
      setMsg(L("بيانات الطالب اتحدثت.", "The student's details were updated.")); setStudentEdit(null); setStudentPass("");
      await open(openId);
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const flash = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((cur) => (cur === text ? "" : cur)), 7000);
  };

  const deleteTenant = async () => {
    if (!delTarget) return;
    if (delCode.trim() !== delTarget.slug) {
      setDelErr(L(`الكود مش مطابق — اكتب «${delTarget.slug}» بالظبط عشان الحذف يتم.`, `The code doesn't match — type «${delTarget.slug}» exactly for the delete to go through.`));
      return;
    }
    setBusy("delete"); setDelErr("");
    try {
      const res = await api<any>(`/admin/teachers/${delTarget.tenantId}?confirm=${encodeURIComponent(delTarget.slug)}`, { method: "DELETE" });
      setMsg(L(`اتحذفت أكاديمية ${res.slug} بكل بياناتها.`, `Academy ${res.slug} was deleted with all its data.`));
      flash(L(`اتحذفت أكاديمية ${res.slug} بكل بياناتها.`, `Academy ${res.slug} was deleted with all its data.`));
      setDelTarget(null); setDelCode(""); setOpenId(""); setDetail(null);
      await load();
    } catch (e) { setDelErr(errorMessage(e)); flash(errorMessage(e)); } finally { setBusy(""); }
  };

  const exportTenant = async (tenantId: string, slug: string) => {
    setBusy("export");
    try {
      const res = await api<Any>(`/admin/teachers/export/${tenantId}`);
      download(`manhaj-${slug}-${new Date().toISOString().slice(0, 10)}.json`, res.backup);
      setMsg(L("النسخة الاحتياطية اتنزلت.", "The backup was downloaded."));
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const importTenant = async (file: File | null) => {
    if (!file) return;
    setBusy("import"); setMsg("");
    try {
      const text = await file.text();
      const backup = JSON.parse(text);
      const res = await api<Any>("/admin/import/tenant", { method: "POST", body: { backup, slug: importSlug || undefined } });
      const logins = (res.logins || []).map((l: Any) => `${l.role === "teacher" ? L("المدرس", "Teacher") : L("طالب", "Student")}: ${l.email}`).join(" · ");
      setMsg(L(`اتستوردت «${res.tenant?.name}» بكود ${res.tenant?.slug} — الباسورد المؤقت: ${res.password || "manhaj1234"}${logins ? ` — الدخول: ${logins}` : ""}`, `Imported «${res.tenant?.name}» with the code ${res.tenant?.slug} — temporary password: ${res.password || "manhaj1234"}${logins ? ` — sign-ins: ${logins}` : ""}`));
      await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || !authed) return <Loading />;

  const totals = rows.reduce((acc, r) => ({ students: acc.students + r.students, revenue: acc.revenue + r.revenue }), { students: 0, revenue: 0 });

  return (
    <div className="stack">
      <PageHeader title={L("المدرسون والأكاديميات", "Teachers and academies")} subtitle={L("كل مدرس بطلابه وكورساته — وتعديل كامل لبياناته", "Every teacher with their students and courses, and full editing of their details")} actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>} />

      <div className="stat-grid">
        <Stat label={L("أكاديميات", "Academies")} value={num(rows.length)} hint={L("على المنصة", "on the platform")} accent />
        <Stat label={L("إجمالي الطلاب", "Total students")} value={num(totals.students)} hint={L("كل الأكاديميات", "all academies")} />
        <Stat label={L("إجمالي الإيراد", "Total revenue")} value={`${moneyLabel(totals.revenue)}`} hint={L("مدفوعات مؤكدة", "confirmed payments")} />
      </div>

      {msg && <Notice>{msg}</Notice>}
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}

      <Card>
        <div className="row" style={{ gap: ".5rem", marginBottom: ".7rem", flexWrap: "wrap" }}>
          <Input value={typing} onChange={(e) => setTyping(e.target.value)} placeholder={L("دور باسم الأكاديمية أو المدرس أو الإيميل…", "Search by academy, teacher or email…")} style={{ maxWidth: 320 }} />
          <Input value={importSlug} onChange={(e) => setImportSlug(e.target.value)} placeholder={L("كود جديد للاستيراد (اختياري)", "New code for the import (optional)")} style={{ maxWidth: 220 }} />
          <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
            {busy === "import" ? L("بيستورد…", "Importing…") : L("استيراد نسخة أكاديمية", "Import an academy backup")}
            <input type="file" accept="application/json" style={{ display: "none" }} onChange={(e) => importTenant(e.target.files?.[0] || null)} />
          </label>
        </div>

        {loading ? <Loading text={L("بجيب المدرسين…", "Loading the teachers…")} /> : rows.length === 0 ? <EmptyState title={L("مفيش نتائج", "No results")} /> : (
          <div className="stack" style={{ gap: ".5rem" }}>
            {rows.map((r) => (
              <div key={r.tenantId} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: ".6rem .7rem" }}>
                <div className="row-between" style={{ flexWrap: "wrap", gap: ".5rem" }}>
                  <div>
                    <div className="row" style={{ gap: ".4rem" }}>
                      <strong>{r.academyName}</strong>
                      <Badge tone="brand">{r.plan}</Badge>
                      <Badge tone={r.status === "active" ? "ok" : "warn"}>{r.status}</Badge>
                    </div>
                    <div className="tiny muted" dir="ltr">{r.slug} · {r.teacher?.email || "—"}</div>
                    <div className="tiny muted">{L("المدرس:", "Teacher:")} {r.teacher?.name || "—"} · {L("طلاب", "students")} {num(r.students)} · {L("كورسات", "courses")} {num(r.courses)} ({num(r.publishedCourses)} {L("منشور", "published")}) · {L("إيراد", "revenue")} {num(r.revenue)}</div>
                  </div>
                  <div className="row" style={{ gap: ".35rem", flexWrap: "wrap" }}>
                    <Button size="sm" variant={openId === r.tenantId ? "soft" : "ghost"} onClick={() => open(r.tenantId)}>{openId === r.tenantId ? L("إغلاق", "Close") : L("التفاصيل والتعديل", "Details and editing")}</Button>
                    <Button size="sm" variant="ghost" onClick={() => exportTenant(r.tenantId, r.slug)} disabled={busy === "export"}>{L("نسخة احتياطية", "Backup")}</Button>
                    <Button size="sm" variant="danger" onClick={() => { setDelTarget(r); setDelCode(""); setDelErr(""); }}>{L("حذف", "Delete")}</Button>
                  </div>
                </div>

                {openId === r.tenantId && (
                  <div style={{ marginTop: ".8rem", borderTop: "1px solid var(--line)", paddingTop: ".7rem" }}>
                    {detailLoading ? <Loading text={L("بجيب التفاصيل…", "Loading the details…")} /> : !detail ? null : (
                      <div className="stack" style={{ gap: ".8rem" }}>
                        <div className="grid-2">
                          <div className="stack-sm">
                            <h4 style={{ margin: 0 }}>{L("بيانات المدرس", "Teacher details")}</h4>
                            <Field label={L("اسم المدرس", "Teacher's name")}><Input value={edit?.name || ""} onChange={(e) => setEdit((cur: Any) => ({ ...cur, name: e.target.value }))} /></Field>
                            <Field label={L("الإيميل", "Email")}><Input value={edit?.email || ""} onChange={(e) => setEdit((cur: Any) => ({ ...cur, email: e.target.value }))} dir="ltr" /></Field>
                            <Field label={L("الموبايل", "Mobile")}><Input value={edit?.phone || ""} onChange={(e) => setEdit((cur: Any) => ({ ...cur, phone: e.target.value }))} dir="ltr" /></Field>
                            <Field label={L("اسم الأكاديمية", "Academy name")}><Input value={edit?.academyName || ""} onChange={(e) => setEdit((cur: Any) => ({ ...cur, academyName: e.target.value }))} /></Field>
                            <div className="row" style={{ gap: ".4rem" }}>
                              <Field label={L("الباقة", "Plan")}>
                                <Select value={edit?.plan || "free"} onChange={(e) => setEdit((cur: Any) => ({ ...cur, plan: e.target.value }))}>
                                  <option value="free">{L("مجانية", "Free")}</option>
                                  <option value="pro">{L("احترافية", "Pro")}</option>
                                  <option value="centre">{L("مركز", "Centre")}</option>
                                </Select>
                              </Field>
                              <Field label={L("الحالة", "Status")}>
                                <Select value={edit?.status || "active"} onChange={(e) => setEdit((cur: Any) => ({ ...cur, status: e.target.value }))}>
                                  <option value="active">{L("نشط", "Active")}</option>
                                  <option value="trial">{L("تجربة", "Trial")}</option>
                                  <option value="suspended">{L("موقوف", "Suspended")}</option>
                                  <option value="archived">{L("مؤرشف", "Archived")}</option>
                                </Select>
                              </Field>
                            </div>
                            <Field label={L("تاريخ انتهاء الاشتراك", "Subscription end date")}><Input type="date" value={edit?.endsAt || ""} onChange={(e) => setEdit((cur: Any) => ({ ...cur, endsAt: e.target.value }))} /></Field>
                            <Field label={L("باسورد جديد", "New password")} hint={L("سيبه فاضي لو مش عايز تغيّره", "Leave it empty if you don't want to change it")}><Input value={pass} onChange={(e) => setPass(e.target.value)} placeholder={L("٦ حروف على الأقل", "At least 6 characters")} /></Field>
                            <div className="row" style={{ gap: ".4rem" }}>
                              <Button onClick={saveTeacher} disabled={busy === "teacher"}>{busy === "teacher" ? L("بيحفظ…", "Saving…") : L("حفظ بيانات المدرس", "Save the teacher's details")}</Button>
                              <Button variant="ghost" disabled={busy === "toggle"} onClick={async () => {
                                const suspending = edit?.status !== "suspended";
                                setBusy("toggle"); setMsg("");
                                try {
                                  await api(`/admin/teachers/${edit.userId}/update`, { method: "PATCH", body: {
                                    active: !suspending, status: suspending ? "suspended" : "active",
                                  }});
                                  setMsg(suspending ? L("الحساب اتوقف فورًا — مش هيقدر يدخل.", "The account is suspended immediately, they can't sign in.") : L("الحساب اترجع نشط.", "The account is active again."));
                                  await open(openId);
                                } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
                              }}>
                                {busy === "toggle" ? "…" : edit?.status === "suspended" ? L("تفعيل الحساب", "Reactivate the account") : L("إيقاف الحساب", "Suspend the account")}
                              </Button>
                            </div>
                          </div>

                          <div className="stack-sm">
                            <h4 style={{ margin: 0 }}>{L("طلاب الأكاديمية", "The academy's students")} ({num(detail.students?.length || 0)})</h4>
                            {(detail.students || []).length === 0 ? <EmptyState title={L("مفيش طلاب", "No students")} /> : (
                              <div className="table-wrap" style={{ maxHeight: 320, overflowY: "auto" }}>
                                <table className="table">
                                  <thead><tr><th>{L("الطالب", "Student")}</th><th>{L("كورسات", "Courses")}</th><th>{L("مدفوع", "Paid")}</th><th></th></tr></thead>
                                  <tbody>
                                    {detail.students.map((s: Any) => (
                                      <tr key={s.id}>
                                        <td className="small">{s.name}<div className="tiny muted" dir="ltr">{s.phone || s.email || "—"}</div></td>
                                        <td className="tabular">{s.courses}</td>
                                        <td className="tabular">{num(s.paid)}</td>
                                        <td><Button size="sm" variant="ghost" onClick={() => { setStudentEdit(s); setStudentPass(""); }}>{L("تعديل", "Edit")}</Button></td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                            <div className="tiny muted">{L("كورسات:", "Courses:")} {num(detail.courses?.length || 0)} · {L("محصّل:", "Collected:")} {num(detail.money?.paid || 0)} · {L("معلّق:", "Pending:")} {num(detail.money?.pending || 0)}</div>
                          </div>
                        </div>

                        {studentEdit && (
                          <Card className="card-flat">
                            <h4 style={{ marginTop: 0 }}>{L("تعديل بيانات الطالب:", "Editing the student:")} {studentEdit.name}</h4>
                            <div className="grid-2">
                              <Field label={L("الاسم", "Name")}><Input value={studentEdit.name || ""} onChange={(e) => setStudentEdit({ ...studentEdit, name: e.target.value })} /></Field>
                              <Field label={L("الموبايل", "Mobile")}><Input value={studentEdit.phone || ""} onChange={(e) => setStudentEdit({ ...studentEdit, phone: e.target.value })} dir="ltr" /></Field>
                              <Field label={L("الإيميل", "Email")}><Input value={studentEdit.email || ""} onChange={(e) => setStudentEdit({ ...studentEdit, email: e.target.value })} dir="ltr" /></Field>
                              <Field label={L("الصف", "Grade")}><Input value={studentEdit.grade || ""} onChange={(e) => setStudentEdit({ ...studentEdit, grade: e.target.value })} /></Field>
                              <Field label={L("الحالة", "Status")}>
                                <Select value={studentEdit.status || "active"} onChange={(e) => setStudentEdit({ ...studentEdit, status: e.target.value })}>
                                  <option value="active">{L("نشط", "Active")}</option>
                                  <option value="paused">{L("موقوف", "Paused")}</option>
                                  <option value="left">{L("سايب", "Left")}</option>
                                </Select>
                              </Field>
                              <Field label={L("باسورد جديد", "New password")}><Input value={studentPass} onChange={(e) => setStudentPass(e.target.value)} placeholder={L("سيبه فاضي لو مش عايز تغيّره", "Leave it empty if you don't want to change it")} /></Field>
                            </div>
                            <div className="row" style={{ gap: ".4rem", marginTop: ".5rem" }}>
                              <Button onClick={saveStudent} disabled={busy === "student"}>{busy === "student" ? L("بيحفظ…", "Saving…") : L("حفظ", "Save")}</Button>
                              <Button variant="ghost" onClick={() => { setStudentEdit(null); setStudentPass(""); }}>{L("إلغاء", "Cancel")}</Button>
                            </div>
                          </Card>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {delTarget && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.55)", zIndex: 60, display: "grid", placeItems: "center", padding: "1rem" }}>
          <div className="card" style={{ width: "min(480px, 100%)", background: "var(--surface)" }}>
            <h3 style={{ marginTop: 0 }}>{L("حذف أكاديمية", "Delete an academy")}</h3>
            <p className="small">
              {L("هتحذف", "You're about to delete")} <strong>{delTarget.academyName}</strong> ({delTarget.slug}) {L("بكل بياناتها: المدرس، الفريق، الطلاب، أولياء الأمور، الكورسات، المدفوعات، المسابقات، الحصص والشهادات. الخطوة دي مش بترجع.", "with all its data: the teacher, the team, students, parents, courses, payments, contests, classes and certificates. This step can't be undone.")}
            </p>
            <Field label={L(`اكتب كود الأكاديمية (${delTarget.slug}) للتأكيد`, `Type the academy code (${delTarget.slug}) to confirm`)}>
              <Input value={delCode} onChange={(e) => setDelCode(e.target.value)} dir="ltr" placeholder={delTarget.slug} />
            </Field>
            <div className="row" style={{ gap: ".4rem", marginTop: ".6rem" }}>
              <Button variant="danger" onClick={deleteTenant} disabled={busy === "delete"}>
                {busy === "delete" ? L("بيحذف…", "Deleting…") : L("احذف نهائيًا", "Delete permanently")}
              </Button>
              <Button variant="ghost" onClick={() => { setDelTarget(null); setDelCode(""); setDelErr(""); }}>{L("إلغاء", "Cancel")}</Button>
            </div>
            {delErr && (
              <p className="small" style={{ margin: ".6rem 0 0", color: "#b42318", background: "#fef3f2", border: "1px solid #fecdca", borderRadius: 8, padding: ".5rem .6rem" }}>
                {delErr}
              </p>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div
          style={{
            position: "fixed", insetInline: "1rem", bottom: "1rem", zIndex: 90,
            background: "#0e5c4a", color: "#fff", borderRadius: 12, padding: ".7rem .9rem",
            boxShadow: "0 10px 30px rgba(0,0,0,.25)", maxWidth: 520, margin: "0 auto", fontSize: ".9rem",
          }}
        >
          {toast}
        </div>
      )}

      <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
        <p className="small muted" style={{ margin: 0 }}>
          {L("النسخة الاحتياطية ملف JSON فيه كل حاجة: الأكاديمية، المدرس، الفريق، الطلاب، أولياء الأمور، الكورسات، الاشتراكات، المدفوعات، المسابقات، الحصص، أكواد الدخول، الملاحظات والحضور والدرجات. الاستيراد بيعمل أكاديمية جديدة بكود جديد (وباسورد مؤقت لكل الحسابات).", "The backup is a JSON file with everything: the academy, teacher, team, students, parents, courses, enrolments, payments, contests, classes, access codes, notes, attendance and marks. Importing creates a new academy with a new code and a temporary password for every account.")}
        </p>
      </Card>
    </div>
  );
}
