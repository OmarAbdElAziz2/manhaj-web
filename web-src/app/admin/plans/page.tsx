"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, PageHeader } from "@/components/ui";
import { moneyLabel } from "@/lib/format";

type Any = any;

export default function AdminPlansPage() {
  const { ready, authed, denied } = useRequireAuth(["platform_admin"]);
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
      setNotice({ tone: "ok", text: `اتحفظ — ${body.available !== undefined ? "حالة العرض اتغيرت" : "الأسعار اتحدثت"} وظهرت على صفحة الباقات.` });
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
  if (denied) return <ErrorBox message="الصفحة دي للسوبر أدمن بس." />;

  return (
    <div className="stack">
      <PageHeader title="الباقات والأسعار" subtitle="الأسعار اللي الطلاب والمدرسين بيشوفوها — التعديل هنا بيظهر على الموقع فورًا." />
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="grid-2">
        {plans.map((p) => (
          <Card key={p.slug}>
            <div className="row-between">
              <div>
                <h2 className="card-title" style={{ margin: 0 }}>{p.name}</h2>
                <div className="tiny muted">{p.slug}</div>
              </div>
              <Badge tone={p.available ? "ok" : "warn"}>{p.available ? "معروضة" : "مخفية"}</Badge>
            </div>

            <div className="stack-sm" style={{ marginTop: ".7rem" }}>
              <Field label="الاسم">
                <Input value={p.name || ""} onChange={(e) => edit(p, "name", e.target.value)} />
              </Field>
              <Field label="الوصف المختصر">
                <Input value={p.tagline || ""} onChange={(e) => edit(p, "tagline", e.target.value)} />
              </Field>
              <div className="grid-2">
                <Field label="السعر الشهري (ج.م)">
                  <Input dir="ltr" type="number" min={p.isDefault ? 0 : 1} step={1} value={p.priceMonthly ?? 0} onChange={(e) => edit(p, "priceMonthly", e.target.value)} />
                </Field>
                <Field label="السعر السنوي (ج.م)">
                  <Input dir="ltr" type="number" min={p.isDefault ? 0 : 1} step={1} value={p.priceYearly ?? 0} onChange={(e) => edit(p, "priceYearly", e.target.value)} />
                </Field>
              </div>
              <div className="tiny muted">
                المعروض حاليًا: شهري {moneyLabel(p.priceMonthly || 0)} · سنوي {moneyLabel(p.priceYearly || 0)}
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
                  {saving === p.slug ? "بيحفظ…" : "حفظ التعديلات"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => patch(p.slug, { available: !p.available })} disabled={saving === p.slug}>
                  {p.available ? "إخفاء من الموقع" : "إظهار على الموقع"}
                </Button>
              </div>
              <div className="tiny muted">الميزات المفتوحة: {(p.features || []).length}</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
