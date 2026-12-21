"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, fieldError } from "@/lib/api";
import { arDateTime, num, THEMES } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Stat } from "@/components/ui";
import { Guard } from "@/components/Guard";

const KINDS = [
  { id: "teacher", label: "مدرس فردي" },
  { id: "centre", label: "سنتر / مركز" },
  { id: "academy", label: "أكاديمية" },
];

export default function SettingsPage() {
  const { ready, authed, denied } = useRequireAuth(["teacher"]);
  const [tenant, setTenant] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [sessionLimit, setSessionLimit] = useState<number>(3);
  const [form, setForm] = useState({ name: "", kind: "teacher", theme: "noor", brandColor: "#0e5c4a", accentColor: "#c8912f" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [formError, setFormError] = useState<any>(null);
  const [revoking, setRevoking] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, s] = await Promise.all([api<any>("/tenant"), api<any>("/sessions")]);
      const tn = t.tenant;
      setTenant(tn || null);
      if (tn) {
        setForm({
          name: tn.name || "",
          kind: tn.kind || "teacher",
          theme: tn.theme || "noor",
          brandColor: tn.brandColor || tn.site?.brandColor || "#0e5c4a",
          accentColor: tn.accentColor || "#c8912f",
        });
      }
      setSessions(s.sessions || []);
      setSessionLimit(s.limit || 3);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setFormError(null);
    setSaving(true);
    try {
      const res = await api<any>("/tenant", {
        method: "PATCH",
        body: {
          name: form.name.trim(),
          kind: form.kind,
          theme: form.theme,
          brandColor: form.brandColor,
          accentColor: form.accentColor,
        },
      });
      if (res.tenant) setTenant(res.tenant);
      setNotice({ tone: "ok", text: "إعدادات الأكاديمية اتحفظت." });
    } catch (err) {
      setFormError(err);
      setNotice({ tone: "error", text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (id: string) => {
    setNotice(null);
    setRevoking(id);
    try {
      await api<any>(`/sessions/${id}/revoke`, { method: "POST", body: {} });
      setNotice({ tone: "ok", text: "الجلسة اتلغت." });
      const s = await api<any>("/sessions");
      setSessions(s.sessions || []);
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setRevoking("");
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel="المدرس">{null}</Guard>;
  }
  if (loading) return <Loading text="بجيب الإعدادات…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;
  if (!tenant) {
    return <EmptyState title="مفيش أكاديمية مرتبطة بالحساب" action={<Link href="/auth/" className="btn btn-primary btn-sm">تسجيل الدخول</Link>}>الإعدادات دي متاحة لحساب مدرس تابع لأكاديمية.</EmptyState>;
  }

  const activeSessions = sessions.filter((s) => !s.revoked).length;

  return (
    <div className="stack">
      <PageHeader
        title="الإعدادات"
        subtitle={`${tenant.name || "أكاديمية"} · ${tenant.slug || ""}.minhaj.app`}
        actions={<Button variant="ghost" onClick={load}>تحديث</Button>}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="stat-grid">
        <Stat label="الباقة" value={<Badge tone="brand">{tenant.plan || "trial"}</Badge>} hint={tenant.status || "trial"} accent />
        <Stat label="حد الطلاب" value={num(tenant.limits?.students ?? 0)} hint="حسب الباقة" />
        <Stat label="حد الكورسات" value={num(tenant.limits?.courses ?? 0)} hint="كورسات منشورة ومسودات" />
        <Stat label="الجلسات النشطة" value={`${num(activeSessions)} / ${num(sessionLimit)}`} hint="أجهزة مسجلة لحسابك" />
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card>
          <h2 className="card-title">بيانات الأكاديمية</h2>
          <p className="card-sub" style={{ marginBottom: ".8rem" }}>الاسم والقوالب والألوان بتتحفظ على السيرفر وتظهر في كل الصفحات.</p>
          <form onSubmit={save} className="stack-sm">
            <Field label="اسم الأكاديمية" error={fieldError(formError, "name")}>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="أكاديمية النور" required />
            </Field>
            <div className="form-grid">
              <Field label="نوع الأكاديمية" error={fieldError(formError, "kind")}>
                <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                  {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                </Select>
              </Field>
              <Field label="القالب" error={fieldError(formError, "theme")}>
                <Select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })}>
                  {THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </Select>
              </Field>
              <Field label="لون الهوية" error={fieldError(formError, "brandColor")}>
                <div className="row">
                  <input type="color" value={form.brandColor} onChange={(e) => setForm({ ...form, brandColor: e.target.value })} style={{ width: 46, height: 38, border: "1px solid var(--line)", borderRadius: 10 }} aria-label="لون الهوية" />
                  <Input value={form.brandColor} onChange={(e) => setForm({ ...form, brandColor: e.target.value })} dir="ltr" style={{ flex: 1 }} />
                </div>
              </Field>
              <Field label="لون التمييز" error={fieldError(formError, "accentColor")}>
                <div className="row">
                  <input type="color" value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} style={{ width: 46, height: 38, border: "1px solid var(--line)", borderRadius: 10 }} aria-label="لون التمييز" />
                  <Input value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} dir="ltr" style={{ flex: 1 }} />
                </div>
              </Field>
            </div>
            <div className="form-actions">
              <Button type="submit" disabled={saving}>{saving ? "بيحفظ…" : "حفظ الإعدادات"}</Button>
              <Link href="/dashboard/builder/" className="btn btn-ghost btn-sm">باني الموقع</Link>
            </div>
          </form>
        </Card>

        <div className="stack">
          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">الأجهزة والجلسات</h2>
              <Badge>{num(activeSessions)} نشطة</Badge>
            </div>
            <p className="small muted" style={{ marginBottom: ".6rem" }}>
              حسابك بيسمح بـ {num(sessionLimit)} جلسات متزامنة. لو دخلت من جهاز زيادة، الأقدم بيخرج تلقائيًا.
            </p>
            {sessions.length === 0 ? (
              <EmptyState title="مفيش جلسات مسجلة">الجلسات هتظهر هنا بعد أول دخول من المتصفح.</EmptyState>
            ) : (
              <div className="table-wrap">
                <table className="table" style={{ minWidth: 420 }}>
                  <thead>
                    <tr><th>التاريخ</th><th>المتصفح</th><th>الحالة</th><th></th></tr>
                  </thead>
                  <tbody>
                    {sessions.map((s) => (
                      <tr key={String(s.id)}>
                        <td className="small">{arDateTime(s.at)}</td>
                        <td className="tiny muted" style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} dir="ltr">{s.ua || "—"}</td>
                        <td><Badge tone={s.revoked ? "default" : "ok"}>{s.revoked ? "متوقفة" : "نشطة"}</Badge></td>
                        <td>
                          {!s.revoked && (
                            <Button size="sm" variant="danger" disabled={revoking === String(s.id)} onClick={() => revoke(String(s.id))}>
                              {revoking === String(s.id) ? "…" : "إنهاء"}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <h2 className="card-title">بيانات ثابتة</h2>
            <dl className="kv" style={{ marginTop: ".6rem" }}>
              <dt>كود الأكاديمية</dt><dd><span className="code-inline">{tenant.slug}</span></dd>
              <dt>الباقة</dt><dd>{tenant.plan || "trial"}</dd>
              <dt>حالة الحساب</dt><dd>{tenant.status || "trial"}</dd>
              <dt>القوالب</dt><dd><Link href="/dashboard/themes/" className="bold" style={{ color: "var(--brand)" }}>إدارة القوالب</Link></dd>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
