"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, moneyLabel, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Stat } from "@/components/ui";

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
      setMsg("بيانات المدرس اتحدثت."); setPass("");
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
      setMsg("بيانات الطالب اتحدثت."); setStudentEdit(null); setStudentPass("");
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
      setDelErr(`الكود مش مطابق — اكتب «${delTarget.slug}» بالظبط عشان الحذف يتم.`);
      return;
    }
    setBusy("delete"); setDelErr("");
    try {
      const res = await api<any>(`/admin/teachers/${delTarget.tenantId}?confirm=${encodeURIComponent(delTarget.slug)}`, { method: "DELETE" });
      setMsg(`اتحذفت أكاديمية ${res.slug} بكل بياناتها.`);
      flash(`اتحذفت أكاديمية ${res.slug} بكل بياناتها.`);
      setDelTarget(null); setDelCode(""); setOpenId(""); setDetail(null);
      await load();
    } catch (e) { setDelErr(errorMessage(e)); flash(errorMessage(e)); } finally { setBusy(""); }
  };

  const exportTenant = async (tenantId: string, slug: string) => {
    setBusy("export");
    try {
      const res = await api<Any>(`/admin/teachers/export/${tenantId}`);
      download(`manhaj-${slug}-${new Date().toISOString().slice(0, 10)}.json`, res.backup);
      setMsg("النسخة الاحتياطية اتنزلت.");
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const importTenant = async (file: File | null) => {
    if (!file) return;
    setBusy("import"); setMsg("");
    try {
      const text = await file.text();
      const backup = JSON.parse(text);
      const res = await api<Any>("/admin/import/tenant", { method: "POST", body: { backup, slug: importSlug || undefined } });
      const logins = (res.logins || []).map((l: Any) => `${l.role === "teacher" ? "المدرس" : "طالب"}: ${l.email}`).join(" · ");
      setMsg(`اتستوردت «${res.tenant?.name}» بكود ${res.tenant?.slug} — الباسورد المؤقت: ${res.password || "manhaj1234"}${logins ? ` — الدخول: ${logins}` : ""}`);
      await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || !authed) return <Loading />;

  const totals = rows.reduce((acc, r) => ({ students: acc.students + r.students, revenue: acc.revenue + r.revenue }), { students: 0, revenue: 0 });

  return (
    <div className="stack">
      <PageHeader title="المدرسون والأكاديميات" subtitle="كل مدرس بطلابه وكورساته — وتعديل كامل لبياناته" actions={<Button variant="ghost" onClick={load}>تحديث</Button>} />

      <div className="stat-grid">
        <Stat label="أكاديميات" value={num(rows.length)} hint="على المنصة" accent />
        <Stat label="إجمالي الطلاب" value={num(totals.students)} hint="كل الأكاديميات" />
        <Stat label="إجمالي الإيراد" value={`${moneyLabel(totals.revenue)}م`} hint="مدفوعات مؤكدة" />
      </div>

      {msg && <Notice>{msg}</Notice>}
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}

      <Card>
        <div className="row" style={{ gap: ".5rem", marginBottom: ".7rem", flexWrap: "wrap" }}>
          <Input value={typing} onChange={(e) => setTyping(e.target.value)} placeholder="دور باسم الأكاديمية أو المدرس أو الإيميل…" style={{ maxWidth: 320 }} />
          <Input value={importSlug} onChange={(e) => setImportSlug(e.target.value)} placeholder="كود جديد للاستيراد (اختياري)" style={{ maxWidth: 220 }} />
          <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
            {busy === "import" ? "بيستورد…" : "استيراد نسخة أكاديمية"}
            <input type="file" accept="application/json" style={{ display: "none" }} onChange={(e) => importTenant(e.target.files?.[0] || null)} />
          </label>
        </div>

        {loading ? <Loading text="بجيب المدرسين…" /> : rows.length === 0 ? <EmptyState title="مفيش نتائج" /> : (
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
                    <div className="tiny muted">المدرس: {r.teacher?.name || "—"} · طلاب {num(r.students)} · كورسات {num(r.courses)} ({num(r.publishedCourses)} منشور) · إيراد {num(r.revenue)}</div>
                  </div>
                  <div className="row" style={{ gap: ".35rem", flexWrap: "wrap" }}>
                    <Button size="sm" variant={openId === r.tenantId ? "soft" : "ghost"} onClick={() => open(r.tenantId)}>{openId === r.tenantId ? "إغلاق" : "التفاصيل والتعديل"}</Button>
                    <Button size="sm" variant="ghost" onClick={() => exportTenant(r.tenantId, r.slug)} disabled={busy === "export"}>نسخة احتياطية</Button>
                    <Button size="sm" variant="danger" onClick={() => { setDelTarget(r); setDelCode(""); setDelErr(""); }}>حذف</Button>
                  </div>
                </div>

                {openId === r.tenantId && (
                  <div style={{ marginTop: ".8rem", borderTop: "1px solid var(--line)", paddingTop: ".7rem" }}>
                    {detailLoading ? <Loading text="بجيب التفاصيل…" /> : !detail ? null : (
                      <div className="stack" style={{ gap: ".8rem" }}>
                        <div className="grid-2">
                          <div className="stack-sm">
                            <h4 style={{ margin: 0 }}>بيانات المدرس</h4>
                            <Field label="اسم المدرس"><Input value={edit?.name || ""} onChange={(e) => setEdit((cur: Any) => ({ ...cur, name: e.target.value }))} /></Field>
                            <Field label="الإيميل"><Input value={edit?.email || ""} onChange={(e) => setEdit((cur: Any) => ({ ...cur, email: e.target.value }))} dir="ltr" /></Field>
                            <Field label="الموبايل"><Input value={edit?.phone || ""} onChange={(e) => setEdit((cur: Any) => ({ ...cur, phone: e.target.value }))} dir="ltr" /></Field>
                            <Field label="اسم الأكاديمية"><Input value={edit?.academyName || ""} onChange={(e) => setEdit((cur: Any) => ({ ...cur, academyName: e.target.value }))} /></Field>
                            <div className="row" style={{ gap: ".4rem" }}>
                              <Field label="الباقة">
                                <Select value={edit?.plan || "free"} onChange={(e) => setEdit((cur: Any) => ({ ...cur, plan: e.target.value }))}>
                                  <option value="free">مجانية</option>
                                  <option value="pro">احترافية</option>
                                  <option value="centre">مركز</option>
                                </Select>
                              </Field>
                              <Field label="الحالة">
                                <Select value={edit?.status || "active"} onChange={(e) => setEdit((cur: Any) => ({ ...cur, status: e.target.value }))}>
                                  <option value="active">نشط</option>
                                  <option value="trial">تجربة</option>
                                  <option value="suspended">موقوف</option>
                                  <option value="archived">مؤرشف</option>
                                </Select>
                              </Field>
                            </div>
                            <Field label="تاريخ انتهاء الاشتراك"><Input type="date" value={edit?.endsAt || ""} onChange={(e) => setEdit((cur: Any) => ({ ...cur, endsAt: e.target.value }))} /></Field>
                            <Field label="باسورد جديد" hint="سيبه فاضي لو مش عايز تغيّره"><Input value={pass} onChange={(e) => setPass(e.target.value)} placeholder="٦ حروف على الأقل" /></Field>
                            <div className="row" style={{ gap: ".4rem" }}>
                              <Button onClick={saveTeacher} disabled={busy === "teacher"}>{busy === "teacher" ? "بيحفظ…" : "حفظ بيانات المدرس"}</Button>
                              <Button variant="ghost" disabled={busy === "toggle"} onClick={async () => {
                                const suspending = edit?.status !== "suspended";
                                setBusy("toggle"); setMsg("");
                                try {
                                  await api(`/admin/teachers/${edit.userId}/update`, { method: "PATCH", body: {
                                    active: !suspending, status: suspending ? "suspended" : "active",
                                  }});
                                  setMsg(suspending ? "الحساب اتوقف فورًا — مش هيقدر يدخل." : "الحساب اترجع نشط.");
                                  await open(openId);
                                } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
                              }}>
                                {busy === "toggle" ? "…" : edit?.status === "suspended" ? "تفعيل الحساب" : "إيقاف الحساب"}
                              </Button>
                            </div>
                          </div>

                          <div className="stack-sm">
                            <h4 style={{ margin: 0 }}>طلاب الأكاديمية ({num(detail.students?.length || 0)})</h4>
                            {(detail.students || []).length === 0 ? <EmptyState title="مفيش طلاب" /> : (
                              <div className="table-wrap" style={{ maxHeight: 320, overflowY: "auto" }}>
                                <table className="table">
                                  <thead><tr><th>الطالب</th><th>كورسات</th><th>مدفوع</th><th></th></tr></thead>
                                  <tbody>
                                    {detail.students.map((s: Any) => (
                                      <tr key={s.id}>
                                        <td className="small">{s.name}<div className="tiny muted" dir="ltr">{s.phone || s.email || "—"}</div></td>
                                        <td className="tabular">{s.courses}</td>
                                        <td className="tabular">{num(s.paid)}</td>
                                        <td><Button size="sm" variant="ghost" onClick={() => { setStudentEdit(s); setStudentPass(""); }}>تعديل</Button></td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                            <div className="tiny muted">كورسات: {num(detail.courses?.length || 0)} · محصّل: {num(detail.money?.paid || 0)} · معلّق: {num(detail.money?.pending || 0)}</div>
                          </div>
                        </div>

                        {studentEdit && (
                          <Card className="card-flat">
                            <h4 style={{ marginTop: 0 }}>تعديل بيانات الطالب: {studentEdit.name}</h4>
                            <div className="grid-2">
                              <Field label="الاسم"><Input value={studentEdit.name || ""} onChange={(e) => setStudentEdit({ ...studentEdit, name: e.target.value })} /></Field>
                              <Field label="الموبايل"><Input value={studentEdit.phone || ""} onChange={(e) => setStudentEdit({ ...studentEdit, phone: e.target.value })} dir="ltr" /></Field>
                              <Field label="الإيميل"><Input value={studentEdit.email || ""} onChange={(e) => setStudentEdit({ ...studentEdit, email: e.target.value })} dir="ltr" /></Field>
                              <Field label="الصف"><Input value={studentEdit.grade || ""} onChange={(e) => setStudentEdit({ ...studentEdit, grade: e.target.value })} /></Field>
                              <Field label="الحالة">
                                <Select value={studentEdit.status || "active"} onChange={(e) => setStudentEdit({ ...studentEdit, status: e.target.value })}>
                                  <option value="active">نشط</option>
                                  <option value="paused">موقوف</option>
                                  <option value="left">سايب</option>
                                </Select>
                              </Field>
                              <Field label="باسورد جديد"><Input value={studentPass} onChange={(e) => setStudentPass(e.target.value)} placeholder="سيبه فاضي لو مش عايز تغيّره" /></Field>
                            </div>
                            <div className="row" style={{ gap: ".4rem", marginTop: ".5rem" }}>
                              <Button onClick={saveStudent} disabled={busy === "student"}>{busy === "student" ? "بيحفظ…" : "حفظ"}</Button>
                              <Button variant="ghost" onClick={() => { setStudentEdit(null); setStudentPass(""); }}>إلغاء</Button>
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
            <h3 style={{ marginTop: 0 }}>حذف أكاديمية</h3>
            <p className="small">
              هتحذف <strong>{delTarget.academyName}</strong> ({delTarget.slug}) بكل بياناتها: المدرس، الفريق، الطلاب، أولياء الأمور، الكورسات، المدفوعات، المسابقات، الحصص والشهادات. الخطوة دي مش بترجع.
            </p>
            <Field label={`اكتب كود الأكاديمية (${delTarget.slug}) للتأكيد`}>
              <Input value={delCode} onChange={(e) => setDelCode(e.target.value)} dir="ltr" placeholder={delTarget.slug} />
            </Field>
            <div className="row" style={{ gap: ".4rem", marginTop: ".6rem" }}>
              <Button variant="danger" onClick={deleteTenant} disabled={busy === "delete"}>
                {busy === "delete" ? "بيحذف…" : "احذف نهائيًا"}
              </Button>
              <Button variant="ghost" onClick={() => { setDelTarget(null); setDelCode(""); setDelErr(""); }}>إلغاء</Button>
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
          النسخة الاحتياطية ملف JSON فيه كل حاجة: الأكاديمية، المدرس، الفريق، الطلاب، أولياء الأمور، الكورسات، الاشتراكات، المدفوعات، المسابقات، الحصص، أكواد الدخول، الملاحظات والحضور والدرجات. الاستيراد بيعمل أكاديمية جديدة بكود جديد (وباسورد مؤقت لكل الحسابات).
        </p>
      </Card>
    </div>
  );
}
