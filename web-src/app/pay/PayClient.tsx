"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, errorMessage, getStoredAuth, BASE_PATH } from "@/lib/api";
import { Badge, Button, Card, ErrorBox, Loading, Notice } from "@/components/ui";
import { moneyLabel } from "@/lib/format";
import { useT } from "@/lib/i18n/provider";

type Any = any;

const STATUS_LABEL: Record<string, { ar: string; en: string }> = {
  pending: { ar: "بانتظار الدفع", en: "Awaiting payment" },
  authorized: { ar: "متحقق منه", en: "Authorised" },
  paid: { ar: "مدفوع", en: "Paid" },
  failed: { ar: "فشل", en: "Failed" },
  refunded: { ar: "مسترجع", en: "Refunded" },
  expired: { ar: "انتهت صلاحيته", en: "Expired" },
  canceled: { ar: "ملغي", en: "Cancelled" },
};

export default function PayClient() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const params = useSearchParams();
  const intentId = params.get("i") || "";
  const [intent, setIntent] = useState<Any>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const auth = getStoredAuth();

  const load = useCallback(async () => {
    if (!intentId) { setErr(L("مفيش عملية دفع في اللينك.", "There's no payment in this link.")); setLoading(false); return; }
    try {
      const res = await api<Any>(`/payments/intents/${intentId}`);
      setIntent(res.intent);
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [intentId]);

  useEffect(() => { load(); }, [load]);

  const payMock = async () => {
    if (!intent?.providerRef) return;
    setBusy(true); setErr(""); setMsg("");
    try {
      const res = await api<Any>(`/payments/mock/${intent.providerRef}/settle`, { method: "POST", body: { status: "paid" } });
      setMsg(res?.duplicated ? L("الدفعة دي كانت متسجلة قبل كده — مفيش تحصيل مكرر.", "This payment was already recorded — nothing was charged twice.") : L("تم الدفع ✓", "Paid ✓"));
      // الحالة بترجع من رد الـsettle نفسه — مش من قراءة ممكن تكون متخزنة
      if (res?.intent) setIntent({ ...res.intent, amount: res.intent.amount ?? (res.intent.amountPiastres || 0) / 100 });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!auth?.token) {
    return (
      <div className="page-narrow" style={{ padding: "2rem 1rem" }}>
        <Card>
          <h1 className="card-title">{L("محتاج تسجل دخول الأول", "You need to sign in first")}</h1>
          <Link className="btn btn-primary" href={`/auth/?next=${encodeURIComponent(`/pay/?i=${intentId}`)}`}>{L("دخول", "Sign in")}</Link>
        </Card>
      </div>
    );
  }
  if (loading) return <Loading />;

  const courseLink = intent?.kind === "course" || intent?.kind === "course_monthly"
    ? `${BASE_PATH}/course/?id=${intent.refId}&t=${auth.tenantSlug || ""}`
    : null;

  return (
    <div className="page-narrow" style={{ padding: "2rem 1rem" }}>
      <Card>
        <div className="row-between">
          <h1 className="card-title" style={{ margin: 0 }}>{L("إتمام الدفع", "Complete the payment")}</h1>
          <Badge tone={intent?.status === "paid" ? "ok" : intent?.status === "pending" ? "warn" : "danger"}>
            {STATUS_LABEL[intent?.status || ""] ? L(STATUS_LABEL[intent?.status || ""].ar, STATUS_LABEL[intent?.status || ""].en) : intent?.status}
          </Badge>
        </div>

        {err && <ErrorBox message={err} />}
        {msg && <Notice tone="ok">{msg}</Notice>}

        {intent && (
          <div className="stack-sm" style={{ marginTop: ".8rem" }}>
            <p className="small" style={{ margin: 0 }}>{intent.description}</p>
            {Number(intent.discount || 0) > 0 && (
              <p className="small muted" style={{ margin: 0 }}>
                {L("خصم كوبون", "Coupon discount")} {intent.couponCode ? `(${intent.couponCode})` : ""}: {moneyLabel(intent.discount)}
              </p>
            )}
            <p style={{ fontSize: "1.6rem", fontWeight: 700, margin: ".2rem 0" }}>{moneyLabel(intent.amount)}</p>

            {intent.status === "paid" ? (
              <div className="stack-sm">
                <Notice tone="ok">{L("الدفعة اتسجلت والصلاحية اتفعلت. الفاتورة موجودة في حسابك.", "The payment was recorded and access is active. The receipt is in your account.")}</Notice>
                {courseLink && <Link className="btn btn-primary btn-block" href={courseLink}>{L("ارجع للكورس", "Back to the course")}</Link>}
                <Link className="btn btn-ghost btn-block" href="/learn/">{L("كورساتي", "My courses")}</Link>
              </div>
            ) : intent.status === "pending" ? (
              <div className="stack-sm">
                {intent.provider === "mock" ? (
                  <>
                    <Notice tone="warn">{L("ده وضع تجريبي (test) — مفيش فلوس بتتحصل. الزرار ده بيمشي على نفس مسار تأكيد الدفع الموقّع.", "This is test mode — no money is charged. This button runs through the same signed payment-confirmation path.")}</Notice>
                    <Button className="btn-block" onClick={payMock} disabled={busy}>
                      {busy ? L("بيتم الدفع…", "Paying…") : L("ادفع الآن (تجريبي)", "Pay now (test)")}
                    </Button>
                  </>
                ) : intent.checkoutUrl ? (
                  <a className="btn btn-primary btn-block" href={intent.checkoutUrl}>{L("روح لصفحة الدفع", "Go to the checkout")}</a>
                ) : (
                  <Notice tone="warn">{L("الدفع بيتم عن طريق الأكاديمية — كلّم المدرس لو محتاج مساعدة.", "Payment is handled by the academy — contact your teacher if you need help.")}</Notice>
                )}
                {courseLink && <Link className="btn btn-ghost btn-block" href={courseLink}>{L("رجوع", "Back")}</Link>}
              </div>
            ) : (
              <div className="stack-sm">
                <Notice tone="error">{L("العملية دي مش مكتملة. تقدر تعمل طلب جديد.", "This payment isn't complete. You can start a new one.")}</Notice>
                {courseLink && <Link className="btn btn-primary btn-block" href={courseLink}>{L("رجوع للكورس", "Back to the course")}</Link>}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
