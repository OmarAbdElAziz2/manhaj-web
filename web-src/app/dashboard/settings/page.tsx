"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, fieldError } from "@/lib/api";
import { arDateTime, num, THEMES } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Stat } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import { Guard } from "@/components/Guard";
import { siteLabelEn } from "@/lib/site-templates";

const KINDS = [
  { id: "teacher", label: "مدرس فردي", labelEn: "Individual teacher" },
  { id: "centre", label: "سنتر / مركز", labelEn: "Centre" },
  { id: "academy", label: "أكاديمية", labelEn: "Academy" },
];

export default function SettingsPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
      setAllMsg({ tone: "ok", text: locale === "ar" ? `اتلغت ${num(res?.revoked || 0)} جلسة. المستخدم هيدخل من جديد.` : `${num(res?.revoked || 0)} sessions ended. The user will sign in again.` });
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
      setNotice({ tone: "ok", text: L("إعدادات الأكاديمية اتحفظت.", "The academy settings are saved.") });
    } catch (err) {
      setFormError(err);
      setNotice({ tone: "error", text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const pickLogo = (file: File | null) => {
    if (!file) return;
    if (file.size > 300 * 1024) { setBrandMsg(L("اللوجو كبير — اختار صورة أقل من ٣٠٠ كيلوبايت.", "The logo is too large — pick an image under 300 KB.")); return; }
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
      setBrandMsg(L("هوية المنصة اتحفظت وظهرت على موقعك.", "The branding is saved and now shows on your site."));
      await load();
    } catch (e) { setBrandMsg(errorMessage(e)); } finally { setBrandBusy(false); }
  };

  const revoke = async (id: string) => {
    setNotice(null);
    setRevoking(id);
    try {
      await api<any>(`/sessions/${id}/revoke`, { method: "POST", body: {} });
      setNotice({ tone: "ok", text: L("الجلسة اتلغت.", "The session is ended.") });
      const s = await api<any>("/sessions");
      setSessions(s.sessions || []);
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setRevoking("");
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("المدرس", "Teacher")}>{null}</Guard>;
  }
  if (loading) return <Loading text={L("بجيب الإعدادات…", "Loading the settings…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;
  if (!tenant) {
    return <EmptyState title={L("مفيش أكاديمية مرتبطة بالحساب", "No academy is linked to this account")} action={<Link href="/auth/" className="btn btn-primary btn-sm">{L("تسجيل الدخول", "Sign in")}</Link>}>{L("الإعدادات دي متاحة لحساب مدرس تابع لأكاديمية.", "These settings are for a teacher account that belongs to an academy.")}</EmptyState>;
  }

  const activeSessions = sessions.filter((s) => !s.revoked).length;

  return (
    <div className="stack">
      <PageHeader
        title={L("الإعدادات", "Settings")}
        subtitle={`${tenant.name || L("أكاديمية", "Academy")} · ${tenant.slug || ""}.minhaj.app`}
        actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="stat-grid">
        <Stat label={L("الباقة", "Plan")} value={<Badge tone="brand">{tenant.plan || "trial"}</Badge>} hint={tenant.status || "trial"} accent />
        <Stat label={L("حد الطلاب", "Student limit")} value={num(tenant.limits?.students ?? 0)} hint={L("حسب الباقة", "according to the plan")} />
        <Stat label={L("حد الكورسات", "Course limit")} value={num(tenant.limits?.courses ?? 0)} hint={L("كورسات منشورة ومسودات", "published courses and drafts")} />
        <Stat label={L("الجلسات النشطة", "Active sessions")} value={`${num(activeSessions)} / ${num(sessionLimit)}`} hint={L("أجهزة مسجلة لحسابك", "devices signed in to your account")} />
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card>
          <h2 className="card-title">{L("بيانات الأكاديمية", "Academy details")}</h2>
          <p className="card-sub" style={{ marginBottom: ".8rem" }}>{L("الاسم والقوالب والألوان بتتحفظ على السيرفر وتظهر في كل الصفحات.", "The name, the templates and the colours are saved on the server and show on every page.")}</p>
          <form onSubmit={save} className="stack-sm">
            <Field label={L("اسم الأكاديمية", "Academy name")} error={fieldError(formError, "name")}>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={L("أكاديمية النور", "Al-Nour academy")} required />
            </Field>
            <div className="form-grid">
              <Field label={L("نوع الأكاديمية", "Academy type")} error={fieldError(formError, "kind")}>
                <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                  {KINDS.map((k) => <option key={k.id} value={k.id}>{L(k.label, k.labelEn)}</option>)}
                </Select>
              </Field>
              <Field label={L("القالب", "Template")} error={fieldError(formError, "theme")}>
                <Select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })}>
                  {THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </Select>
              </Field>
              <Field label={L("لون الهوية", "Brand colour")} error={fieldError(formError, "brandColor")}>
                <div className="row">
                  <input type="color" value={form.brandColor} onChange={(e) => setForm({ ...form, brandColor: e.target.value })} style={{ width: 46, height: 38, border: "1px solid var(--line)", borderRadius: 10 }} aria-label={L("لون الهوية", "Brand colour")} />
                  <Input value={form.brandColor} onChange={(e) => setForm({ ...form, brandColor: e.target.value })} dir="ltr" style={{ flex: 1 }} />
                </div>
              </Field>
              <Field label={L("لون التمييز", "Accent colour")} error={fieldError(formError, "accentColor")}>
                <div className="row">
                  <input type="color" value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} style={{ width: 46, height: 38, border: "1px solid var(--line)", borderRadius: 10 }} aria-label={L("لون التمييز", "Accent colour")} />
                  <Input value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} dir="ltr" style={{ flex: 1 }} />
                </div>
              </Field>
            </div>
            <Field label={L("سيرفر الحصص المباشرة", "Live classes server")} hint={L("سيبها فاضية لسيرفر منهاج العام (بيفتح من غير تسجيل). لو عندك حساب موديريتور على سيرفر تاني، اكتب اسمه هنا — مثال: meet.jit.si", "Leave it empty for the shared Manhaj server (it opens with no sign-in). If you have a moderator account on another server, write its name here — for example meet.jit.si")} error={fieldError(formError, "meetingDomain")}>
              <Input value={form.meetingDomain} onChange={(e) => setForm({ ...form, meetingDomain: e.target.value })} placeholder="meet.ffmuc.net" dir="ltr" />
            </Field>
            <div className="form-actions">
              <Button type="submit" disabled={saving}>{saving ? L("بيحفظ…", "Saving…") : L("حفظ الإعدادات", "Save the settings")}</Button>
              <Link href="/dashboard/builder/" className="btn btn-ghost btn-sm">{L("باني الموقع", "Site builder")}</Link>
            </div>
          </form>
        </Card>

        <div className="stack">
          <Card>
            <h2 className="card-title">{L("هوية المنصة", "Platform identity")}</h2>
            <p className="card-sub" style={{ marginBottom: ".8rem" }}>{L("اللوجو والاسم والشعار اللي بيظهروا في موقعك وصفحات طلابك.", "The logo, the name and the slogan that show on your site and your students\u2019 pages.")}</p>
            {brandMsg && <Notice>{brandMsg}</Notice>}
            <div className="stack-sm">
              <Field label={L("اللوجو", "Logo")} hint={L("صورة مربعة أو أفقية، أقل من ٣٠٠ كيلوبايت", "a square or wide image, under 300 KB")}>
                <div className="row" style={{ gap: ".5rem", alignItems: "center" }}>
                  {brand.logoUrl ? (
                    <img src={brand.logoUrl} alt={L("اللوجو", "Logo")} style={{ height: 44, width: "auto", borderRadius: 10, border: "1px solid var(--line)" }} />
                  ) : (
                    <span className="logo-mark">{brand.logoText || (form.name || L("م", "M")).charAt(0)}</span>
                  )}
                  <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
                    {L("اختار صورة", "Choose an image")}
                    <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" style={{ display: "none" }} onChange={(e) => pickLogo(e.target.files?.[0] || null)} />
                  </label>
                  {brand.logoUrl && <Button size="sm" variant="ghost" onClick={() => setBrand({ ...brand, logoUrl: "" })}>{L("شيل اللوجو", "Remove the logo")}</Button>}
                </div>
              </Field>
              <Field label={L("حرف/رمز اللوجو", "Logo letter or symbol")} hint={L("بيظهر لو مفيش صورة", "it shows when there is no image")}>
                <Input value={brand.logoText} onChange={(e) => setBrand({ ...brand, logoText: e.target.value.slice(0, 3) })} placeholder={L("م", "M")} />
              </Field>
              <Field label={L("شعار المنصة (جملة قصيرة)", "The slogan (a short line)")}>
                <Input value={brand.tagline} onChange={(e) => setBrand({ ...brand, tagline: e.target.value })} placeholder={L("تعليم يفهمك — شرح مبسّط ومتابعة", "Teaching that gets you — simple explanations and follow-up")} />
              </Field>
              <div className="form-actions">
                <Button onClick={saveBrand} disabled={brandBusy}>{brandBusy ? L("بيحفظ…", "Saving…") : L("حفظ الهوية", "Save the branding")}</Button>
                <Link href="/dashboard/site/" className="btn btn-ghost btn-sm">{L("محرر الموقع", "Site editor")}</Link>
              </div>
            </div>
          </Card>

          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="section-title">{L("الأجهزة والجلسات", "Devices and sessions")}</h2>
              <Badge>{num(activeSessions)} {L("نشطة", "active")}</Badge>
            </div>
            <p className="small muted" style={{ marginBottom: ".6rem" }}>
              {locale === "ar"
                ? `حسابك بيسمح بـ ${num(sessionLimit)} جلسات متزامنة. لو دخلت من جهاز زيادة، الأقدم بيخرج تلقائيًا.`
                : `Your account allows ${num(sessionLimit)} sessions at the same time. If you sign in from one more device, the oldest signs out automatically.`}
            </p>
            {sessions.length === 0 ? (
              <EmptyState title={L("مفيش جلسات مسجلة", "No sessions recorded")}>{L("الجلسات هتظهر هنا بعد أول دخول من المتصفح.", "Sessions show here after the first sign-in from a browser.")}</EmptyState>
            ) : (
              <div className="table-wrap">
                <table className="table" style={{ minWidth: 420 }}>
                  <thead>
                    <tr><th>{L("التاريخ", "Date")}</th><th>{L("المتصفح", "Browser")}</th><th>{L("الحالة", "Status")}</th><th></th></tr>
                  </thead>
                  <tbody>
                    {sessions.map((s) => (
                      <tr key={String(s.id)}>
                        <td className="small">{arDateTime(s.at)}</td>
                        <td className="tiny muted" style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} dir="ltr">{s.ua || "—"}</td>
                        <td><Badge tone={s.revoked ? "default" : "ok"}>{s.revoked ? L("متوقفة", "Ended") : L("نشطة", "Active")}</Badge></td>
                        <td>
                          {!s.revoked && (
                            <Button size="sm" variant="danger" disabled={revoking === String(s.id)} onClick={() => revoke(String(s.id))}>
                              {revoking === String(s.id) ? "…" : L("إنهاء", "End")}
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
            <h2 className="section-title">{L("إنهاء جلسات مستخدم", "End a user\u2019s sessions")}</h2>
            <p className="small muted" style={{ marginBottom: ".6rem" }}>
              {locale === "ar"
                ? "لو جهاز طالب ضاع أو حسابه اتسرّب، اختاره هنا وأنهِ كل جلساته النشطة. الخروج العادي بيلغي الجلسة الحالية بس؛ الزرار ده بيلغي كل الأجهزة مرة واحدة، ومش رجوع فيه."
                : "If a student's device is lost or their account leaks, pick them here and end all their active sessions. An ordinary sign-out only ends the current session; this button ends every device at once, and it cannot be undone."}
            </p>
            <div className="row" style={{ gap: ".5rem", flexWrap: "wrap", alignItems: "flex-end" }}>
              <Field label={L("المستخدم", "User")}>
                <Select value={targetUser} onChange={(e) => { setTargetUser(e.target.value); setConfirmAll(false); setAllMsg(null); }}>
                  <option value="">{L("اختار طالب…", "Pick a student…")}</option>
                  {students.map((st) => (
                    <option key={String(st._id)} value={String(st.userId || st.id || st._id)}>{st.name}</option>
                  ))}
                </Select>
              </Field>
              {!confirmAll ? (
                <Button variant="danger" disabled={!targetUser} onClick={() => { setConfirmAll(true); setAllMsg(null); }}>
                  {L("أنهِ كل الجلسات", "End all the sessions")}
                </Button>
              ) : (
                <div className="row" style={{ gap: ".5rem" }}>
                  <span className="small" style={{ color: "#8c2b2b" }}>
                    {L("متأكد؟ كل أجهزة", "Are you sure? Every device of")} {students.find((x) => String(x.userId || x._id) === targetUser)?.name || L("المستخدم", "this user")} {L("هتخرج.", "will be signed out.")}
                  </span>
                  <Button variant="danger" disabled={allBusy} onClick={revokeAll}>
                    {allBusy ? "…" : L("أيوه، أنهِ الكل", "Yes, end them all")}
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirmAll(false)}>{L("إلغاء", "Cancel")}</Button>
                </div>
              )}
            </div>
            {allMsg && <Notice tone={allMsg.tone}>{allMsg.text}</Notice>}
          </Card>

          <Card>
            <h2 className="card-title">{L("بيانات ثابتة", "Fixed details")}</h2>
            <dl className="kv" style={{ marginTop: ".6rem" }}>
              <dt>{L("كود الأكاديمية", "Academy code")}</dt><dd><span className="code-inline">{tenant.slug}</span></dd>
              <dt>{L("الباقة", "Plan")}</dt><dd>{tenant.plan || "trial"}</dd>
              <dt>{L("حالة الحساب", "Account status")}</dt><dd>{tenant.status || "trial"}</dd>
              <dt>{L("القوالب", "Templates")}</dt><dd><Link href="/dashboard/themes/" className="bold" style={{ color: "var(--brand)" }}>{L("إدارة القوالب", "Manage the templates")}</Link></dd>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
