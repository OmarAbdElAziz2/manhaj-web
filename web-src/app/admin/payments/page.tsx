"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { Guard } from "@/components/Guard";
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;

const PROVIDERS = [
  { id: "mock", ar: "وضع تجريبي داخلي (mock)", en: "Internal test mode (mock)" },
  { id: "paymob", label: "Paymob / Accept" },
];

export default function PaymentSettingsPage() {
  const { ready, authed, denied } = useRequireAuth(["platform_admin"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
      setNotice({ tone: "ok", text: L("إعدادات الدفع اتحفظت.", "Payment settings saved.") });
    } catch (err: any) {
      setNotice({ tone: "error", text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  if (!ready || !authed || denied) return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("إدارة المنصة", "Platform admin")}>{null}</Guard>;
  if (loading) return <Loading text={L("بجيب إعدادات الدفع…", "Loading the payment settings…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const connected = data?.status === "connected";

  return (
    <div className="stack">
      <PageHeader
        title={L("إعدادات الدفع", "Payment settings")}
        subtitle={L("المزوّد والوضع والمفاتيح — المفاتيح بتتخزن مشفّرة ومايتم عرضها تاني.", "Provider, mode and keys. Keys are stored encrypted and never shown again.")}
        actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <Card>
        <div className="row-between" style={{ marginBottom: ".8rem" }}>
          <div>
            <h2 className="card-title">{L("حالة الاتصال", "Connection status")}</h2>
            <p className="card-sub">{L("الحالة دي بتتحسب من المفاتيح المحفوظة فعلًا.", "This status is worked out from the keys actually stored.")}</p>
          </div>
          <Badge tone={connected ? "ok" : "warn"}>{connected ? L("متصل", "Connected") : L("مش متصل", "Not connected")}</Badge>
        </div>
        <div className="row" style={{ gap: ".5rem", flexWrap: "wrap" }}>
          <Badge>{L(data?.modeLabel || "", data?.modeLabelEn || "") || (data?.mode === "live" ? L("وضع حقيقي", "Live mode") : L("وضع تجريبي", "Test mode"))}</Badge>
          <Badge tone="brand">{PROVIDERS.find((p) => p.id === data?.provider)?.label || data?.provider}</Badge>
          <Badge>{data?.hasApiKey ? `API key: ${data?.apiKeyMask}` : L("مفيش API key", "No API key")}</Badge>
          <Badge>{data?.hasHmac ? `HMAC: ${data?.hmacMask}` : L("مفيش HMAC", "No HMAC")}</Badge>
        </div>
      </Card>

      <Card>
        <h2 className="card-title">{L("المزوّد والمفاتيح", "Provider and keys")}</h2>
        <p className="card-sub" style={{ marginBottom: ".8rem" }}>
          {L("اللي مطلوب من صاحب حساب Paymob: API key + Integration IDs + iframe ID + HMAC secret. سيب أي حقل فاضي ومتغيّرش اللي محفوظ.", "What the Paymob account owner needs: API key, Integration IDs, iframe ID and HMAC secret. Leave a field empty and the stored value stays as it is.")}
        </p>
        <form onSubmit={save} className="stack-sm">
          <div className="form-grid">
            <Field label={L("المزوّد", "Provider")}>
              <Select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}>
                {PROVIDERS.map((p: any) => <option key={p.id} value={p.id}>{p.ar ? L(p.ar, p.en) : p.label}</option>)}
              </Select>
            </Field>
            <Field label={L("الوضع", "Mode")} hint={L("test = تجريبي، live = فلوس حقيقية", "test = sandbox, live = real money")}>
              <Select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                <option value="test">{L("تجريبي (test)", "Test")}</option>
                <option value="live">{L("حقيقي (live)", "Live")}</option>
              </Select>
            </Field>
            <Field label="API key">
              <Input value={form.apiKey} onChange={(e) => setForm({ ...form, apiKey: e.target.value })} placeholder={data?.hasApiKey ? L("محفوظ — اكتب واحد جديد لو عايز تغيّره", "Stored — type a new one to change it") : L("اكتب API key", "Type the API key")} dir="ltr" />
            </Field>
            <Field label="HMAC secret">
              <Input value={form.hmacSecret} onChange={(e) => setForm({ ...form, hmacSecret: e.target.value })} placeholder={data?.hasHmac ? L("محفوظ — اكتب واحد جديد لو عايز تغيّره", "Stored — type a new one to change it") : L("اكتب HMAC secret", "Type the HMAC secret")} dir="ltr" />
            </Field>
            <Field label="iframe ID">
              <Input value={form.iframeId} onChange={(e) => setForm({ ...form, iframeId: e.target.value })} placeholder="123456" dir="ltr" />
            </Field>
          </div>
          <div className="form-grid">
            <Field label={L("Integration ID — افتراضي", "Integration ID: default")}>
              <Input value={form.intDefault} onChange={(e) => setForm({ ...form, intDefault: e.target.value })} dir="ltr" />
            </Field>
            <Field label={L("Integration ID — كورس", "Integration ID: course")}>
              <Input value={form.intCourse} onChange={(e) => setForm({ ...form, intCourse: e.target.value })} dir="ltr" />
            </Field>
            <Field label={L("Integration ID — باقة", "Integration ID: plan")}>
              <Input value={form.intPlan} onChange={(e) => setForm({ ...form, intPlan: e.target.value })} dir="ltr" />
            </Field>
            <Field label={L("Integration ID — أداة", "Integration ID: tool")}>
              <Input value={form.intTool} onChange={(e) => setForm({ ...form, intTool: e.target.value })} dir="ltr" />
            </Field>
            <Field label={L("Integration ID — شحن محفظة", "Integration ID: wallet top-up")}>
              <Input value={form.intWallet} onChange={(e) => setForm({ ...form, intWallet: e.target.value })} dir="ltr" />
            </Field>
          </div>
          <div className="form-actions">
            <Button type="submit" disabled={saving}>{saving ? L("بيحفظ…", "Saving…") : L("حفظ الإعدادات", "Save the settings")}</Button>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="card-title">{L("إزاي بيشتغل", "How it works")}</h2>
        <ul className="small muted" style={{ paddingInlineStart: "1.1rem", lineHeight: 1.9 }}>
          <li>{L("كل عملية دفع بتتسجل في payment_intents بمفتاح idempotency — نفس العملية مرتين مايتعملش خصم مرتين.", "Every payment is recorded in payment_intents with an idempotency key, so the same payment twice is never charged twice.")}</li>
          <li>{L("الـwebhook بيتحقق من التوقيع (HMAC) قبل أي تغيير، والحدث المكرر بيتسجل ويتجاهل.", "The webhook checks the signature (HMAC) before any change, and a repeated event is recorded and ignored.")}</li>
          <li>{L("الحالات:", "States:")} pending / authorized / paid / failed / refunded / expired / canceled.</li>
          <li>{L("في الوضع التجريبي كل حاجة بتشتغل بمزوّد mock من غير أي مفاتيح حقيقية.", "In test mode everything runs on a mock provider with no real keys.")}</li>
        </ul>
      </Card>
    </div>
  );
}
