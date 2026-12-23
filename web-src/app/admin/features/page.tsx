"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, Input, Loading, Notice, Select } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;

export default function AdminFeaturesPage() {
  const { auth, ready } = useRequireAuth(["platform_admin"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [data, setData] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [q, setQ] = useState("");
  const [tenantId, setTenantId] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api<Any>("/admin/features");
      setData(res);
    } catch (e) { setErr(errorMessage(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (ready && auth) load(); }, [ready, auth, load]);

  const setFeature = async (featureId: string, enabled: boolean | null, scope: "global" | "tenant", tid?: string) => {
    setBusy(`${scope}:${tid || "all"}:${featureId}`);
    setErr(""); setMsg("");
    try {
      await api("/admin/features", { method: "PATCH", body: { featureId, enabled, scope, tenantId: tid } });
      setMsg(enabled === null ? L("رجعت للافتراضي.", "Back to the default.") : enabled ? L("الميزة اتفعّلت.", "The feature is on.") : L("الميزة اتقفلت.", "The feature is off."));
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const groups = useMemo(() => {
    const out: Record<string, Any[]> = {};
    (data?.features || []).forEach((f: Any) => { (out[f.group] = out[f.group] || []).push(f); });
    return out;
  }, [data]);

  const tenants = useMemo(() => {
    const list: Any[] = data?.tenants || [];
    const needle = q.trim().toLowerCase();
    return needle ? list.filter((t) => `${t.name} ${t.slug}`.toLowerCase().includes(needle)) : list;
  }, [data, q]);

  const selected = (data?.tenants || []).find((t: Any) => t.id === tenantId);

  if (!ready || loading) return <Loading />;
  if (err && !data) return <Notice tone="error">{err}</Notice>;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{L("مصفوفة الميزات", "Feature matrix")}</h1>
          <p>{L("شغّل أو اقفل أي ميزة للمنصة كلها أو لمدرس واحد. القفل بيوقف الـAPI فعلًا، مش الشاشة بس.", "Turn any feature on or off for the whole platform or for one teacher. The switch really blocks the API, not just the screen.")}</p>
        </div>
        <Badge tone="brand">{Object.keys(groups).length} {L("مجموعات", "groups")} · {data?.features?.length || 0} {L("ميزة", "features")}</Badge>
      </div>

      {err && <Notice tone="error">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      <Card>
        <h2 className="card-title">{L("ميزات المنصة", "Platform features")}</h2>
        <p className="card-sub">{L("العمود الأول للمنصة كلها. الباقات بتفتح افتراضيًا، والاستثناء بيكسب دايمًا.", "The first column is for the whole platform. Plans open features by default, and an exception always wins.")}</p>
        <div className="table-wrap" style={{ marginTop: ".7rem" }}>
          <table className="table">
            <thead>
              <tr>
                <th>{L("الميزة", "Feature")}</th>
                <th>{L("المنصة كلها", "Whole platform")}</th>
                {(data?.plans || []).map((p: Any) => <th key={p.slug}>{L(p.name, p.nameEn || p.name)}</th>)}
              </tr>
            </thead>
            <tbody>
              {Object.entries(groups).map(([group, list]) => (
                <>
                  <tr key={group}><td colSpan={2 + (data?.plans?.length || 0)} style={{ background: "var(--surface-2)", fontWeight: 700 }}>{L(group, list[0]?.groupEn || group)}</td></tr>
                  {list.map((f: Any) => {
                    const g = data?.global?.[f.id];
                    return (
                      <tr key={f.id}>
                        <td>
                          <strong className="small">{L(f.name, f.nameEn || f.name)}</strong>
                          <div className="tiny muted">{L(f.desc, f.descEn || f.desc)}</div>
                        </td>
                        <td>
                          <div className="row" style={{ gap: ".3rem" }}>
                            <Button size="sm" variant={g === true ? "primary" : "ghost"} disabled={busy.endsWith(f.id)} onClick={() => setFeature(f.id, true, "global")}>{L("تشغيل", "On")}</Button>
                            <Button size="sm" variant={g === false ? "primary" : "ghost"} disabled={busy.endsWith(f.id)} onClick={() => setFeature(f.id, false, "global")}>{L("قفل", "Off")}</Button>
                            <Button size="sm" variant="ghost" disabled={busy.endsWith(f.id) || g === undefined} onClick={() => setFeature(f.id, null, "global")}>{L("افتراضي", "Default")}</Button>
                          </div>
                          <div className="tiny muted">{g === undefined ? L("افتراضي الباقة", "Plan default") : g ? L("مفعّلة للكل", "On for everyone") : L("مقفولة للكل", "Off for everyone")}</div>
                        </td>
                        {(data?.plans || []).map((p: Any) => (
                          <td key={p.slug} style={{ textAlign: "center" }}>
                            {(p.features || []).includes(f.id) ? <Badge tone="ok">{L("مفتوحة", "Open")}</Badge> : <span className="tiny muted">—</span>}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <div className="row-between">
          <div>
            <h2 className="card-title">{L("استثناءات المدرس", "Teacher exceptions")}</h2>
            <p className="card-sub">{L("افتح ميزة لمدرس مش في باقته، أو اقفل ميزة عن مدرس معيّن.", "Open a feature for a teacher whose plan lacks it, or close one for a particular teacher.")}</p>
          </div>
          <Badge>{tenants.length} {L("أكاديمية", "academies")}</Badge>
        </div>
        <div className="row" style={{ marginTop: ".7rem", flexWrap: "wrap" }}>
          <Input placeholder={L("ابحث باسم الأكاديمية أو الرابط", "Search by academy name or link")} value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
          <Select value={tenantId} onChange={(e) => setTenantId(e.target.value)} style={{ maxWidth: 320 }}>
            <option value="">{L("اختار أكاديمية…", "Pick an academy…")}</option>
            {tenants.map((t: Any) => <option key={t.id} value={t.id}>{t.name} — {t.slug} ({t.plan})</option>)}
          </Select>
        </div>

        {selected && (
          <div className="stack-sm" style={{ marginTop: ".9rem" }}>
            <div className="row-between">
              <strong>{selected.name}</strong>
              <span className="tiny muted">{L("باقة", "Plan")} {selected.plan} · {selected.status}</span>
            </div>
            <div className="grid-3">
              {(data?.features || []).map((f: Any) => {
                const ov = selected.overrides?.[f.id];
                return (
                  <div key={f.id} className="item-edit">
                    <div className="row-between">
                      <strong className="small">{L(f.name, f.nameEn || f.name)}</strong>
                      <Badge tone={ov === true ? "ok" : ov === false ? "danger" : "default"}>
                        {ov === true ? L("مفتوحة له", "Open for them") : ov === false ? L("مقفولة له", "Closed for them") : L("بالباقة", "By plan")}
                      </Badge>
                    </div>
                    <div className="row" style={{ gap: ".3rem", marginTop: ".35rem" }}>
                      <Button size="sm" variant="ghost" onClick={() => setFeature(f.id, true, "tenant", selected.id)}>{L("فتح", "Open")}</Button>
                      <Button size="sm" variant="ghost" onClick={() => setFeature(f.id, false, "tenant", selected.id)}>{L("قفل", "Close")}</Button>
                      <Button size="sm" variant="ghost" disabled={ov === undefined} onClick={() => setFeature(f.id, null, "tenant", selected.id)}>{L("بالباقة", "By plan")}</Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
