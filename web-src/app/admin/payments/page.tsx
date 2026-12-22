"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { Guard } from "@/components/Guard";
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select } from "@/components/ui";

type Any = any;

const PROVIDERS = [
  { id: "mock", label: "وضع تجريبي داخلي (mock)" },
  { id: "paymob", label: "Paymob / Accept" },
];

export default function PaymentSettingsPage() {
  const { ready, authed, denied } = useRequireAuth(["platform_admin"]);
  const [data, setData] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [form, setForm] = useState({
    provider: "mock", mode: "test", iframeId: "",
    apiKey: "", hmacSecret: "",
    intDefault: "", intCourse: "", intPlan: "", intTool: "", intWallet: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<Any>("/admin/payments/settings");
      const s = res.settings || {};
      setData(s);
      setForm({
        provider: s.provider || "mock",
        mode: s.mode || "test",
        iframeId: s.iframeId || "",
        apiKey: "", hmacSecret: "",
        intDefault: s.integrationIds?.default || "",
        intCourse: s.integrationIds?.course || "",
        intPlan: s.integrationIds?.plan || "",
        intTool: s.integrationIds?.tool || "",
        intWallet: s.integrationIds?.wallet_topup || "",
      });
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const body: Any = {
        provider: form.provider,
        mode: form.mode,
        iframeId: form.iframeId.trim(),
        integrationIds: {
          default: form.intDefault.trim(), course: form.intCourse.trim(),
          plan: form.intPlan.trim(), tool: form.intTool.trim(), wallet_topup: form.intWallet.trim(),
        },
      };
      if (form.apiKey.trim()) body.apiKey = form.apiKey.trim();
      if (form.hmacSecret.trim()) body.hmacSecret = form.hmacSecret.trim();
      const res = await api<Any>("/admin/payments/settings", { method: "PATCH", body });
      setData(res.settings || null);
      setForm((f) => ({ ...f, apiKey: "", hmacSecret: "" }));
      setNotice({ tone: "ok", text: "إعدادات الدفع اتحفظت." });
    } catch (err: any) {
      setNotice({ tone: "error", text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  if (!ready || !authed || denied) return <Guard ready={ready} authed={authed} denied={denied} roleLabel="إدارة المنصة">{null}</Guard>;
  if (loading) return <Loading text="بجيب إعدادات الدفع…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const connected = data?.status === "connected";

  return (
    <div className="stack">
      <PageHeader
        title="إعدادات الدفع"
        subtitle="المزوّد والوضع والمفاتيح — المفاتيح بتتخزن مشفّرة ومايتم عرضها تاني."
        actions={<Button variant="ghost" onClick={load}>تحديث</Button>}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <Card>
        <div className="row-between" style={{ marginBottom: ".8rem" }}>
          <div>
            <h2 className="card-title">حالة الاتصال</h2>
            <p className="card-sub">الحالة دي بتتحسب من المفاتيح المحفوظة فعلًا.</p>
          </div>
          <Badge tone={connected ? "ok" : "warn"}>{connected ? "متصل" : "مش متصل"}</Badge>
        </div>
        <div className="row" style={{ gap: ".5rem", flexWrap: "wrap" }}>
          <Badge>{data?.modeLabel || (data?.mode === "live" ? "وضع حقيقي" : "وضع تجريبي")}</Badge>
          <Badge tone="brand">{PROVIDERS.find((p) => p.id === data?.provider)?.label || data?.provider}</Badge>
          <Badge>{data?.hasApiKey ? `API key: ${data?.apiKeyMask}` : "مفيش API key"}</Badge>
          <Badge>{data?.hasHmac ? `HMAC: ${data?.hmacMask}` : "مفيش HMAC"}</Badge>
        </div>
      </Card>

      <Card>
        <h2 className="card-title">المزوّد والمفاتيح</h2>
        <p className="card-sub" style={{ marginBottom: ".8rem" }}>
          اللي مطلوب من صاحب حساب Paymob: API key + Integration IDs + iframe ID + HMAC secret. سيب أي حقل فاضي ومتغيّرش اللي محفوظ.
        </p>
        <form onSubmit={save} className="stack-sm">
          <div className="form-grid">
            <Field label="المزوّد">
              <Select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}>
                {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </Select>
            </Field>
            <Field label="الوضع" hint="test = تجريبي، live = فلوس حقيقية">
              <Select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                <option value="test">تجريبي (test)</option>
                <option value="live">حقيقي (live)</option>
              </Select>
            </Field>
            <Field label="API key">
              <Input value={form.apiKey} onChange={(e) => setForm({ ...form, apiKey: e.target.value })} placeholder={data?.hasApiKey ? "محفوظ — اكتب واحد جديد لو عايز تغيّره" : "اكتب API key"} dir="ltr" />
            </Field>
            <Field label="HMAC secret">
              <Input value={form.hmacSecret} onChange={(e) => setForm({ ...form, hmacSecret: e.target.value })} placeholder={data?.hasHmac ? "محفوظ — اكتب واحد جديد لو عايز تغيّره" : "اكتب HMAC secret"} dir="ltr" />
            </Field>
            <Field label="iframe ID">
              <Input value={form.iframeId} onChange={(e) => setForm({ ...form, iframeId: e.target.value })} placeholder="123456" dir="ltr" />
            </Field>
          </div>
          <div className="form-grid">
            <Field label="Integration ID — افتراضي">
              <Input value={form.intDefault} onChange={(e) => setForm({ ...form, intDefault: e.target.value })} dir="ltr" />
            </Field>
            <Field label="Integration ID — كورس">
              <Input value={form.intCourse} onChange={(e) => setForm({ ...form, intCourse: e.target.value })} dir="ltr" />
            </Field>
            <Field label="Integration ID — باقة">
              <Input value={form.intPlan} onChange={(e) => setForm({ ...form, intPlan: e.target.value })} dir="ltr" />
            </Field>
            <Field label="Integration ID — أداة">
              <Input value={form.intTool} onChange={(e) => setForm({ ...form, intTool: e.target.value })} dir="ltr" />
            </Field>
            <Field label="Integration ID — شحن محفظة">
              <Input value={form.intWallet} onChange={(e) => setForm({ ...form, intWallet: e.target.value })} dir="ltr" />
            </Field>
          </div>
          <div className="form-actions">
            <Button type="submit" disabled={saving}>{saving ? "بيحفظ…" : "حفظ الإعدادات"}</Button>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="card-title">إزاي بيشتغل</h2>
        <ul className="small muted" style={{ paddingInlineStart: "1.1rem", lineHeight: 1.9 }}>
          <li>كل عملية دفع بتتسجل في payment_intents بمفتاح idempotency — نفس العملية مرتين مايتعملش خصم مرتين.</li>
          <li>الـwebhook بيتحقق من التوقيع (HMAC) قبل أي تغيير، والحدث المكرر بيتسجل ويتجاهل.</li>
          <li>الحالات: pending / authorized / paid / failed / refunded / expired / canceled.</li>
          <li>في الوضع التجريبي كل حاجة بتشتغل بمزوّد mock من غير أي مفاتيح حقيقية.</li>
        </ul>
      </Card>
    </div>
  );
}
