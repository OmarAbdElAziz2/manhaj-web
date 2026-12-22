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
  const [form, setForm] = useState({ name: "", kind: "teacher", theme: "noor", brandColor: "#0e5c4a", accentColor: "#c8912f", meetingDomain: "" });
  const [brand, setBrand] = useState({ logoText: "", logoUrl: "", tagline: "", bio: "" });
  const [brandBusy, setBrandBusy] = useState(false);
  const [brandMsg, setBrandMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [formError, setFormError] = useState<any>(null);
  const [revoking, setRevoking] = useState("");
  const [students, setStudents] = useState<any[]>([]);
  const [targetUser, setTargetUser] = useState("");
  const [confirmAll, setConfirmAll] = useState(false);
  const [allBusy, setAllBusy] = useState(false);
  const [allMsg, setAllMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const revokeAll = async () => {
    if (!targetUser) return;
    setAllBusy(true);
    setAllMsg(null);
    try {
      const res = await api<any>("/sessions/revoke-all", { method: "POST", body: { userId: targetUser } });
      setAllMsg({ tone: "ok", text: `اتلغت ${num(res?.revoked || 0)} جلسة. المستخدم هيدخل من جديد.` });
      setConfirmAll(false);
      setTargetUser("");
      await load();
    } catch (e) {
      setAllMsg({ tone: "error", text: errorMessage(e) });
    } finally {
      setAllBusy(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, s, st] = await Promise.all([api<any>("/tenant"), api<any>("/sessions"), api<any>("/students?per=100").catch(() => ({ students: [] }))]);
      setStudents((st as any)?.students || []);
      const tn = t.tenant;
      setTenant(tn || null);
      const siteCfg = (tn as any)?.site || {};
      setBrand({
        logoText: siteCfg.logoText || "",
        logoUrl: siteCfg.logoUrl || "",
        tagline: siteCfg.seo?.description || "",
        bio: (tn as any)?.bio || "",
      });
      if (tn) {
        setForm({
          name: tn.name || "",
          kind: tn.kind || "teacher",
          theme: tn.theme || "noor",
          brandColor: tn.brandColor || tn.site?.brandColor || "#0e5c4a",
          accentColor: tn.accentColor || "#c8912f",
          meetingDomain: tn.meetingDomain || "",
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
          meetingDomain: form.meetingDomain.trim(),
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

  const pickLogo = (file: File | null) => {
    if (!file) return;
    if (file.size > 300 * 1024) { setBrandMsg("اللوجو كبير — اختار صورة أقل من ٣٠٠ كيلوبايت."); return; }
    const reader = new FileReader();
    reader.onload = () => setBrand((b) => ({ ...b, logoUrl: String(reader.result || "") }));
    reader.readAsDataURL(file);
  };

  const saveBrand = async () => {
    setBrandBusy(true); setBrandMsg("");
    try {
      await api("/site", { method: "PATCH", body: {
        logoText: brand.logoText, logoUrl: brand.logoUrl,
        brandColor: form.brandColor, accentColor: form.accentColor,
        seo: { description: brand.tagline },
      }});
      await api("/tenant", { method: "PATCH", body: { name: form.name.trim(), brandColor: form.brandColor, accentColor: form.accentColor } });
      try { await api("/site/publish", { method: "POST", body: {} }); } catch {}
      setBrandMsg("هوية المنصة اتحفظت وظهرت على موقعك.");
      await load();
    } catch (e) { setBrandMsg(errorMessage(e)); } finally { setBrandBusy(false); }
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
            <Field label="سيرفر الحصص المباشرة" hint="سيبها فاضية لسيرفر منهاج العام (بيفتح من غير تسجيل). لو عندك حساب موديريتور على سيرفر تاني، اكتب اسمه هنا — مثال: meet.jit.si" error={fieldError(formError, "meetingDomain")}>
              <Input value={form.meetingDomain} onChange={(e) => setForm({ ...form, meetingDomain: e.target.value })} placeholder="meet.ffmuc.net" dir="ltr" />
            </Field>
            <div className="form-actions">
              <Button type="submit" disabled={saving}>{saving ? "بيحفظ…" : "حفظ الإعدادات"}</Button>
              <Link href="/dashboard/builder/" className="btn btn-ghost btn-sm">باني الموقع</Link>
            </div>
          </form>
        </Card>

        <div className="stack">
          <Card>
            <h2 className="card-title">هوية المنصة</h2>
            <p className="card-sub" style={{ marginBottom: ".8rem" }}>اللوجو والاسم والشعار اللي بيظهروا في موقعك وصفحات طلابك.</p>
            {brandMsg && <Notice>{brandMsg}</Notice>}
            <div className="stack-sm">
              <Field label="اللوجو" hint="صورة مربعة أو أفقية، أقل من ٣٠٠ كيلوبايت">
                <div className="row" style={{ gap: ".5rem", alignItems: "center" }}>
                  {brand.logoUrl ? (
                    <img src={brand.logoUrl} alt="اللوجو" style={{ height: 44, width: "auto", borderRadius: 10, border: "1px solid var(--line)" }} />
                  ) : (
                    <span className="logo-mark">{brand.logoText || (form.name || "م").charAt(0)}</span>
                  )}
                  <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
                    اختار صورة
                    <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" style={{ display: "none" }} onChange={(e) => pickLogo(e.target.files?.[0] || null)} />
                  </label>
                  {brand.logoUrl && <Button size="sm" variant="ghost" onClick={() => setBrand({ ...brand, logoUrl: "" })}>شيل اللوجو</Button>}
                </div>
              </Field>
              <Field label="حرف/رمز اللوجو" hint="بيظهر لو مفيش صورة">
                <Input value={brand.logoText} onChange={(e) => setBrand({ ...brand, logoText: e.target.value.slice(0, 3) })} placeholder="م" />
              </Field>
              <Field label="شعار المنصة (جملة قصيرة)">
                <Input value={brand.tagline} onChange={(e) => setBrand({ ...brand, tagline: e.target.value })} placeholder="تعليم يفهمك — شرح مبسّط ومتابعة" />
              </Field>
              <div className="form-actions">
                <Button onClick={saveBrand} disabled={brandBusy}>{brandBusy ? "بيحفظ…" : "حفظ الهوية"}</Button>
                <Link href="/dashboard/site/" className="btn btn-ghost btn-sm">محرر الموقع</Link>
              </div>
            </div>
          </Card>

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
            <h2 className="section-title">إنهاء جلسات مستخدم</h2>
            <p className="small muted" style={{ marginBottom: ".6rem" }}>
              لو جهاز طالب ضاع أو حسابه اتسرّب، اختاره هنا وأنهِ كل جلساته النشطة. الخروج العادي بيلغي الجلسة الحالية بس؛
              الزرار ده بيلغي كل الأجهزة مرة واحدة، ومش رجوع فيه.
            </p>
            <div className="row" style={{ gap: ".5rem", flexWrap: "wrap", alignItems: "flex-end" }}>
              <Field label="المستخدم">
                <Select value={targetUser} onChange={(e) => { setTargetUser(e.target.value); setConfirmAll(false); setAllMsg(null); }}>
                  <option value="">اختار طالب…</option>
                  {students.filter((st) => st.userId).map((st) => (
                    <option key={String(st._id)} value={String(st.userId)}>{st.name}</option>
                  ))}
                </Select>
              </Field>
              {!confirmAll ? (
                <Button variant="danger" disabled={!targetUser} onClick={() => { setConfirmAll(true); setAllMsg(null); }}>
                  أنهِ كل الجلسات
                </Button>
              ) : (
                <div className="row" style={{ gap: ".5rem" }}>
                  <span className="small" style={{ color: "#8c2b2b" }}>
                    متأكد؟ كل أجهزة {students.find((x) => String(x.userId || x._id) === targetUser)?.name || "المستخدم"} هتخرج.
                  </span>
                  <Button variant="danger" disabled={allBusy} onClick={revokeAll}>
                    {allBusy ? "…" : "أيوه، أنهِ الكل"}
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirmAll(false)}>إلغاء</Button>
                </div>
              )}
            </div>
            {allMsg && <Notice tone={allMsg.tone}>{allMsg.text}</Notice>}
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
