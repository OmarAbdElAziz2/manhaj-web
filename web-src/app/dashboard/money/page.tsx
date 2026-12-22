"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, fieldError, newIdempotencyKey } from "@/lib/api";
import { LEDGER_TYPE_LABEL, LEDGER_TYPE_LABEL_EN, PAYMENT_STATUS_LABEL, PAYMENT_STATUS_LABEL_EN, systemTextLabel, PAYOUT_STATUS_LABEL, arDate, arDateTime, money, moneyLabel, num } from "@/lib/format";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  Field,
  Input,
  Loading,
  Notice,
  PageHeader,
  Select,
  Stat,
  Tabs,
  Textarea,
} from "@/components/ui";
import { Guard } from "@/components/Guard";
import { useT } from "@/lib/i18n/provider";

type Tab = "wallet" | "coupons" | "invoices";

export default function MoneyPage() {
  const { ready, authed, denied } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [tab, setTab] = useState<Tab>("wallet");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "warn"; text: string } | null>(null);

  const [wallet, setWallet] = useState<any>(null);
  const [topupAmount, setTopupAmount] = useState("100");
  const [topupBusy, setTopupBusy] = useState(false);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);

  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutNote, setPayoutNote] = useState("");
  const [payoutBusy, setPayoutBusy] = useState(false);
  const [payoutError, setPayoutError] = useState<any>(null);

  const [showCouponForm, setShowCouponForm] = useState(false);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<any>(null);
  const [cCode, setCCode] = useState("");
  const [cType, setCType] = useState<"percent" | "fixed">("percent");
  const [cValue, setCValue] = useState("");
  const [cCap, setCCap] = useState("");
  const [cExpires, setCExpires] = useState("");
  const [cLimit, setCLimit] = useState("10");
  const [cScope, setCScope] = useState<"all" | "course">("all");
  const [cCourseId, setCCourseId] = useState("");
  const [cActive, setCActive] = useState(true);

  const [paymentId, setPaymentId] = useState("");
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // طلب واحد مجمّع بدل ٤ طلبات (كل طلب لوحده بيدفع تكلفة دخول السيرفر)
      const b = await api<any>("/bundle?p=wallet,coupons,invoices,courses");
      const parts = b?.parts || {};
      setWallet(parts.wallet || {});
      setCoupons(parts.coupons?.coupons || []);
      setInvoices(parts.invoices?.invoices || []);
      setCourses(parts.courses?.courses || []);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const requestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setPayoutError(null);
    const amount = Number(payoutAmount);
    if (!amount || amount <= 0) {
      setNotice({ tone: "error", text: L("اكتب مبلغ صحيح أكبر من صفر.", "Write a valid amount above zero.") });
      return;
    }
    setPayoutBusy(true);
    try {
      const res = await api<any>("/wallet/payout", {
        method: "POST",
        body: { amount, note: payoutNote.trim(), idempotencyKey: newIdempotencyKey("payout") },
      });
      setNotice({
        tone: "ok",
        text: res.already ? L("طلب التحويل ده كان متسجل قبل كده.", "This payout request was already recorded.") : L("طلب التحويل اتسجل وهيراجعه فريق المنصة.", "The payout request is recorded and the platform team will review it."),
      });
      setPayoutAmount("");
      setPayoutNote("");
      const w = await api<any>("/wallet");
      setWallet(w);
    } catch (err) {
      setPayoutError(err);
      setNotice({ tone: "error", text: errorMessage(err) });
    } finally {
      setPayoutBusy(false);
    }
  };

  const [couponRowBusy, setCouponRowBusy] = useState("");
  const [couponRowError, setCouponRowError] = useState<any>(null);

  /** حالة الكوبون من الـAPI نفسه (usable / statusLabel) مش من active لوحده */
  const couponState = (c: any) => {
    const usable = c.usable !== undefined ? !!c.usable : c.active !== false;
    let label: string;
    if (locale === "ar") label = c.statusLabel || (usable ? "مفعّل" : "موقوف");
    else if (c.active === false) label = "Paused";
    else if (usable) label = "Active";
    else if (String(c.statusLabel || "").includes("منتهي")) label = "Expired";
    else if (String(c.statusLabel || "").includes("حدّه")) label = "Used up";
    else label = "Not usable";
    const tone = usable ? "ok" : c.active === false ? "default" : "warn";
    return { usable, label, tone };
  };

  const reloadCoupons = async () => {
    const cp = await api<any>("/coupons");
    setCoupons(cp.coupons || []);
  };

  const toggleCoupon = async (c: any) => {
    const id = String(c._id);
    setCouponRowBusy(id);
    setCouponRowError(null);
    try {
      await api<any>(`/coupons/${id}`, { method: "PATCH", body: { active: c.active === false } });
      await reloadCoupons();
    } catch (e) {
      setCouponRowError(e);
    } finally {
      setCouponRowBusy("");
    }
  };

  const removeCoupon = async (c: any) => {
    const id = String(c._id);
    const msg = locale === "ar"
      ? `تحذف كوبون ${c.code}؟ الحذف نهائي — الطلبة مش هيقدروا يستخدموه تاني.`
      : `Delete coupon ${c.code}? This cannot be undone — students will not be able to use it again.`;
    if (typeof window !== "undefined" && !window.confirm(msg)) return;
    setCouponRowBusy(id);
    setCouponRowError(null);
    try {
      await api<any>(`/coupons/${id}`, { method: "DELETE" });
      await reloadCoupons();
    } catch (e) {
      setCouponRowError(e);
    } finally {
      setCouponRowBusy("");
    }
  };

  const resetCouponForm = () => {
    setCCode("");
    setCType("percent");
    setCValue("");
    setCCap("");
    setCExpires("");
    setCLimit("10");
    setCScope("all");
    setCCourseId("");
    setCActive(true);
    setCouponError(null);
  };

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setCouponError(null);
    const v = Number(cValue);
    if (!cValue || !Number.isFinite(v) || v <= 0) {
      setNotice({ tone: "error", text: L("اكتب قيمة خصم أكبر من صفر — نسبة أو مبلغ.", "Write a discount above zero — a percentage or an amount.") });
      return;
    }
    if (cType === "percent" && v > 100) {
      setNotice({ tone: "error", text: L("النسبة مابتعديش ١٠٠٪.", "The percentage cannot exceed 100%.") });
      return;
    }
    setCouponBusy(true);
    try {
      const body: any = {
        code: cCode.trim().toUpperCase(),
        type: cType,
        value: Number(cValue),
        usageLimit: Number(cLimit) || 1,
        scope: cScope,
        active: cActive,
      };
      if (cCap !== "") body.cap = Number(cCap);
      if (cExpires) body.expiresAt = new Date(cExpires).toISOString();
      if (cScope === "course") body.courseId = cCourseId;
      await api<any>("/coupons", { method: "POST", body });
      setNotice({ tone: "ok", text: L("الكوبون اتعمل.", "The coupon is created.") });
      setShowCouponForm(false);
      resetCouponForm();
      const cp = await api<any>("/coupons");
      setCoupons(cp.coupons || []);
    } catch (err) {
      setCouponError(err);
      setNotice({ tone: "error", text: errorMessage(err) });
    } finally {
      setCouponBusy(false);
    }
  };

  const confirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setConfirmError(null);
    setConfirmBusy(true);
    try {
      const res = await api<any>("/payments/confirm", { method: "POST", body: { paymentId: paymentId.trim() } });
      setNotice({
        tone: "ok",
        text: res.already ? L("الدفعة كانت مؤكدة قبل كده.", "This payment was already confirmed.") : L(`الدفعة اتأكدت. الصافي: ${moneyLabel(res.wallet?.net ?? 0)}`, `The payment is confirmed. Net: ${moneyLabel(res.wallet?.net ?? 0)}`),
      });
      setPaymentId("");
      await load();
    } catch (err) {
      setConfirmError(err);
      setNotice({ tone: "error", text: errorMessage(err) });
    } finally {
      setConfirmBusy(false);
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("المدرس", "Teacher")}>{null}</Guard>;
  }
  if (loading) return <Loading text={L("بجيب بيانات المحفظة…", "Loading the wallet…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const entries: any[] = wallet?.entries || [];
  const payouts: any[] = wallet?.payouts || [];
  const topup = async () => {
    const amount = Number(topupAmount);
    if (!Number.isFinite(amount) || amount < 50) { setNotice({ tone: "error", text: L("أقل مبلغ للشحن ٥٠ جنيه.", "The smallest top-up is 50 EGP.") }); return; }
    setTopupBusy(true); setNotice(null);
    try {
      const res = await api<any>("/wallet/topup", { method: "POST", body: { amount, idempotencyKey: newIdempotencyKey("topup") } });
      const id = res?.intent?._id || res?.intent?.id;
      if (res?.checkoutUrl && /^https?:\/\//.test(String(res.checkoutUrl))) { window.location.href = res.checkoutUrl; return; }
      if (id) { window.location.href = `${"/manhaj-web"}/pay/?i=${id}`; return; }
      setNotice({ tone: "error", text: L("مقدرناش نعمل طلب الشحن.", "We could not create the top-up request.") });
    } catch (e: any) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setTopupBusy(false);
    }
  };

  const available = Number(wallet?.available || 0);

  return (
    <div className="stack">
      <PageHeader
        title={L("المحفظة والكوبونات", "Wallet and coupons")}
        subtitle={L("تابع مبيعاتك، اطلب تحويل أرباحك، واعمل كوبونات خصم لطلابك.", "Follow your sales, request a payout of your earnings, and create discount coupons for your students.")}
        actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <Tabs<Tab>
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "wallet", label: L("المحفظة والتحويلات", "Wallet and payouts") },
          { id: "coupons", label: L("الكوبونات", "Coupons") },
          { id: "invoices", label: L("الفواتير", "Invoices") },
        ]}
      />

      {tab === "wallet" && (
        <div className="stack">
          <div className="stat-grid">
            <Stat label={L("الرصيد الكلي", "Total balance")} value={`${moneyLabel(wallet?.balance)}`} hint={L("مجموع كل الحركات", "the sum of every entry")} accent />
            <Stat label={L("المتاح للتحويل", "Available for payout")} value={`${moneyLabel(wallet?.available)}`} hint={L("بعد خصم الطلبات المعلقة", "after the pending requests")} />
            <Stat label={L("محجوز في طلبات", "Held in requests")} value={`${moneyLabel(wallet?.held)}`} hint={L("طلبات قيد المراجعة", "requests under review")} />
            <Stat label={L("إجمالي المبيعات", "Total sales")} value={`${moneyLabel(wallet?.grossSales)}`} hint={`${L("عمولة المنصة", "Platform commission")}: ${moneyLabel(wallet?.commission)}`} />
          </div>

          {wallet?.transferConnected === false && (
            <Notice tone="warn">
              {L(wallet?.note || "", wallet?.noteEn || wallet?.note || "") || L("تحويل الأموال غير موصول حاليًا. طلبات التحويل بتتسجل للمراجعة والتسوية اليدوية.", "Money transfer is not connected yet. Payout requests are recorded for review and manual settlement.")}
            </Notice>
          )}

          <div className="grid-2" style={{ alignItems: "start" }}>
            <Card>
              <h2 className="card-title">{L("شحن المحفظة", "Top up the wallet")}</h2>
              <p className="card-sub" style={{ marginBottom: ".8rem" }}>{L("تشحن رصيد من بوابة الدفع — الرصيد بيزيد بعد تأكيد الدفع وبيتسجل في الدفتر.", "You top up through the payment gateway — the balance grows after the payment is confirmed and is recorded in the ledger.")}</p>
              <div className="stack-sm">
                <Field label={L("المبلغ (ج.م)", "Amount (EGP)")} hint={L("أقل مبلغ ٥٠ جنيه", "the smallest amount is 50 EGP")}>
                  <Input dir="ltr" type="number" min={50} step={10} value={topupAmount} onChange={(e) => setTopupAmount(e.target.value)} />
                </Field>
                <Button onClick={topup} disabled={topupBusy}>{topupBusy ? L("بيجهّز الدفع…", "Preparing the payment…") : L("اشحن وادفع", "Top up and pay")}</Button>
              </div>
            </Card>
            <Card>
              <h2 className="card-title">{L("طلب تحويل", "A payout request")}</h2>
              <p className="card-sub" style={{ marginBottom: ".8rem" }}>
                {L("المتاح للتحويل حاليًا:", "Available for payout right now:")} <strong>{moneyLabel(wallet?.available)}</strong>
              </p>
              <form onSubmit={requestPayout} className="stack-sm">
                <Field label={L("المبلغ (ج.م)", "Amount (EGP)")} error={fieldError(payoutError, "amount")}>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={available > 0 ? available : undefined}
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    placeholder={L("مثال: 500", "for example 500")}
                    required
                  />
                </Field>
                <Field label={L("ملاحظة (اختياري)", "Note (optional)")}>
                  <Textarea rows={2} value={payoutNote} onChange={(e) => setPayoutNote(e.target.value)} placeholder={L("اسم البنك أو المحفظة أو أي ملاحظة", "The bank or wallet name, or any note")} />
                </Field>
                <div className="form-actions">
                  <Button type="submit" disabled={payoutBusy || available <= 0}>
                    {payoutBusy ? L("بيتسجل…", "Recording…") : L("طلب تحويل", "Request a payout")}
                  </Button>
                  {available <= 0 && <span className="tiny muted">{L("مفيش رصيد متاح للتحويل حاليًا.", "Nothing is available for payout right now.")}</span>}
                </div>
              </form>
            </Card>

            <Card>
              <h2 className="card-title">{L("طلبات التحويل", "Payout requests")}</h2>
              <div style={{ marginTop: ".6rem" }}>
                {payouts.length === 0 ? (
                  <EmptyState title={L("مفيش طلبات تحويل", "No payout requests")}>{L("أول ما تعمل طلب تحويل هيظهر هنا بحالته.", "Once you request a payout it shows here with its status.")}</EmptyState>
                ) : (
                  <div className="table-wrap">
                    <table className="table" style={{ minWidth: 420 }}>
                      <thead>
                        <tr><th>{L("التاريخ", "Date")}</th><th>{L("المبلغ", "Amount")}</th><th>{L("الحالة", "Status")}</th><th>{L("ملاحظة", "Note")}</th></tr>
                      </thead>
                      <tbody>
                        {payouts.map((p) => (
                          <tr key={String(p._id)}>
                            <td className="small muted">{arDateTime(p.requestedAt)}</td>
                            <td className="tabular bold">{moneyLabel(p.amountEgp)}</td>
                            <td>
                              <Badge tone={p.status === "paid" ? "ok" : p.status === "rejected" ? "danger" : p.status === "approved" ? "brand" : "warn"}>
                                {PAYOUT_STATUS_LABEL[p.status] || p.status}
                              </Badge>
                            </td>
                            <td className="small muted">{p.note || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </Card>
          </div>

          <Card>
            <h2 className="card-title">{L("آخر الحركات المالية", "Recent ledger entries")}</h2>
            <div style={{ marginTop: ".6rem" }}>
              {entries.length === 0 ? (
                <EmptyState title={L("مفيش حركات مالية لسه", "No entries yet")}>{L("الحركات بتتسجل أول ما يدفع طالب في كورس.", "Entries are recorded as soon as a student pays for a course.")}</EmptyState>
              ) : (
                <div className="table-wrap">
                  <table className="table" style={{ minWidth: 520 }}>
                    <thead>
                      <tr><th>{L("التاريخ", "Date")}</th><th>{L("النوع", "Type")}</th><th>{L("المبلغ", "Amount")}</th><th>{L("البيان", "Description")}</th></tr>
                    </thead>
                    <tbody>
                      {entries.map((en) => (
                        <tr key={String(en._id)}>
                          <td className="small muted">{arDateTime(en.at || en.createdAt)}</td>
                          <td><Badge tone={en.type === "sale" ? "ok" : en.type === "commission" || en.type === "payout" ? "warn" : "default"}>{(locale === "ar" ? LEDGER_TYPE_LABEL[en.type] : LEDGER_TYPE_LABEL_EN[en.type]) || en.type}</Badge></td>
                          <td className={`tabular bold ${Number(en.amountEgp) < 0 ? "muted" : "ok"}`} style={Number(en.amountEgp) < 0 ? undefined : { color: "var(--ok)" }}>
                            {Number(en.amountEgp) < 0 ? "−" : "+"}{moneyLabel(Math.abs(Number(en.amountEgp || 0)))}
                          </td>
                          <td className="small muted">{systemTextLabel(en.note, locale) || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === "coupons" && (
        <div className="stack">
          <Card>
            <div className="row-between">
              <div>
                <h2 className="card-title">{L("كوبونات الخصم", "Discount coupons")}</h2>
                <p className="card-sub">{L("كوبونات بالنسبة أو بمبلغ ثابت، على كل الكورسات أو كورس محدد.", "Coupons by percentage or a fixed amount, on every course or one course.")}</p>
              </div>
              <Button onClick={() => { setShowCouponForm((v) => !v); if (showCouponForm) resetCouponForm(); }}>
                {showCouponForm ? L("إلغاء", "Cancel") : L("كوبون جديد", "New coupon")}
              </Button>
            </div>
          </Card>

          {showCouponForm && (
            <Card>
              <form onSubmit={createCoupon} className="stack-sm">
                <div className="form-grid">
                  <Field label={L("كود الكوبون", "Coupon code")} error={fieldError(couponError, "code")}>
                    <Input value={cCode} onChange={(e) => setCCode(e.target.value.toUpperCase())} placeholder="NOOR10" dir="ltr" required />
                  </Field>
                  <Field label={L("نوع الخصم", "Discount type")}>
                    <Select value={cType} onChange={(e) => setCType(e.target.value as "percent" | "fixed")}>
                      <option value="percent">{L("نسبة مئوية ٪", "A percentage %")}</option>
                      <option value="fixed">{L("مبلغ ثابت ج.م", "A fixed amount (EGP)")}</option>
                    </Select>
                  </Field>
                  <Field label={cType === "percent" ? L("النسبة ٪", "Percentage %") : L("المبلغ (ج.م)", "Amount (EGP)")} error={fieldError(couponError, "value")}>
                    <Input type="number" min="0.01" step="0.01" value={cValue} onChange={(e) => setCValue(e.target.value)} required />
                  </Field>
                  {cType === "percent" && (
                    <Field label={L("أقصى خصم (ج.م، اختياري)", "Maximum discount (EGP, optional)")}>
                      <Input type="number" min="0" value={cCap} onChange={(e) => setCCap(e.target.value)} placeholder={L("بدون سقف", "no cap")} />
                    </Field>
                  )}
                  <Field label={L("عدد الاستخدامات", "Number of uses")}>
                    <Input type="number" min="1" value={cLimit} onChange={(e) => setCLimit(e.target.value)} required />
                  </Field>
                  <Field label={L("تاريخ الانتهاء (اختياري)", "Expiry date (optional)")}>
                    <Input type="datetime-local" value={cExpires} onChange={(e) => setCExpires(e.target.value)} />
                  </Field>
                  <Field label={L("يطبّق على", "Applies to")}>
                    <Select value={cScope} onChange={(e) => setCScope(e.target.value as "all" | "course")}>
                      <option value="all">{L("كل الكورسات", "Every course")}</option>
                      <option value="course">{L("كورس محدد", "One course")}</option>
                    </Select>
                  </Field>
                  {cScope === "course" && (
                    <Field label={L("الكورس", "Course")} error={fieldError(couponError, "courseId")}>
                      <Select value={cCourseId} onChange={(e) => setCCourseId(e.target.value)} required>
                        <option value="">{L("اختار الكورس", "Pick the course")}</option>
                        {courses.map((c) => <option key={String(c.id || c._id)} value={String(c.id || c._id)}>{c.title}</option>)}
                      </Select>
                    </Field>
                  )}
                </div>
                <label className="row small" style={{ cursor: "pointer" }}>
                  <input type="checkbox" checked={cActive} onChange={(e) => setCActive(e.target.checked)} />
                  الكوبون مفعّل
                </label>
                <div className="form-actions">
                  <Button type="submit" disabled={couponBusy}>{couponBusy ? L("بيتحفظ…", "Saving…") : L("حفظ الكوبون", "Save the coupon")}</Button>
                  <Button type="button" variant="ghost" onClick={() => { setShowCouponForm(false); resetCouponForm(); }}>{L("إلغاء", "Cancel")}</Button>
                </div>
              </form>
            </Card>
          )}

          {coupons.length === 0 ? (
            <EmptyState title={L("مفيش كوبونات لسه", "No coupons yet")} action={<Button size="sm" onClick={() => setShowCouponForm(true)}>{L("اعمل أول كوبون", "Create the first coupon")}</Button>}>
              الكوبونات بتساعدك تجذب طلاب جداد أو تكافئ طلابك الحاليين.
            </EmptyState>
          ) : (
            <Card>
              <div className="table-wrap">
                <table className="table" style={{ minWidth: 620 }}>
                  <thead>
                    <tr><th>{L("الكود", "Code")}</th><th>{L("الخصم", "Discount")}</th><th>{L("النطاق", "Scope")}</th><th>{L("الاستخدام", "Uses")}</th><th>{L("الانتهاء", "Expiry")}</th><th>{L("الحالة", "Status")}</th><th>{L("إجراءات", "Actions")}</th></tr>
                  </thead>
                  <tbody>
                    {coupons.map((c) => (
                      <tr key={String(c._id)}>
                        <td><span className="code-inline">{c.code}</span></td>
                        <td>
                          {c.type === "percent" ? `${num(c.value)}٪` : `${moneyLabel(c.value)}`}
                          {c.cap ? <span className="tiny muted"> (بحد أقصى {moneyLabel(c.cap)})</span> : null}
                        </td>
                        <td className="small">
                          {c.scope === "course"
                            ? (courses.find((x) => String(x.id || x._id) === String(c.courseId))?.title || L("كورس محدد", "one course"))
                            : L("كل الكورسات", "every course")}
                        </td>
                        <td className="tabular small">{num(c.usedCount || 0)} / {num(c.usageLimit || 0)}</td>
                        <td className="small muted">{c.expiresAt ? arDate(c.expiresAt) : L("بدون انتهاء", "no expiry")}</td>
                        <td>
                          <Badge tone={couponState(c).tone as any}>{couponState(c).label}</Badge>
                        </td>
                        <td>
                          <div className="row" style={{ gap: ".3rem", flexWrap: "wrap" }}>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={couponRowBusy === String(c._id)}
                              onClick={() => toggleCoupon(c)}
                            >
                              {c.active === false ? (locale === "ar" ? "تشغيل" : "Enable") : (locale === "ar" ? "إيقاف" : "Pause")}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={couponRowBusy === String(c._id)}
                              onClick={() => removeCoupon(c)}
                            >
                              {locale === "ar" ? "حذف" : "Delete"}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === "invoices" && (
        <div className="stack">
          <PendingPayments onDone={load} />
          <div className="grid-2" style={{ alignItems: "start" }}>
            <Card>
              <h2 className="card-title">{L("تأكيد دفعة", "Confirm a payment")}</h2>
              <p className="card-sub" style={{ marginBottom: ".8rem" }}>
                لو الدفع تم يدويًا (كاش أو تحويل) وأكّدته مع الطالب، دخّل رقم الدفعة هنا عشان تتسجل في الفواتير والمحفظة.
              </p>
              <form onSubmit={confirmPayment} className="stack-sm">
                <Field label={L("رقم الدفعة (Payment ID)", "Payment ID")} error={fieldError(confirmError, "paymentId")}>
                  <Input value={paymentId} onChange={(e) => setPaymentId(e.target.value)} placeholder="مثال: 6a3f…" dir="ltr" required />
                </Field>
                <div className="form-actions">
                  <Button type="submit" disabled={confirmBusy || !paymentId.trim()}>
                    {confirmBusy ? L("بيتأكد…", "Confirming…") : L("تأكيد الدفعة", "Confirm the payment")}
                  </Button>
                </div>
              </form>
            </Card>

            <Card>
              <h2 className="card-title">{L("ملخص الفواتير", "Invoice summary")}</h2>
              <dl className="kv" style={{ marginTop: ".6rem" }}>
                <dt>{L("عدد الفواتير", "Invoices")}</dt><dd>{num(invoices.length)}</dd>
                <dt>{L("المدفوع", "Paid")}</dt><dd>{num(invoices.filter((i) => i.status === "paid").length)}</dd>
                <dt>{L("المعلق", "Pending")}</dt><dd>{num(invoices.filter((i) => i.status === "pending").length)}</dd>
                <dt>{L("إجمالي القيمة", "Total value")}</dt><dd>{moneyLabel(invoices.reduce((n, i) => n + Number(i.amount || 0), 0))}</dd>
              </dl>
            </Card>
          </div>

          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="card-title" style={{ marginBottom: 0 }}>{L("فواتير الأكاديمية", "Academy invoices")}</h2>
              <Badge>{num(invoices.length)} فاتورة</Badge>
            </div>
            {invoices.length === 0 ? (
              <EmptyState title={L("مفيش فواتير لسه", "No invoices yet")}>{L("الفواتير بتظهر تلقائيًا أول ما الطلاب يشتروا كورسات.", "Invoices appear automatically once students buy courses.")}</EmptyState>
            ) : (
              <div className="table-wrap">
                <table className="table" style={{ minWidth: 500 }}>
                  <thead>
                    <tr><th>{L("التاريخ", "Date")}</th><th>{L("البيان", "Description")}</th><th>{L("المبلغ", "Amount")}</th><th>{L("الحالة", "Status")}</th></tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={String(inv._id)}>
                        <td className="small muted">{arDate(inv.createdAt)}</td>
                        <td>{inv.title || L("اشتراك كورس", "Course subscription")}</td>
                        <td className="tabular bold">{moneyLabel(inv.amount)}</td>
                        <td>
                          <Badge tone={inv.status === "paid" ? "ok" : inv.status === "failed" || inv.status === "refunded" ? "danger" : "warn"}>
                            {(locale === "ar" ? PAYMENT_STATUS_LABEL[inv.status] : PAYMENT_STATUS_LABEL_EN[inv.status]) || inv.status || "—"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      <p className="tiny muted">
        {L("محتاج تعدل باقة أكاديميتك؟", "Need to change your academy plan?")} <Link href="/plans" style={{ color: "var(--brand)" }} className="bold">{L("شوف الباقات", "See the plans")}</Link>
      </p>
    </div>
  );
}


/** طلبات الدفع المعلّقة: الطالب بيطلب، والمدرس بيأكد بضغطة */
function PendingPayments({ onDone }: { onDone: () => void }) {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [items, setItems] = React.useState<any[]>([]);
  const [busy, setBusy] = React.useState<string>("");
  const [note, setNote] = React.useState<string>("");
  const loadPays = React.useCallback(async () => {
    try {
      const res = await api<any>("/payments");
      setItems((res.payments || []).filter((p: any) => p.status === "pending"));
    } catch { /* المحفظة بتشتغل عادي */ }
  }, []);
  React.useEffect(() => { loadPays(); }, [loadPays]);
  const confirm = async (id: string) => {
    setBusy(id); setNote("");
    try {
      await api<any>("/payments/confirm", { method: "POST", body: { paymentId: id } });
      setNote(L("الدفعة اتأكدت والكورس اتفتح للطالب.", "The payment is confirmed and the course is open to the student."));
      await new Promise((r) => setTimeout(r, 700));
      await loadPays();
      onDone();
    } catch (e) { setNote(errorMessage(e)); } finally { setBusy(""); }
  };
  return (
    <Card>
      <div className="row-between">
        <h2 className="card-title" style={{ marginBottom: 0 }}>{L("طلبات بانتظار التأكيد", "Requests waiting for confirmation")}</h2>
        <Badge tone={items.length ? "warn" : "ok"}>{items.length ? L(`${num(items.length)} طلب`, `${num(items.length)} requests`) : L("مفيش طلبات", "No requests")}</Badge>
      </div>
      {note && <Notice tone="ok">{note}</Notice>}
      {items.length === 0 ? (
        <p className="small muted" style={{ marginTop: ".5rem" }}>{L("لما طالب يطلب اشتراك، الطلب بيظهر هنا وتأكيده بيفتح الكورس له.", "When a student asks to subscribe the request shows here, and confirming it opens the course for them.")}</p>
      ) : (
        <div className="stack-sm" style={{ marginTop: ".6rem" }}>
          {items.map((p) => (
            <div key={p.id} className="item-edit" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
              <div>
                <strong className="small">{p.studentName} — {p.courseTitle}</strong>
                <div className="tiny muted">{moneyLabel(p.amount)} · {p.method === "instapay" ? L("إنستاباي", "InstaPay") : p.method} · {p.reference}</div>
              </div>
              <Button size="sm" onClick={() => confirm(p.id)} disabled={busy === p.id}>
                {busy === p.id ? L("بيتأكد…", "Confirming…") : L("تأكيد الدفع وفتح الكورس", "Confirm the payment and open the course")}
              </Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
