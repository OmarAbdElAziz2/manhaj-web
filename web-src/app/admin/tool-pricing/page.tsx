"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Input, Loading, Notice, PageHeader, Stat } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;
const PACK_LABEL: Record<string, { ar: string; en: string }> = {
  general: { ar: "عامة", en: "General" }, math: { ar: "رياضيات", en: "Maths" }, science: { ar: "علوم", en: "Science" },
  languages: { ar: "لغات", en: "Languages" }, arabic: { ar: "لغة عربية", en: "Arabic" }, social: { ar: "دراسات", en: "Social studies" },
  quran: { ar: "قرآن", en: "Quran" },
};

export default function AdminToolPricingPage() {
  const { ready, authed } = useRequireAuth(["platform_admin"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
      setMsg(L("السعر اتحفظ.", "The price was saved."));
      await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const decide = async (id: string, decision: string) => {
    setBusy(id); setMsg("");
    try {
      await api(`/admin/tool-purchases/${id}`, { method: "POST", body: { decision } });
      setMsg(decision === "approve" ? L("الطلب اتفعّل والأداة اتفتحت للمدرس.", "The request was approved and the tool opened for the teacher.") : L("الطلب اترفض.", "The request was rejected."));
      await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || !authed) return <Loading />;
  if (loading) return <Loading text={L("بجيب أسعار الأدوات…", "Loading the tool prices…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const tools: Any[] = data?.tools || [];
  const priced = tools.filter((t) => Number(draft[t.id]?.price || 0) > 0).length;
  const pending = purchases.filter((p) => p.status === "pending").length;

  return (
    <div className="stack">
      <PageHeader title={L("أدوات — الأسعار والطلبات", "Tools: prices and requests")} subtitle={L("سعّر أي أداة للبيع المنفرد، ووافق على طلبات المدرسين", "Price any tool for individual sale and approve teacher requests")} actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>} />

      {msg && <Notice>{msg}</Notice>}

      <div className="stat-grid">
        <Stat label={L("أدوات", "Tools")} value={num(tools.length)} hint={L("في الكتالوج", "in the catalogue")} accent />
        <Stat label={L("مسعّرة للبيع", "Priced for sale")} value={num(priced)} hint={L("بسعر منفرد", "with an individual price")} />
        <Stat label={L("طلبات معلّقة", "Pending requests")} value={num(pending)} hint={L("مستنية موافقتك", "waiting for your approval")} />
        <Stat label={L("مفعّلة", "Active")} value={num(purchases.filter((p) => p.status === "active").length)} hint={L("اشتراكات أدوات شغالة", "running tool subscriptions")} />
      </div>

      <Card>
        <h3 style={{ marginTop: 0 }}>{L("الطلبات", "Requests")}</h3>
        {purchases.length === 0 ? <EmptyState title={L("مفيش طلبات لسه", "No requests yet")} /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{L("الأداة", "Tool")}</th><th>{L("الأكاديمية", "Academy")}</th><th>{L("السعر", "Price")}</th><th>{L("المدة", "Duration")}</th><th>{L("الحالة", "Status")}</th><th>{L("تنتهي", "Ends")}</th><th></th></tr></thead>
              <tbody>
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td className="small bold">{p.tool}</td>
                    <td className="small">{p.academy}</td>
                    <td className="tabular">{num(p.price)}</td>
                    <td className="small">{p.days ? L(`${num(p.days)} يوم`, `${num(p.days)} days`) : L("للأبد", "Forever")}</td>
                    <td><Badge tone={p.status === "active" ? "ok" : p.status === "pending" ? "warn" : "default"}>{p.status === "active" ? L("مفعّلة", "Active") : p.status === "pending" ? L("معلّقة", "Pending") : p.status === "rejected" ? L("مرفوضة", "Rejected") : L("منتهية", "Expired")}</Badge></td>
                    <td className="tiny muted">{p.expiresAt ? new Date(p.expiresAt).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB") : "—"}</td>
                    <td>
                      {p.status === "pending" && (
                        <div className="row" style={{ gap: ".3rem" }}>
                          <Button size="sm" onClick={() => decide(p.id, "approve")} disabled={busy === p.id}>{L("موافقة", "Approve")}</Button>
                          <Button size="sm" variant="ghost" onClick={() => decide(p.id, "reject")} disabled={busy === p.id}>{L("رفض", "Reject")}</Button>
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
        <h3 style={{ marginTop: 0 }}>{L("أسعار الأدوات", "Tool prices")}</h3>
        <p className="small muted" style={{ marginTop: 0 }}>{L("سعر = ٠ يعني الأداة مش للبيع المنفرد (بتتفتح بالباقة أو بتجاوز منك). المدة ٠ = للأبد.", "A price of 0 means the tool isn't sold individually (it opens by plan or by your override). A duration of 0 means forever.")}</p>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{L("الأداة", "Tool")}</th><th>{L("الحزمة", "Pack")}</th><th>{L("في الباقات", "In plans")}</th><th>{L("السعر", "Price")}</th><th>{L("المدة (يوم)", "Duration (days)")}</th><th></th></tr></thead>
            <tbody>
              {tools.map((t) => (
                <tr key={t.id}>
                  <td className="small bold">{L(t.name, t.nameEn || t.name)}<div className="tiny muted">{L(t.desc, t.descEn || t.desc)}</div></td>
                  <td className="tiny">{PACK_LABEL[t.pack] ? L(PACK_LABEL[t.pack].ar, PACK_LABEL[t.pack].en) : t.pack}</td>
                  <td className="tiny">{(t.inPlans || []).join(" · ") || "—"}</td>
                  <td style={{ maxWidth: 100 }}><Input value={draft[t.id]?.price ?? ""} onChange={(e) => setDraft({ ...draft, [t.id]: { ...draft[t.id], price: e.target.value } })} placeholder="0" /></td>
                  <td style={{ maxWidth: 100 }}><Input value={draft[t.id]?.days ?? ""} onChange={(e) => setDraft({ ...draft, [t.id]: { ...draft[t.id], days: e.target.value } })} placeholder="0" /></td>
                  <td><Button size="sm" variant="ghost" onClick={() => save(t.id)} disabled={busy === t.id}>{L("حفظ", "Save")}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
