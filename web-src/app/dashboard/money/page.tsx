"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage, fieldError, newIdempotencyKey } from "@/lib/api";
import { LEDGER_TYPE_LABEL, PAYMENT_STATUS_LABEL, PAYOUT_STATUS_LABEL, arDate, arDateTime, money, moneyLabel, num } from "@/lib/format";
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
      setNotice({ tone: "error", text: "اكتب مبلغ صحيح أكبر من صفر." });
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
        text: res.already ? "طلب التحويل ده كان متسجل قبل كده." : "طلب التحويل اتسجل وهيراجعه فريق المنصة.",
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
      setNotice({ tone: "error", text: "اكتب قيمة خصم أكبر من صفر — نسبة أو مبلغ." });
      return;
    }
    if (cType === "percent" && v > 100) {
      setNotice({ tone: "error", text: "النسبة مابتعديش ١٠٠٪." });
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
      setNotice({ tone: "ok", text: "الكوبون اتعمل." });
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
        text: res.already ? "الدفعة كانت مؤكدة قبل كده." : `الدفعة اتأكدت. الصافي: ${moneyLabel(res.wallet?.net ?? 0)}`,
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
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel="المدرس">{null}</Guard>;
  }
  if (loading) return <Loading text="بجيب بيانات المحفظة…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const entries: any[] = wallet?.entries || [];
  const payouts: any[] = wallet?.payouts || [];
  const topup = async () => {
    const amount = Number(topupAmount);
    if (!Number.isFinite(amount) || amount < 50) { setNotice({ tone: "error", text: "أقل مبلغ للشحن ٥٠ جنيه." }); return; }
    setTopupBusy(true); setNotice(null);
    try {
      const res = await api<any>("/wallet/topup", { method: "POST", body: { amount, idempotencyKey: newIdempotencyKey("topup") } });
      const id = res?.intent?._id || res?.intent?.id;
      if (res?.checkoutUrl && /^https?:\/\//.test(String(res.checkoutUrl))) { window.location.href = res.checkoutUrl; return; }
      if (id) { window.location.href = `${"/manhaj-web"}/pay/?i=${id}`; return; }
      setNotice({ tone: "error", text: "مقدرناش نعمل طلب الشحن." });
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
        title="المحفظة والكوبونات"
        subtitle="تابع مبيعاتك، اطلب تحويل أرباحك، واعمل كوبونات خصم لطلابك."
        actions={<Button variant="ghost" onClick={load}>تحديث</Button>}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <Tabs<Tab>
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "wallet", label: "المحفظة والتحويلات" },
          { id: "coupons", label: "الكوبونات" },
          { id: "invoices", label: "الفواتير" },
        ]}
      />

      {tab === "wallet" && (
        <div className="stack">
          <div className="stat-grid">
            <Stat label="الرصيد الكلي" value={`${moneyLabel(wallet?.balance)}`} hint="مجموع كل الحركات" accent />
            <Stat label="المتاح للتحويل" value={`${moneyLabel(wallet?.available)}`} hint="بعد خصم الطلبات المعلقة" />
            <Stat label="محجوز في طلبات" value={`${moneyLabel(wallet?.held)}`} hint="طلبات قيد المراجعة" />
            <Stat label="إجمالي المبيعات" value={`${moneyLabel(wallet?.grossSales)}`} hint={`عمولة المنصة: ${moneyLabel(wallet?.commission)}`} />
          </div>

          {wallet?.transferConnected === false && (
            <Notice tone="warn">
              {wallet?.note || "تحويل الأموال غير موصول حاليًا. طلبات التحويل بتتسجل للمراجعة والتسوية اليدوية."}
            </Notice>
          )}

          <div className="grid-2" style={{ alignItems: "start" }}>
            <Card>
              <h2 className="card-title">شحن المحفظة</h2>
              <p className="card-sub" style={{ marginBottom: ".8rem" }}>تشحن رصيد من بوابة الدفع — الرصيد بيزيد بعد تأكيد الدفع وبيتسجل في الدفتر.</p>
              <div className="stack-sm">
                <Field label="المبلغ (ج.م)" hint="أقل مبلغ ٥٠ جنيه">
                  <Input dir="ltr" type="number" min={50} step={10} value={topupAmount} onChange={(e) => setTopupAmount(e.target.value)} />
                </Field>
                <Button onClick={topup} disabled={topupBusy}>{topupBusy ? "بيجهّز الدفع…" : "اشحن وادفع"}</Button>
              </div>
            </Card>
            <Card>
              <h2 className="card-title">طلب تحويل</h2>
              <p className="card-sub" style={{ marginBottom: ".8rem" }}>
                المتاح للتحويل حاليًا: <strong>{moneyLabel(wallet?.available)}</strong>
              </p>
              <form onSubmit={requestPayout} className="stack-sm">
                <Field label="المبلغ (ج.م)" error={fieldError(payoutError, "amount")}>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={available > 0 ? available : undefined}
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    placeholder="مثال: 500"
                    required
                  />
                </Field>
                <Field label="ملاحظة (اختياري)">
                  <Textarea rows={2} value={payoutNote} onChange={(e) => setPayoutNote(e.target.value)} placeholder="اسم البنك أو المحفظة أو أي ملاحظة" />
                </Field>
                <div className="form-actions">
                  <Button type="submit" disabled={payoutBusy || available <= 0}>
                    {payoutBusy ? "بيتسجل…" : "طلب تحويل"}
                  </Button>
                  {available <= 0 && <span className="tiny muted">مفيش رصيد متاح للتحويل حاليًا.</span>}
                </div>
              </form>
            </Card>

            <Card>
              <h2 className="card-title">طلبات التحويل</h2>
              <div style={{ marginTop: ".6rem" }}>
                {payouts.length === 0 ? (
                  <EmptyState title="مفيش طلبات تحويل">أول ما تعمل طلب تحويل هيظهر هنا بحالته.</EmptyState>
                ) : (
                  <div className="table-wrap">
                    <table className="table" style={{ minWidth: 420 }}>
                      <thead>
                        <tr><th>التاريخ</th><th>المبلغ</th><th>الحالة</th><th>ملاحظة</th></tr>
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
            <h2 className="card-title">آخر الحركات المالية</h2>
            <div style={{ marginTop: ".6rem" }}>
              {entries.length === 0 ? (
                <EmptyState title="مفيش حركات مالية لسه">الحركات بتتسجل أول ما يدفع طالب في كورس.</EmptyState>
              ) : (
                <div className="table-wrap">
                  <table className="table" style={{ minWidth: 520 }}>
                    <thead>
                      <tr><th>التاريخ</th><th>النوع</th><th>المبلغ</th><th>البيان</th></tr>
                    </thead>
                    <tbody>
                      {entries.map((en) => (
                        <tr key={String(en._id)}>
                          <td className="small muted">{arDateTime(en.at || en.createdAt)}</td>
                          <td><Badge tone={en.type === "sale" ? "ok" : en.type === "commission" || en.type === "payout" ? "warn" : "default"}>{LEDGER_TYPE_LABEL[en.type] || en.type}</Badge></td>
                          <td className={`tabular bold ${Number(en.amountEgp) < 0 ? "muted" : "ok"}`} style={Number(en.amountEgp) < 0 ? undefined : { color: "var(--ok)" }}>
                            {Number(en.amountEgp) < 0 ? "−" : "+"}{moneyLabel(Math.abs(Number(en.amountEgp || 0)))}م
                          </td>
                          <td className="small muted">{en.note || "—"}</td>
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
                <h2 className="card-title">كوبونات الخصم</h2>
                <p className="card-sub">كوبونات بالنسبة أو بمبلغ ثابت، على كل الكورسات أو كورس محدد.</p>
              </div>
              <Button onClick={() => { setShowCouponForm((v) => !v); if (showCouponForm) resetCouponForm(); }}>
                {showCouponForm ? "إلغاء" : "كوبون جديد"}
              </Button>
            </div>
          </Card>

          {showCouponForm && (
            <Card>
              <form onSubmit={createCoupon} className="stack-sm">
                <div className="form-grid">
                  <Field label="كود الكوبون" error={fieldError(couponError, "code")}>
                    <Input value={cCode} onChange={(e) => setCCode(e.target.value.toUpperCase())} placeholder="NOOR10" dir="ltr" required />
                  </Field>
                  <Field label="نوع الخصم">
                    <Select value={cType} onChange={(e) => setCType(e.target.value as "percent" | "fixed")}>
                      <option value="percent">نسبة مئوية ٪</option>
                      <option value="fixed">مبلغ ثابت ج.م</option>
                    </Select>
                  </Field>
                  <Field label={cType === "percent" ? "النسبة ٪" : "المبلغ (ج.م)"} error={fieldError(couponError, "value")}>
                    <Input type="number" min="0.01" step="0.01" value={cValue} onChange={(e) => setCValue(e.target.value)} required />
                  </Field>
                  {cType === "percent" && (
                    <Field label="أقصى خصم (ج.م، اختياري)">
                      <Input type="number" min="0" value={cCap} onChange={(e) => setCCap(e.target.value)} placeholder="بدون سقف" />
                    </Field>
                  )}
                  <Field label="عدد الاستخدامات">
                    <Input type="number" min="1" value={cLimit} onChange={(e) => setCLimit(e.target.value)} required />
                  </Field>
                  <Field label="تاريخ الانتهاء (اختياري)">
                    <Input type="datetime-local" value={cExpires} onChange={(e) => setCExpires(e.target.value)} />
                  </Field>
                  <Field label="يطبّق على">
                    <Select value={cScope} onChange={(e) => setCScope(e.target.value as "all" | "course")}>
                      <option value="all">كل الكورسات</option>
                      <option value="course">كورس محدد</option>
                    </Select>
                  </Field>
                  {cScope === "course" && (
                    <Field label="الكورس" error={fieldError(couponError, "courseId")}>
                      <Select value={cCourseId} onChange={(e) => setCCourseId(e.target.value)} required>
                        <option value="">اختار الكورس</option>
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
                  <Button type="submit" disabled={couponBusy}>{couponBusy ? "بيتحفظ…" : "حفظ الكوبون"}</Button>
                  <Button type="button" variant="ghost" onClick={() => { setShowCouponForm(false); resetCouponForm(); }}>إلغاء</Button>
                </div>
              </form>
            </Card>
          )}

          {coupons.length === 0 ? (
            <EmptyState title="مفيش كوبونات لسه" action={<Button size="sm" onClick={() => setShowCouponForm(true)}>اعمل أول كوبون</Button>}>
              الكوبونات بتساعدك تجذب طلاب جداد أو تكافئ طلابك الحاليين.
            </EmptyState>
          ) : (
            <Card>
              <div className="table-wrap">
                <table className="table" style={{ minWidth: 620 }}>
                  <thead>
                    <tr><th>الكود</th><th>الخصم</th><th>النطاق</th><th>الاستخدام</th><th>الانتهاء</th><th>الحالة</th><th>إجراءات</th></tr>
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
                            ? (courses.find((x) => String(x.id || x._id) === String(c.courseId))?.title || "كورس محدد")
                            : "كل الكورسات"}
                        </td>
                        <td className="tabular small">{num(c.usedCount || 0)} / {num(c.usageLimit || 0)}</td>
                        <td className="small muted">{c.expiresAt ? arDate(c.expiresAt) : "بدون انتهاء"}</td>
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
              <h2 className="card-title">تأكيد دفعة</h2>
              <p className="card-sub" style={{ marginBottom: ".8rem" }}>
                لو الدفع تم يدويًا (كاش أو تحويل) وأكّدته مع الطالب، دخّل رقم الدفعة هنا عشان تتسجل في الفواتير والمحفظة.
              </p>
              <form onSubmit={confirmPayment} className="stack-sm">
                <Field label="رقم الدفعة (Payment ID)" error={fieldError(confirmError, "paymentId")}>
                  <Input value={paymentId} onChange={(e) => setPaymentId(e.target.value)} placeholder="مثال: 6a3f…" dir="ltr" required />
                </Field>
                <div className="form-actions">
                  <Button type="submit" disabled={confirmBusy || !paymentId.trim()}>
                    {confirmBusy ? "بيتأكد…" : "تأكيد الدفعة"}
                  </Button>
                </div>
              </form>
            </Card>

            <Card>
              <h2 className="card-title">ملخص الفواتير</h2>
              <dl className="kv" style={{ marginTop: ".6rem" }}>
                <dt>عدد الفواتير</dt><dd>{num(invoices.length)}</dd>
                <dt>المدفوع</dt><dd>{num(invoices.filter((i) => i.status === "paid").length)}</dd>
                <dt>المعلق</dt><dd>{num(invoices.filter((i) => i.status === "pending").length)}</dd>
                <dt>إجمالي القيمة</dt><dd>{moneyLabel(invoices.reduce((n, i) => n + Number(i.amount || 0), 0))}م</dd>
              </dl>
            </Card>
          </div>

          <Card>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <h2 className="card-title" style={{ marginBottom: 0 }}>فواتير الأكاديمية</h2>
              <Badge>{num(invoices.length)} فاتورة</Badge>
            </div>
            {invoices.length === 0 ? (
              <EmptyState title="مفيش فواتير لسه">الفواتير بتظهر تلقائيًا أول ما الطلاب يشتروا كورسات.</EmptyState>
            ) : (
              <div className="table-wrap">
                <table className="table" style={{ minWidth: 500 }}>
                  <thead>
                    <tr><th>التاريخ</th><th>البيان</th><th>المبلغ</th><th>الحالة</th></tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={String(inv._id)}>
                        <td className="small muted">{arDate(inv.createdAt)}</td>
                        <td>{inv.title || "اشتراك كورس"}</td>
                        <td className="tabular bold">{moneyLabel(inv.amount)}</td>
                        <td>
                          <Badge tone={inv.status === "paid" ? "ok" : inv.status === "failed" || inv.status === "refunded" ? "danger" : "warn"}>
                            {PAYMENT_STATUS_LABEL[inv.status] || inv.status || "—"}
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
        محتاج تعدل باقة أكاديميتك؟ <Link href="/plans" style={{ color: "var(--brand)" }} className="bold">شوف الباقات</Link>
      </p>
    </div>
  );
}


/** طلبات الدفع المعلّقة: الطالب بيطلب، والمدرس بيأكد بضغطة */
function PendingPayments({ onDone }: { onDone: () => void }) {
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
      setNote("الدفعة اتأكدت والكورس اتفتح للطالب.");
      await new Promise((r) => setTimeout(r, 700));
      await loadPays();
      onDone();
    } catch (e) { setNote(errorMessage(e)); } finally { setBusy(""); }
  };
  return (
    <Card>
      <div className="row-between">
        <h2 className="card-title" style={{ marginBottom: 0 }}>طلبات بانتظار التأكيد</h2>
        <Badge tone={items.length ? "warn" : "ok"}>{items.length ? `${num(items.length)} طلب` : "مفيش طلبات"}</Badge>
      </div>
      {note && <Notice tone="ok">{note}</Notice>}
      {items.length === 0 ? (
        <p className="small muted" style={{ marginTop: ".5rem" }}>لما طالب يطلب اشتراك، الطلب بيظهر هنا وتأكيده بيفتح الكورس له.</p>
      ) : (
        <div className="stack-sm" style={{ marginTop: ".6rem" }}>
          {items.map((p) => (
            <div key={p.id} className="item-edit" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
              <div>
                <strong className="small">{p.studentName} — {p.courseTitle}</strong>
                <div className="tiny muted">{moneyLabel(p.amount)} · {p.method === "instapay" ? "إنستاباي" : p.method} · {p.reference}</div>
              </div>
              <Button size="sm" onClick={() => confirm(p.id)} disabled={busy === p.id}>
                {busy === p.id ? "بيتأكد…" : "تأكيد الدفع وفتح الكورس"}
              </Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
