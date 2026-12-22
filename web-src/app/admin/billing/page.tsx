"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { PAYMENT_STATUS_LABEL, PAYOUT_STATUS_LABEL, arDate, arDateTime, money, moneyLabel, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader, Stat } from "@/components/ui";
import { Guard } from "@/components/Guard";

export default function AdminBillingPage() {
  const { ready, authed, denied } = useRequireAuth(["platform_admin"]);
  const [moneyData, setMoneyData] = useState<any>(null);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "warn"; text: string } | null>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, p, inv] = await Promise.all([
        api<any>("/admin/money"),
        api<any>("/admin/payouts"),
        api<any>("/invoices").catch(() => ({ invoices: [] })),
      ]);
      setMoneyData(m);
      setPayouts(p.payouts || []);
      setInvoices(inv.invoices || []);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const decide = async (id: string, status: string) => {
    setNotice(null);
    setBusy(`${id}:${status}`);
    try {
      await api<any>(`/payouts/${id}/decide`, { method: "POST", body: { status } });
      setNotice({
        tone: "ok",
        text: status === "paid" ? "التحويل اتسجل كمدفوع (بدون ربط بوابة — تسجيل فقط)." : status === "approved" ? "طلب التحويل اتوافق عليه." : "طلب التحويل اترفض.",
      });
      await load();
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  const pending = useMemo(() => payouts.filter((p) => p.status === "requested" || p.status === "approved"), [payouts]);
  const paidInvoices = invoices.filter((i) => i.status === "paid");
  const openInvoices = invoices.filter((i) => ["open", "pending"].includes(String(i.status || "open")));

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel="أدمن المنصة">{null}</Guard>;
  }
  if (loading) return <Loading text="بجيب الاشتراكات والفواتير…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  return (
    <div className="stack">
      <PageHeader
        title="الاشتراكات والفواتير"
        subtitle="خطط، تجديدات، وعمولة المنصة — من دفتر الحركات مش من حقل قابل للتعديل."
        actions={<Button variant="ghost" onClick={load}>تحديث</Button>}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="stat-grid">
        <Stat label="إجمالي التحصيل" value={`${moneyLabel(moneyData?.totals?.gross)}`} hint="كل المستأجرين" accent />
        <Stat label="عمولة المنصة" value={`${moneyLabel(moneyData?.totals?.commission)}`} hint="مسجلة في الدفتر" />
        <Stat label="مستحق للمدرسين" value={`${moneyLabel(moneyData?.totals?.owed)}`} hint="أرصدة المحافظ" />
        <Stat label="تحويلات معلقة" value={num(pending.length)} hint={`${num(payouts.length)} طلب إجمالي`} />
      </div>

      <Notice tone="warn">
        تحويل الأموال غير موصول ببوابة دفع. الموافقة أو التسجيل هنا بيغيّر حالة الطلب ويسجل الحركة في
        الدفتر — التحويل البنكي الفعلي بيتم يدويًا خارج المنصة.
      </Notice>

      <Card>
        <div className="row-between" style={{ marginBottom: ".6rem" }}>
          <h2 className="section-title">تحصيل وعمولة كل مستأجر</h2>
          <Badge>{(moneyData?.tenants || []).length} مستأجر</Badge>
        </div>
        {(moneyData?.tenants || []).length === 0 ? (
          <EmptyState title="مفيش حركات مالية لسه">الحركات بتتسجل أول ما طالب يدفع في كورس.</EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 560 }}>
              <thead>
                <tr><th>المستأجر</th><th>الباقة</th><th>التحصيل</th><th>العمولة</th><th>الرصيد</th></tr>
              </thead>
              <tbody>
                {(moneyData?.tenants || []).map((r: any, i: number) => (
                  <tr key={i}>
                    <td><strong className="small">{r.tenant}</strong></td>
                    <td><Badge tone={r.plan === "trial" ? "warn" : "brand"}>{r.plan || "trial"}</Badge></td>
                    <td className="tabular">{moneyLabel(r.gross)}</td>
                    <td className="tabular">{moneyLabel(r.commission)}</td>
                    <td className="tabular bold">{moneyLabel(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <div className="row-between" style={{ marginBottom: ".6rem" }}>
          <h2 className="section-title">طلبات التحويل</h2>
          <Badge tone={pending.length ? "warn" : "ok"}>{num(pending.length)} معلّق</Badge>
        </div>
        {payouts.length === 0 ? (
          <EmptyState title="مفيش طلبات تحويل">أول ما مدرس يطلب تحويل، الطلب هيظهر هنا للمراجعة.</EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 680 }}>
              <thead>
                <tr><th>التاريخ</th><th>المستأجر</th><th>المبلغ</th><th>الحالة</th><th>ملاحظة</th><th>إجراء</th></tr>
              </thead>
              <tbody>
                {payouts.map((p) => {
                  const actionable = p.status === "requested" || p.status === "approved";
                  return (
                    <tr key={String(p._id)}>
                      <td className="small muted">{arDateTime(p.requestedAt)}</td>
                      <td>{p.tenantName || "—"}</td>
                      <td className="tabular bold">{moneyLabel(p.amountEgp)}</td>
                      <td>
                        <Badge tone={p.status === "paid" ? "ok" : p.status === "rejected" ? "danger" : p.status === "approved" ? "brand" : "warn"}>
                          {PAYOUT_STATUS_LABEL[p.status] || p.status}
                        </Badge>
                      </td>
                      <td className="small muted">{p.note || "—"}</td>
                      <td>
                        {actionable ? (
                          <div className="row" style={{ gap: ".3rem" }}>
                            {p.status === "requested" && (
                              <Button size="sm" variant="soft" onClick={() => decide(String(p._id), "approved")} disabled={busy === `${p._id}:approved`}>
                                موافقة
                              </Button>
                            )}
                            <Button size="sm" onClick={() => decide(String(p._id), "paid")} disabled={busy === `${p._id}:paid`}>
                              {busy === `${p._id}:paid` ? "…" : "تم التحويل"}
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => decide(String(p._id), "rejected")} disabled={busy === `${p._id}:rejected`}>
                              رفض
                            </Button>
                          </div>
                        ) : (
                          <span className="tiny muted">محسوم</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card>
          <div className="row-between" style={{ marginBottom: ".6rem" }}>
            <h2 className="section-title">فواتير المنصة</h2>
            <Badge>{num(invoices.length)} فاتورة</Badge>
          </div>
          <div className="row small muted" style={{ gap: "1rem", marginBottom: ".5rem" }}>
            <span>{num(paidInvoices.length)} مدفوعة</span>
            <span>{num(openInvoices.length)} مفتوحة</span>
            <span>الإجمالي: {moneyLabel(invoices.reduce((n, i) => n + Number(i.amount || 0), 0))}م</span>
          </div>
          {invoices.length === 0 ? (
            <EmptyState title="مفيش فواتير">الفواتير بتتسجل تلقائيًا مع كل عملية دفع.</EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table" style={{ minWidth: 440 }}>
                <thead>
                  <tr><th>التاريخ</th><th>البيان</th><th>المبلغ</th><th>الحالة</th></tr>
                </thead>
                <tbody>
                  {invoices.slice(0, 12).map((inv) => (
                    <tr key={String(inv._id)}>
                      <td className="small muted">{arDate(inv.createdAt || inv.issuedAt)}</td>
                      <td>{inv.title || "اشتراك"}</td>
                      <td className="tabular">{moneyLabel(inv.amount)}</td>
                      <td><Badge tone={inv.status === "paid" ? "ok" : "warn"}>{PAYMENT_STATUS_LABEL[inv.status] || inv.status || "—"}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="card-title">إزاي الاشتراكات بتشتغل فعليًا</h2>
          <ul className="stack-sm small muted" style={{ marginTop: ".6rem", lineHeight: 1.9 }}>
            <li>• التجديد التلقائي مش متفعّل في النسخة دي — مفيش cron ولا بوابة دفع.</li>
            <li>• العمولة بتتحسب على كل عملية تحصيل ناجحة، وتتسجل في دفتر الحركات (ledger).</li>
            <li>• كل مبلغ في النظام بيتسجل في الدفتر مش في حقل قابل للتعديل، عشان المطابقة.</li>
            <li>• تحويل المدرس بيتم يدويًا خارج المنصة لحد ما تتوصل بوابة دفع وحساب تاجر.</li>
          </ul>
          <div className="row" style={{ marginTop: ".8rem" }}>
            <Link href="/admin/tenants/" className="btn btn-ghost btn-sm">المستأجرين</Link>
            <Link href="/plans/" className="btn btn-soft btn-sm">الباقات</Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
