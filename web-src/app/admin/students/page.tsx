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

export default function AdminStudentsPage() {
  const { ready, authed } = useRequireAuth(["platform_admin"]);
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
      setMsg("بيانات الطالب اتحدثت."); setEdit(null); setPass(""); await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const exportStudent = async (id: string, name: string) => {
    setBusy("export");
    try {
      const res = await api<Any>(`/admin/students/export/${id}`);
      download(`manhaj-student-${name || id}.json`, res.backup);
      setMsg("نسخة الطالب اتنزلت.");
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const importStudent = async (file: File | null) => {
    if (!file) return;
    setBusy("import"); setMsg("");
    try {
      const backup = JSON.parse(await file.text());
      const res = await api<Any>("/admin/import/student", { method: "POST", body: { backup, tenantSlug: importSlug, password: importPass || undefined } });
      setMsg(`الطالب ${res.student?.name} اترجع في ${res.academy}.`);
      await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || !authed) return <Loading />;

  const totalPaid = rows.reduce((n, r) => n + (r.paid || 0), 0);

  return (
    <div className="stack">
      <PageHeader title="كل الطلاب" subtitle="طلاب كل الأكاديميات في جدول واحد — تعديل كامل ونسخة احتياطية لكل طالب" actions={<Button variant="ghost" onClick={load}>تحديث</Button>} />

      <div className="stat-grid">
        <Stat label="طلاب" value={!hydrated ? "…" : num(rows.length)} hint="حسب الفلتر الحالي" accent />
        <Stat label="إجمالي المدفوع" value={!hydrated ? "…" : `${moneyLabel(totalPaid)}م`} hint="من الطلاب المعروضين" />
        <Stat label="أكاديميات" value={!hydrated ? "…" : num(tenants.length)} hint="على المنصة" />
      </div>

      {msg && <Notice>{msg}</Notice>}
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}

      <Card>
        <div className="row" style={{ gap: ".4rem", marginBottom: ".7rem", flexWrap: "wrap" }}>
          <Input value={typing} onChange={(e) => setTyping(e.target.value)} placeholder="دور بالاسم أو الموبايل أو الإيميل…" style={{ maxWidth: 300 }} />
          <Select value={tenant} onChange={(e) => setTenant(e.target.value)}>
            <option value="">كل الأكاديميات</option>
            {tenants.map((t) => <option key={t.id} value={t.id}>{t.name} — {t.slug}</option>)}
          </Select>
        </div>

        {!hydrated ? <Loading text="بجيب الطلاب…" /> : rows.length === 0 ? <EmptyState title="مفيش طلاب مطابقين" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>الطالب</th><th>الأكاديمية</th><th>كورسات</th><th>مدفوع</th><th>الحالة</th><th>انضم</th><th></th></tr></thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id}>
                    <td className="small">
                      <strong>{s.name}</strong>
                      <div className="tiny muted" dir="ltr">{s.phone || s.email || "—"}</div>
                      {!s.hasLogin && <Badge tone="warn">مفيش حساب دخول</Badge>}
                    </td>
                    <td className="small">{s.academy}<div className="tiny muted" dir="ltr">{s.academySlug}</div></td>
                    <td className="tabular">{s.courses}</td>
                    <td className="tabular">{num(s.paid)}</td>
                    <td><Badge tone={s.status === "active" ? "ok" : s.status === "paused" ? "warn" : "default"}>{s.status === "active" ? "نشط" : s.status === "paused" ? "موقوف" : "سايب"}</Badge></td>
                    <td className="tiny muted">{s.joinedAt ? arDate(s.joinedAt) : "—"}</td>
                    <td>
                      <div className="row" style={{ gap: ".3rem" }}>
                        <Button size="sm" variant="ghost" onClick={() => { setEdit(s); setPass(""); }}>تعديل</Button>
                        <Button size="sm" variant="ghost" onClick={() => exportStudent(s.id, s.name)} disabled={busy === "export"}>نسخة</Button>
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
        <h3 style={{ marginTop: 0 }}>استيراد طالب</h3>
        <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
          <Input value={importSlug} onChange={(e) => setImportSlug(e.target.value)} placeholder="كود الأكاديمية اللي هيرجع لها" style={{ maxWidth: 240 }} />
          <Input value={importPass} onChange={(e) => setImportPass(e.target.value)} placeholder="باسورد مؤقت (اختياري)" style={{ maxWidth: 200 }} />
          <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
            {busy === "import" ? "بيستورد…" : "اختار ملف الطالب"}
            <input type="file" accept="application/json" style={{ display: "none" }} onChange={(e) => importStudent(e.target.files?.[0] || null)} />
          </label>
        </div>
        <p className="tiny muted" style={{ marginBottom: 0 }}>الملف بيرجع الطالب باشتراكاته ومدفوعاته وحضوره ودرجاته وملاحظاته.</p>
      </Card>

      {edit && (
        <Card>
          <h3 style={{ marginTop: 0 }}>تعديل: {edit.name}</h3>
          <div className="grid-2">
            <Field label="الاسم"><Input value={edit.name || ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="الموبايل"><Input value={edit.phone || ""} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} dir="ltr" /></Field>
            <Field label="الإيميل"><Input value={edit.email || ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} dir="ltr" /></Field>
            <Field label="الصف"><Input value={edit.grade || ""} onChange={(e) => setEdit({ ...edit, grade: e.target.value })} /></Field>
            <Field label="الحالة">
              <Select value={edit.status || "active"} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                <option value="active">نشط</option>
                <option value="paused">موقوف</option>
                <option value="left">سايب</option>
              </Select>
            </Field>
            <Field label="باسورد جديد" hint="سيبه فاضي لو مش عايز تغيّره"><Input value={pass} onChange={(e) => setPass(e.target.value)} placeholder="٦ حروف على الأقل" /></Field>
          </div>
          <div className="row" style={{ gap: ".4rem", marginTop: ".5rem" }}>
            <Button onClick={save} disabled={busy === "save"}>{busy === "save" ? "بيحفظ…" : "حفظ"}</Button>
            <Button variant="ghost" onClick={() => { setEdit(null); setPass(""); }}>إلغاء</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
