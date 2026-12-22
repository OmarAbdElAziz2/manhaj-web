"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, PageHeader } from "@/components/ui";
import { moneyLabel } from "@/lib/format";
import { useT } from "@/lib/i18n/provider";

type Any = any;

export default function AdminPlansPage() {
  const { ready, authed, denied } = useRequireAuth(["platform_admin"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [plans, setPlans] = useState<Any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [saving, setSaving] = useState("");
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<Any>("/admin/plans");
      setPlans(res.plans || []);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);

  const patch = async (slug: string, body: Any) => {
    setSaving(slug); setNotice(null);
    try {
      await api(`/admin/plans/${slug}`, { method: "PATCH", body });
      setNotice({ tone: "ok", text: L(`اتحفظ — ${body.available !== undefined ? "حالة العرض اتغيرت" : "الأسعار اتحدثت"} وظهرت على صفحة الباقات.`, `Saved — ${body.available !== undefined ? "the visibility changed" : "the prices were updated"} and it shows on the plans page.`) });
      await load();
    } catch (e: any) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setSaving("");
    }
  };

  const edit = (p: Any, field: string, value: string) => {
    setPlans((rows) => rows.map((r) => (r.slug === p.slug ? { ...r, [field]: value } : r)));
  };

  if (!ready || loading) return <Loading />;
  if (denied) return <ErrorBox message={L("الصفحة دي للسوبر أدمن بس.", "This page is for the platform admin only.")} />;

  return (
    <div className="stack">
      <PageHeader title={L("الباقات والأسعار", "Plans and prices")} subtitle={L("الأسعار اللي الطلاب والمدرسين بيشوفوها — التعديل هنا بيظهر على الموقع فورًا.", "The prices students and teachers see. A change here appears on the site immediately.")} />
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="grid-2">
        {plans.map((p) => (
          <Card key={p.slug}>
            <div className="row-between">
              <div>
                <h2 className="card-title" style={{ margin: 0 }}>{L(p.name, p.nameEn || p.name)}</h2>
                <div className="tiny muted">{p.slug}</div>
              </div>
              <Badge tone={p.available ? "ok" : "warn"}>{p.available ? L("معروضة", "Shown") : L("مخفية", "Hidden")}</Badge>
            </div>

            <div className="stack-sm" style={{ marginTop: ".7rem" }}>
              <Field label={L("الاسم", "Name")}>
                <Input value={p.name || ""} onChange={(e) => edit(p, "name", e.target.value)} />
              </Field>
              <Field label={L("الوصف المختصر", "Short description")}>
                <Input value={p.tagline || ""} onChange={(e) => edit(p, "tagline", e.target.value)} />
              </Field>
              <div className="grid-2">
                <Field label={L("السعر الشهري (ج.م)", "Monthly price (EGP)")}>
                  <Input dir="ltr" type="number" min={p.isDefault ? 0 : 1} step={1} value={p.priceMonthly ?? 0} onChange={(e) => edit(p, "priceMonthly", e.target.value)} />
                </Field>
                <Field label={L("السعر السنوي (ج.م)", "Yearly price (EGP)")}>
                  <Input dir="ltr" type="number" min={p.isDefault ? 0 : 1} step={1} value={p.priceYearly ?? 0} onChange={(e) => edit(p, "priceYearly", e.target.value)} />
                </Field>
              </div>
              <div className="tiny muted">
                {L("المعروض حاليًا:", "Currently shown:")} {L("شهري", "monthly")} {moneyLabel(p.priceMonthly || 0)} · {L("سنوي", "yearly")} {moneyLabel(p.priceYearly || 0)}
              </div>
              <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
                <Button
                  size="sm"
                  onClick={() => patch(p.slug, {
                    name: p.name, tagline: p.tagline,
                    priceMonthly: Number(p.priceMonthly || 0), priceYearly: Number(p.priceYearly || 0),
                  })}
                  disabled={saving === p.slug}
                >
                  {saving === p.slug ? L("بيحفظ…", "Saving…") : L("حفظ التعديلات", "Save changes")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => patch(p.slug, { available: !p.available })} disabled={saving === p.slug}>
                  {p.available ? L("إخفاء من الموقع", "Hide from the site") : L("إظهار على الموقع", "Show on the site")}
                </Button>
              </div>
              <div className="tiny muted">{L("الميزات المفتوحة:", "Included features:")} {(p.features || []).length}</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
