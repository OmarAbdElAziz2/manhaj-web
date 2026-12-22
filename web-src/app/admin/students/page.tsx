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

export default function AdminStudentsPage() {
  const { ready, authed } = useRequireAuth(["platform_admin"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [rows, setRows] = useState<Any[]>([]);
  const [tenants, setTenants] = useState<Any[]>([]);
  const [loading, setLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<Any>(null);
  const [typing, setTyping] = useState("");
  const [q, setQ] = useState("");
  const [tenant, setTenant] = useState("");
  const [edit, setEdit] = useState<Any>(null);
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [importSlug, setImportSlug] = useState("");
  const [importPass, setImportPass] = useState("");

  const reqRef = useRef(0);
  const load = useCallback(async () => {
    const mine = ++reqRef.current;
    setLoading(true); setError(null);
    try {
      const qs = new URLSearchParams();
      if (q) qs.set("q", q);
      if (tenant) qs.set("tenant", tenant);
      const res = await api<Any>(`/admin/all-students?${qs.toString()}`);
      if (mine !== reqRef.current) return; // نتيجة قديمة اتلغت
      setRows(res.students || []);
      setTenants(res.tenants || []);
      setHydrated(true);
    } catch (e) { if (mine === reqRef.current) setError(e); }
    finally { if (mine === reqRef.current) setLoading(false); }
  }, [q, tenant]);

  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);
  useEffect(() => { const t = setTimeout(() => setQ(typing), 400); return () => clearTimeout(t); }, [typing]);

  const save = async () => {
    if (!edit?.id) return;
    setBusy("save"); setMsg("");
    try {
      await api(`/admin/students/${edit.id}/update`, { method: "PATCH", body: {
        name: edit.name, phone: edit.phone, email: edit.email, grade: edit.grade, status: edit.status,
        ...(pass ? { password: pass } : {}),
      }});
      setMsg(L("بيانات الطالب اتحدثت.", "The student's details were updated.")); setEdit(null); setPass(""); await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const exportStudent = async (id: string, name: string) => {
    setBusy("export");
    try {
      const res = await api<Any>(`/admin/students/export/${id}`);
      download(`manhaj-student-${name || id}.json`, res.backup);
      setMsg(L("نسخة الطالب اتنزلت.", "The student's backup was downloaded."));
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const importStudent = async (file: File | null) => {
    if (!file) return;
    setBusy("import"); setMsg("");
    try {
      const backup = JSON.parse(await file.text());
      const res = await api<Any>("/admin/import/student", { method: "POST", body: { backup, tenantSlug: importSlug, password: importPass || undefined } });
      setMsg(L(`الطالب ${res.student?.name} اترجع في ${res.academy}.`, `Student ${res.student?.name} was restored in ${res.academy}.`));
      await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || !authed) return <Loading />;

  const totalPaid = rows.reduce((n, r) => n + (r.paid || 0), 0);

  return (
    <div className="stack">
      <PageHeader title={L("كل الطلاب", "All students")} subtitle={L("طلاب كل الأكاديميات في جدول واحد — تعديل كامل ونسخة احتياطية لكل طالب", "Students from every academy in one table, with full editing and a backup for each")} actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>} />

      <div className="stat-grid">
        <Stat label={L("طلاب", "Students")} value={!hydrated ? "…" : num(rows.length)} hint={L("حسب الفلتر الحالي", "per the current filter")} accent />
        <Stat label={L("إجمالي المدفوع", "Total paid")} value={!hydrated ? "…" : `${moneyLabel(totalPaid)}`} hint={L("من الطلاب المعروضين", "from the students shown")} />
        <Stat label={L("أكاديميات", "Academies")} value={!hydrated ? "…" : num(tenants.length)} hint={L("على المنصة", "on the platform")} />
      </div>

      {msg && <Notice>{msg}</Notice>}
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}

      <Card>
        <div className="row" style={{ gap: ".4rem", marginBottom: ".7rem", flexWrap: "wrap" }}>
          <Input value={typing} onChange={(e) => setTyping(e.target.value)} placeholder={L("دور بالاسم أو الموبايل أو الإيميل…", "Search by name, mobile or email…")} style={{ maxWidth: 300 }} />
          <Select value={tenant} onChange={(e) => setTenant(e.target.value)}>
            <option value="">{L("كل الأكاديميات", "All academies")}</option>
            {tenants.map((t) => <option key={t.id} value={t.id}>{t.name} — {t.slug}</option>)}
          </Select>
        </div>

        {!hydrated ? <Loading text={L("بجيب الطلاب…", "Loading the students…")} /> : rows.length === 0 ? <EmptyState title={L("مفيش طلاب مطابقين", "No matching students")} /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{L("الطالب", "Student")}</th><th>{L("الأكاديمية", "Academy")}</th><th>{L("كورسات", "Courses")}</th><th>{L("مدفوع", "Paid")}</th><th>{L("الحالة", "Status")}</th><th>{L("انضم", "Joined")}</th><th></th></tr></thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id}>
                    <td className="small">
                      <strong>{s.name}</strong>
                      <div className="tiny muted" dir="ltr">{s.phone || s.email || "—"}</div>
                      {!s.hasLogin && <Badge tone="warn">{L("مفيش حساب دخول", "No sign-in account")}</Badge>}
                    </td>
                    <td className="small">{s.academy}<div className="tiny muted" dir="ltr">{s.academySlug}</div></td>
                    <td className="tabular">{s.courses}</td>
                    <td className="tabular">{num(s.paid)}</td>
                    <td><Badge tone={s.status === "active" ? "ok" : s.status === "paused" ? "warn" : "default"}>{s.status === "active" ? L("نشط", "Active") : s.status === "paused" ? L("موقوف", "Paused") : L("سايب", "Left")}</Badge></td>
                    <td className="tiny muted">{s.joinedAt ? arDate(s.joinedAt) : "—"}</td>
                    <td>
                      <div className="row" style={{ gap: ".3rem" }}>
                        <Button size="sm" variant="ghost" onClick={() => { setEdit(s); setPass(""); }}>{L("تعديل", "Edit")}</Button>
                        <Button size="sm" variant="ghost" onClick={() => exportStudent(s.id, s.name)} disabled={busy === "export"}>{L("نسخة", "Backup")}</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <h3 style={{ marginTop: 0 }}>{L("استيراد طالب", "Import a student")}</h3>
        <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
          <Input value={importSlug} onChange={(e) => setImportSlug(e.target.value)} placeholder={L("كود الأكاديمية اللي هيرجع لها", "The academy code to restore into")} style={{ maxWidth: 240 }} />
          <Input value={importPass} onChange={(e) => setImportPass(e.target.value)} placeholder={L("باسورد مؤقت (اختياري)", "Temporary password (optional)")} style={{ maxWidth: 200 }} />
          <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
            {busy === "import" ? L("بيستورد…", "Importing…") : L("اختار ملف الطالب", "Choose the student file")}
            <input type="file" accept="application/json" style={{ display: "none" }} onChange={(e) => importStudent(e.target.files?.[0] || null)} />
          </label>
        </div>
        <p className="tiny muted" style={{ marginBottom: 0 }}>{L("الملف بيرجع الطالب باشتراكاته ومدفوعاته وحضوره ودرجاته وملاحظاته.", "The file restores the student with their enrolments, payments, attendance, marks and notes.")}</p>
      </Card>

      {edit && (
        <Card>
          <h3 style={{ marginTop: 0 }}>{L("تعديل:", "Editing:")} {edit.name}</h3>
          <div className="grid-2">
            <Field label={L("الاسم", "Name")}><Input value={edit.name || ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label={L("الموبايل", "Mobile")}><Input value={edit.phone || ""} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} dir="ltr" /></Field>
            <Field label={L("الإيميل", "Email")}><Input value={edit.email || ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} dir="ltr" /></Field>
            <Field label={L("الصف", "Grade")}><Input value={edit.grade || ""} onChange={(e) => setEdit({ ...edit, grade: e.target.value })} /></Field>
            <Field label={L("الحالة", "Status")}>
              <Select value={edit.status || "active"} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                <option value="active">{L("نشط", "Active")}</option>
                <option value="paused">{L("موقوف", "Paused")}</option>
                <option value="left">{L("سايب", "Left")}</option>
              </Select>
            </Field>
            <Field label={L("باسورد جديد", "New password")} hint={L("سيبه فاضي لو مش عايز تغيّره", "Leave it empty if you don't want to change it")}><Input value={pass} onChange={(e) => setPass(e.target.value)} placeholder={L("٦ حروف على الأقل", "At least 6 characters")} /></Field>
          </div>
          <div className="row" style={{ gap: ".4rem", marginTop: ".5rem" }}>
            <Button onClick={save} disabled={busy === "save"}>{busy === "save" ? L("بيحفظ…", "Saving…") : L("حفظ", "Save")}</Button>
            <Button variant="ghost" onClick={() => { setEdit(null); setPass(""); }}>{L("إلغاء", "Cancel")}</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
