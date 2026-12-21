"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Input, Loading, Notice, PageHeader, Stat } from "@/components/ui";

type Any = any;
const PACK_LABEL: Record<string, string> = {
  general: "عامة", math: "رياضيات", science: "علوم", languages: "لغات",
  arabic: "لغة عربية", social: "دراسات", quran: "قرآن",
};

export default function AdminToolPricingPage() {
  const { ready, authed } = useRequireAuth(["platform_admin"]);
  const [data, setData] = useState<Any>(null);
  const [purchases, setPurchases] = useState<Any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Any>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [draft, setDraft] = useState<Record<string, { price: string; days: string }>>({});

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [p, q] = await Promise.all([api<Any>("/admin/tool-pricing"), api<Any>("/admin/tool-purchases")]);
      setData(p);
      setPurchases(q.purchases || []);
      const d: Any = {};
      for (const t of p.tools || []) d[t.id] = { price: t.price ? String(t.price) : "", days: t.days ? String(t.days) : "" };
      setDraft(d);
    } catch (e) { setError(e); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);

  const save = async (toolId: string) => {
    setBusy(toolId); setMsg("");
    try {
      await api("/admin/tool-pricing", { method: "PATCH", body: {
        toolId, price: Number(draft[toolId]?.price || 0), days: Number(draft[toolId]?.days || 0),
      }});
      setMsg("السعر اتحفظ.");
      await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const decide = async (id: string, decision: string) => {
    setBusy(id); setMsg("");
    try {
      await api(`/admin/tool-purchases/${id}`, { method: "POST", body: { decision } });
      setMsg(decision === "approve" ? "الطلب اتفعّل والأداة اتفتحت للمدرس." : "الطلب اترفض.");
      await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || !authed) return <Loading />;
  if (loading) return <Loading text="بجيب أسعار الأدوات…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const tools: Any[] = data?.tools || [];
  const priced = tools.filter((t) => Number(draft[t.id]?.price || 0) > 0).length;
  const pending = purchases.filter((p) => p.status === "pending").length;

  return (
    <div className="stack">
      <PageHeader title="أدوات — الأسعار والطلبات" subtitle="سعّر أي أداة للبيع المنفرد، ووافق على طلبات المدرسين" actions={<Button variant="ghost" onClick={load}>تحديث</Button>} />

      {msg && <Notice>{msg}</Notice>}

      <div className="stat-grid">
        <Stat label="أدوات" value={num(tools.length)} hint="في الكتالوج" accent />
        <Stat label="مسعّرة للبيع" value={num(priced)} hint="بسعر منفرد" />
        <Stat label="طلبات معلّقة" value={num(pending)} hint="مستنية موافقتك" />
        <Stat label="مفعّلة" value={num(purchases.filter((p) => p.status === "active").length)} hint="اشتراكات أدوات شغالة" />
      </div>

      <Card>
        <h3 style={{ marginTop: 0 }}>الطلبات</h3>
        {purchases.length === 0 ? <EmptyState title="مفيش طلبات لسه" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>الأداة</th><th>الأكاديمية</th><th>السعر</th><th>المدة</th><th>الحالة</th><th>تنتهي</th><th></th></tr></thead>
              <tbody>
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td className="small bold">{p.tool}</td>
                    <td className="small">{p.academy}</td>
                    <td className="tabular">{num(p.price)}</td>
                    <td className="small">{p.days ? `${num(p.days)} يوم` : "للأبد"}</td>
                    <td><Badge tone={p.status === "active" ? "ok" : p.status === "pending" ? "warn" : "default"}>{p.status === "active" ? "مفعّلة" : p.status === "pending" ? "معلّقة" : p.status === "rejected" ? "مرفوضة" : "منتهية"}</Badge></td>
                    <td className="tiny muted">{p.expiresAt ? new Date(p.expiresAt).toLocaleDateString("ar-EG") : "—"}</td>
                    <td>
                      {p.status === "pending" && (
                        <div className="row" style={{ gap: ".3rem" }}>
                          <Button size="sm" onClick={() => decide(p.id, "approve")} disabled={busy === p.id}>موافقة</Button>
                          <Button size="sm" variant="ghost" onClick={() => decide(p.id, "reject")} disabled={busy === p.id}>رفض</Button>
                        </div>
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
        <h3 style={{ marginTop: 0 }}>أسعار الأدوات</h3>
        <p className="small muted" style={{ marginTop: 0 }}>سعر = ٠ يعني الأداة مش للبيع المنفرد (بتتفتح بالباقة أو بتجاوز منك). المدة ٠ = للأبد.</p>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>الأداة</th><th>الحزمة</th><th>في الباقات</th><th>السعر</th><th>المدة (يوم)</th><th></th></tr></thead>
            <tbody>
              {tools.map((t) => (
                <tr key={t.id}>
                  <td className="small bold">{t.name}<div className="tiny muted">{t.desc}</div></td>
                  <td className="tiny">{PACK_LABEL[t.pack] || t.pack}</td>
                  <td className="tiny">{(t.inPlans || []).join(" · ") || "—"}</td>
                  <td style={{ maxWidth: 100 }}><Input value={draft[t.id]?.price ?? ""} onChange={(e) => setDraft({ ...draft, [t.id]: { ...draft[t.id], price: e.target.value } })} placeholder="0" /></td>
                  <td style={{ maxWidth: 100 }}><Input value={draft[t.id]?.days ?? ""} onChange={(e) => setDraft({ ...draft, [t.id]: { ...draft[t.id], days: e.target.value } })} placeholder="0" /></td>
                  <td><Button size="sm" variant="ghost" onClick={() => save(t.id)} disabled={busy === t.id}>حفظ</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
