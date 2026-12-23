"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { PAYMENT_STATUS_LABEL, PAYMENT_STATUS_LABEL_EN, PAYOUT_STATUS_LABEL, arDate, arDateTime, money, moneyLabel, num, systemTextLabel } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader, Stat } from "@/components/ui";
import { Guard } from "@/components/Guard";
import { useT } from "@/lib/i18n/provider";

export default function AdminBillingPage() {
  const { ready, authed, denied } = useRequireAuth(["platform_admin"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
        text: status === "paid" ? L("التحويل اتسجل كمدفوع (بدون ربط بوابة — تسجيل فقط).", "The transfer was recorded as paid (no gateway connected, recording only).") : status === "approved" ? L("طلب التحويل اتوافق عليه.", "The transfer request was approved.") : L("طلب التحويل اترفض.", "The transfer request was rejected."),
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
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("أدمن المنصة", "Platform admin")}>{null}</Guard>;
  }
  if (loading) return <Loading text={L("بجيب الاشتراكات والفواتير…", "Loading the subscriptions and invoices…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  return (
    <div className="stack">
      <PageHeader
        title={L("الاشتراكات والفواتير", "Subscriptions and invoices")}
        subtitle={L("خطط، تجديدات، وعمولة المنصة — من دفتر الحركات مش من حقل قابل للتعديل.", "Plans, renewals and the platform commission, taken from the ledger rather than an editable field.")}
        actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="stat-grid">
        <Stat label={L("إجمالي التحصيل", "Total collected")} value={`${moneyLabel(moneyData?.totals?.gross)}`} hint={L("كل المستأجرين", "all tenants")} accent />
        <Stat label={L("عمولة المنصة", "Platform commission")} value={`${moneyLabel(moneyData?.totals?.commission)}`} hint={L("مسجلة في الدفتر", "recorded in the ledger")} />
        <Stat label={L("مستحق للمدرسين", "Owed to teachers")} value={`${moneyLabel(moneyData?.totals?.owed)}`} hint={L("أرصدة المحافظ", "wallet balances")} />
        <Stat label={L("تحويلات معلقة", "Pending transfers")} value={num(pending.length)} hint={L(`${num(payouts.length)} طلب إجمالي`, `${num(payouts.length)} requests in total`)} />
      </div>

      <Notice tone="warn">
        {L("تحويل الأموال غير موصول ببوابة دفع. الموافقة أو التسجيل هنا بيغيّر حالة الطلب ويسجل الحركة في الدفتر — التحويل البنكي الفعلي بيتم يدويًا خارج المنصة.", "Moving money isn't connected to a payment gateway. Approving or recording here changes the request's state and writes the entry to the ledger; the actual bank transfer happens by hand outside the platform.")}
      </Notice>

      <Card>
        <div className="row-between" style={{ marginBottom: ".6rem" }}>
          <h2 className="section-title">{L("تحصيل وعمولة كل مستأجر", "Each tenant's collection and commission")}</h2>
          <Badge>{(moneyData?.tenants || []).length} {L("مستأجر", "tenants")}</Badge>
        </div>
        {(moneyData?.tenants || []).length === 0 ? (
          <EmptyState title={L("مفيش حركات مالية لسه", "No money movements yet")}>{L("الحركات بتتسجل أول ما طالب يدفع في كورس.", "Entries are recorded as soon as a student pays for a course.")}</EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 560 }}>
              <thead>
                <tr><th>{L("المستأجر", "Tenant")}</th><th>{L("الباقة", "Plan")}</th><th>{L("التحصيل", "Collected")}</th><th>{L("العمولة", "Commission")}</th><th>{L("الرصيد", "Balance")}</th></tr>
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
          <h2 className="section-title">{L("طلبات التحويل", "Transfer requests")}</h2>
          <Badge tone={pending.length ? "warn" : "ok"}>{num(pending.length)} {L("معلّق", "pending")}</Badge>
        </div>
        {payouts.length === 0 ? (
          <EmptyState title={L("مفيش طلبات تحويل", "No transfer requests")}>{L("أول ما مدرس يطلب تحويل، الطلب هيظهر هنا للمراجعة.", "As soon as a teacher requests a transfer, it appears here for review.")}</EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 680 }}>
              <thead>
                <tr><th>{L("التاريخ", "Date")}</th><th>{L("المستأجر", "Tenant")}</th><th>{L("المبلغ", "Amount")}</th><th>{L("الحالة", "Status")}</th><th>{L("ملاحظة", "Note")}</th><th>{L("إجراء", "Action")}</th></tr>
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
                      <td className="small muted">{systemTextLabel(p.note, locale) || "—"}</td>
                      <td>
                        {actionable ? (
                          <div className="row" style={{ gap: ".3rem" }}>
                            {p.status === "requested" && (
                              <Button size="sm" variant="soft" onClick={() => decide(String(p._id), "approved")} disabled={busy === `${p._id}:approved`}>
                                {L("موافقة", "Approve")}
                              </Button>
                            )}
                            <Button size="sm" onClick={() => decide(String(p._id), "paid")} disabled={busy === `${p._id}:paid`}>
                              {busy === `${p._id}:paid` ? "…" : L("تم التحويل", "Transferred")}
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => decide(String(p._id), "rejected")} disabled={busy === `${p._id}:rejected`}>
                              {L("رفض", "Reject")}
                            </Button>
                          </div>
                        ) : (
                          <span className="tiny muted">{L("محسوم", "Settled")}</span>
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
            <h2 className="section-title">{L("فواتير المنصة", "Platform invoices")}</h2>
            <Badge>{num(invoices.length)} {L("فاتورة", "invoices")}</Badge>
          </div>
          <div className="row small muted" style={{ gap: "1rem", marginBottom: ".5rem" }}>
            <span>{num(paidInvoices.length)} {L("مدفوعة", "paid")}</span>
            <span>{num(openInvoices.length)} {L("مفتوحة", "open")}</span>
            <span>{L("الإجمالي:", "Total:")} {moneyLabel(invoices.reduce((n, i) => n + Number(i.amount || 0), 0))}</span>
          </div>
          {invoices.length === 0 ? (
            <EmptyState title={L("مفيش فواتير", "No invoices")}>{L("الفواتير بتتسجل تلقائيًا مع كل عملية دفع.", "Invoices are recorded automatically with every payment.")}</EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table" style={{ minWidth: 440 }}>
                <thead>
                  <tr><th>{L("التاريخ", "Date")}</th><th>{L("البيان", "Description")}</th><th>{L("المبلغ", "Amount")}</th><th>{L("الحالة", "Status")}</th></tr>
                </thead>
                <tbody>
                  {invoices.slice(0, 12).map((inv) => (
                    <tr key={String(inv._id)}>
                      <td className="small muted">{arDate(inv.createdAt || inv.issuedAt)}</td>
                      <td>{locale === "ar" ? (inv.title || L("اشتراك", "Subscription")) : (inv.titleEn || systemTextLabel(inv.title, locale) || L("اشتراك", "Subscription"))}</td>
                      <td className="tabular">{moneyLabel(inv.amount)}</td>
                      <td><Badge tone={inv.status === "paid" ? "ok" : "warn"}>{(locale === "ar" ? PAYMENT_STATUS_LABEL[inv.status] : PAYMENT_STATUS_LABEL_EN[inv.status]) || inv.status || "—"}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="card-title">{L("إزاي الاشتراكات بتشتغل فعليًا", "How subscriptions actually work")}</h2>
          <ul className="stack-sm small muted" style={{ marginTop: ".6rem", lineHeight: 1.9 }}>
            <li>• {L("التجديد التلقائي مش متفعّل في النسخة دي — مفيش cron ولا بوابة دفع.", "Automatic renewal isn't enabled in this version: no cron and no payment gateway.")}</li>
            <li>• {L("العمولة بتتحسب على كل عملية تحصيل ناجحة، وتتسجل في دفتر الحركات (ledger).", "The commission is worked out on every successful collection and written to the ledger.")}</li>
            <li>• {L("كل مبلغ في النظام بيتسجل في الدفتر مش في حقل قابل للتعديل، عشان المطابقة.", "Every amount in the system is written to the ledger rather than an editable field, so it reconciles.")}</li>
            <li>• {L("تحويل المدرس بيتم يدويًا خارج المنصة لحد ما تتوصل بوابة دفع وحساب تاجر.", "The teacher's transfer happens by hand outside the platform until a payment gateway and merchant account are connected.")}</li>
          </ul>
          <div className="row" style={{ marginTop: ".8rem" }}>
            <Link href="/admin/tenants/" className="btn btn-ghost btn-sm">{L("المستأجرين", "Tenants")}</Link>
            <Link href="/plans/" className="btn btn-soft btn-sm">{L("الباقات", "Plans")}</Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
