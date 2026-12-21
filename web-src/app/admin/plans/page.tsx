"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, Field, Input, Loading, Notice, Select } from "@/components/ui";

type Any = any;

export default function AdminPlansPage() {
  const { auth, ready } = useRequireAuth(["platform_admin"]);
  const [plans, setPlans] = useState<Any[]>([]);
  const [features, setFeatures] = useState<Any[]>([]);
  const [tenants, setTenants] = useState<Any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState<string>("");

  const [newSlug, setNewSlug] = useState("");
  const [newName, setNewName] = useState("");
  const [newDays, setNewDays] = useState("30");
  const [newFeatures, setNewFeatures] = useState<string[]>([]);

  const [assignTenant, setAssignTenant] = useState("");
  const [assignPlan, setAssignPlan] = useState("");
  const [assignDays, setAssignDays] = useState("30");

  const load = useCallback(async () => {
    try {
      const [p, f] = await Promise.all([api<Any>("/admin/plans"), api<Any>("/admin/features")]);
      setPlans(p.plans || []);
      setFeatures(f.features || []);
      setTenants(f.tenants || []);
    } catch (e) { setErr(errorMessage(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (ready && auth) load(); }, [ready, auth, load]);

  const toggleFeature = (slug: string, id: string) => {
    setPlans((list) => list.map((p) => p.slug === slug
      ? { ...p, features: p.features.includes(id) ? p.features.filter((x: string) => x !== id) : [...p.features, id] }
      : p));
  };

  const savePlan = async (p: Any) => {
    setBusy(`save:${p.slug}`); setErr(""); setMsg("");
    try {
      await api(`/admin/plans/${p.slug}`, { method: "PATCH", body: { name: p.name, tagline: p.tagline, price: Number(p.price || 0), days: Number(p.days || 30), available: !!p.available, features: p.features } });
      setMsg(`باقة «${p.name}» اتحفظت.`);
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const createPlan = async () => {
    setBusy("create"); setErr(""); setMsg("");
    try {
      await api("/admin/plans", { method: "POST", body: { slug: newSlug, name: newName, days: Number(newDays), features: newFeatures, available: true } });
      setMsg("الباقة اتعملت.");
      setNewSlug(""); setNewName(""); setNewFeatures([]);
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const assign = async (extra?: Any) => {
    setBusy("assign"); setErr(""); setMsg("");
    try {
      const res = await api<Any>("/admin/plan/assign", { method: "POST", body: { tenantId: assignTenant, plan: assignPlan || undefined, days: Number(assignDays), ...(extra || {}) } });
      setMsg(`اتظبط: ${res.tenant?.name} — باقة ${res.tenant?.plan} · ${res.features?.length || 0} ميزة مفتوحة.`);
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || loading) return <Loading />;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>الباقات والميزات</h1>
          <p>اختار كل باقة بتفتح إيه بالظبط، وعيّنها لمدرس، ومدّدها أو علّقها.</p>
        </div>
        <Badge tone="brand">{plans.length} باقة</Badge>
      </div>

      {err && <Notice tone="error">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      <div className="grid-2" style={{ alignItems: "start" }}>
        {plans.map((p) => (
          <Card key={p.slug}>
            <div className="row-between">
              <div>
                <h2 className="card-title" style={{ marginBottom: 0 }}>{p.name}</h2>
                <span className="tiny muted" dir="ltr">{p.slug}</span>
              </div>
              <div className="row" style={{ gap: ".3rem" }}>
                {p.isDefault && <Badge tone="brand">افتراضية</Badge>}
                <Badge tone={p.available ? "ok" : "warn"}>{p.available ? "متاحة" : "مقفولة"}</Badge>
              </div>
            </div>
            <div className="form-grid" style={{ marginTop: ".6rem" }}>
              <Field label="الاسم"><Input value={p.name || ""} onChange={(e) => setPlans((l) => l.map((x) => x.slug === p.slug ? { ...x, name: e.target.value } : x))} /></Field>
              <Field label="المدة (يوم)"><Input dir="ltr" value={String(p.days ?? 30)} onChange={(e) => setPlans((l) => l.map((x) => x.slug === p.slug ? { ...x, days: e.target.value } : x))} /></Field>
              <Field label="السعر"><Input dir="ltr" value={String(p.price ?? 0)} onChange={(e) => setPlans((l) => l.map((x) => x.slug === p.slug ? { ...x, price: e.target.value } : x))} /></Field>
              <Field label="متاحة للبيع؟">
                <Select value={p.available ? "1" : "0"} onChange={(e) => setPlans((l) => l.map((x) => x.slug === p.slug ? { ...x, available: e.target.value === "1" } : x))}>
                  <option value="1">متاحة</option>
                  <option value="0">مقفولة (قريبًا)</option>
                </Select>
              </Field>
            </div>
            <div className="stack-sm" style={{ marginTop: ".6rem" }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(open === p.slug ? "" : p.slug)}>
                {open === p.slug ? "إخفاء الميزات" : `الميزات (${p.features.length})`}
              </button>
              {open === p.slug && (
                <div className="grid-3">
                  {features.map((f: Any) => (
                    <label key={f.id} className="item-edit" style={{ flexDirection: "row", alignItems: "center", gap: ".4rem", cursor: "pointer" }}>
                      <input type="checkbox" checked={p.features.includes(f.id)} onChange={() => toggleFeature(p.slug, f.id)} />
                      <span className="small">{f.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div className="row" style={{ marginTop: ".7rem" }}>
              <Button size="sm" onClick={() => savePlan(p)} disabled={busy === `save:${p.slug}`}>{busy === `save:${p.slug}` ? "بيتحفظ…" : "حفظ"}</Button>
              <span className="tiny muted">{p.features.length} ميزة مفتوحة</span>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card>
          <h2 className="card-title">باقة جديدة</h2>
          <div className="form-grid" style={{ marginTop: ".6rem" }}>
            <Field label="المعرّف (إنجليزي)"><Input dir="ltr" value={newSlug} onChange={(e) => setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} placeholder="gold" /></Field>
            <Field label="الاسم"><Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="الباقة الذهبية" /></Field>
            <Field label="المدة (يوم)"><Input dir="ltr" value={newDays} onChange={(e) => setNewDays(e.target.value)} /></Field>
          </div>
          <div className="grid-3" style={{ marginTop: ".6rem" }}>
            {features.map((f: Any) => (
              <label key={f.id} className="item-edit" style={{ flexDirection: "row", alignItems: "center", gap: ".4rem", cursor: "pointer" }}>
                <input type="checkbox" checked={newFeatures.includes(f.id)} onChange={() => setNewFeatures((c) => c.includes(f.id) ? c.filter((x) => x !== f.id) : [...c, f.id])} />
                <span className="small">{f.name}</span>
              </label>
            ))}
          </div>
          <div className="row" style={{ marginTop: ".7rem" }}>
            <Button onClick={createPlan} disabled={busy === "create" || newSlug.length < 2 || !newName}>{busy === "create" ? "بتتعمل…" : "إنشاء الباقة"}</Button>
          </div>
        </Card>

        <Card>
          <h2 className="card-title">تعيين باقة لمدرس</h2>
          <p className="card-sub">بيغيّر باقته ويمدّد المدة، وبيفتح ميزاتها فورًا.</p>
          <div className="stack-sm" style={{ marginTop: ".6rem" }}>
            <Field label="الأكاديمية">
              <Select value={assignTenant} onChange={(e) => setAssignTenant(e.target.value)}>
                <option value="">اختار…</option>
                {tenants.map((t: Any) => <option key={t.id} value={t.id}>{t.name} — {t.slug} ({t.plan})</option>)}
              </Select>
            </Field>
            <Field label="الباقة">
              <Select value={assignPlan} onChange={(e) => setAssignPlan(e.target.value)}>
                <option value="">— سيبها زي ما هي —</option>
                {plans.map((p: Any) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </Select>
            </Field>
            <Field label="مدة (يوم)"><Input dir="ltr" value={assignDays} onChange={(e) => setAssignDays(e.target.value)} /></Field>
            <div className="row">
              <Button onClick={() => assign()} disabled={busy === "assign" || !assignTenant}>{busy === "assign" ? "بيتظبط…" : "تعيين وتمديد"}</Button>
              <Button variant="ghost" onClick={() => assign({ status: "suspended" })} disabled={busy === "assign" || !assignTenant}>تعليق الحساب</Button>
              <Button variant="ghost" onClick={() => assign({ status: "active" })} disabled={busy === "assign" || !assignTenant}>تنشيط</Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
