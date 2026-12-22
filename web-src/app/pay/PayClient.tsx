"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, errorMessage, getStoredAuth, BASE_PATH } from "@/lib/api";
import { Badge, Button, Card, ErrorBox, Loading, Notice } from "@/components/ui";
import { moneyLabel } from "@/lib/format";

type Any = any;

const STATUS_LABEL: Record<string, string> = {
  pending: "بانتظار الدفع",
  authorized: "متحقق منه",
  paid: "مدفوع",
  failed: "فشل",
  refunded: "مسترجع",
  expired: "انتهت صلاحيته",
  canceled: "ملغي",
};

export default function PayClient() {
  const params = useSearchParams();
  const intentId = params.get("i") || "";
  const [intent, setIntent] = useState<Any>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const auth = getStoredAuth();

  const load = useCallback(async () => {
    if (!intentId) { setErr("مفيش عملية دفع في اللينك."); setLoading(false); return; }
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
      setMsg(res?.duplicated ? "الدفعة دي كانت متسجلة قبل كده — مفيش تحصيل مكرر." : "تم الدفع ✓");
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
          <h1 className="card-title">محتاج تسجل دخول الأول</h1>
          <Link className="btn btn-primary" href={`/auth/?next=${encodeURIComponent(`/pay/?i=${intentId}`)}`}>دخول</Link>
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
          <h1 className="card-title" style={{ margin: 0 }}>إتمام الدفع</h1>
          <Badge tone={intent?.status === "paid" ? "ok" : intent?.status === "pending" ? "warn" : "danger"}>
            {STATUS_LABEL[intent?.status || ""] || intent?.status}
          </Badge>
        </div>

        {err && <ErrorBox message={err} />}
        {msg && <Notice tone="ok">{msg}</Notice>}

        {intent && (
          <div className="stack-sm" style={{ marginTop: ".8rem" }}>
            <p className="small" style={{ margin: 0 }}>{intent.description}</p>
            {Number(intent.discount || 0) > 0 && (
              <p className="small muted" style={{ margin: 0 }}>
                خصم كوبون {intent.couponCode ? `(${intent.couponCode})` : ""}: {moneyLabel(intent.discount)}
              </p>
            )}
            <p style={{ fontSize: "1.6rem", fontWeight: 700, margin: ".2rem 0" }}>{moneyLabel(intent.amount)}</p>

            {intent.status === "paid" ? (
              <div className="stack-sm">
                <Notice tone="ok">الدفعة اتسجلت والصلاحية اتفعلت. الفاتورة موجودة في حسابك.</Notice>
                {courseLink && <Link className="btn btn-primary btn-block" href={courseLink}>ارجع للكورس</Link>}
                <Link className="btn btn-ghost btn-block" href="/learn/">كورساتي</Link>
              </div>
            ) : intent.status === "pending" ? (
              <div className="stack-sm">
                {intent.provider === "mock" ? (
                  <>
                    <Notice tone="warn">ده وضع تجريبي (test) — مفيش فلوس بتتحصل. الزرار ده بيمشي على نفس مسار تأكيد الدفع الموقّع.</Notice>
                    <Button className="btn-block" onClick={payMock} disabled={busy}>
                      {busy ? "بيتم الدفع…" : "ادفع الآن (تجريبي)"}
                    </Button>
                  </>
                ) : intent.checkoutUrl ? (
                  <a className="btn btn-primary btn-block" href={intent.checkoutUrl}>روح لصفحة الدفع</a>
                ) : (
                  <Notice tone="warn">الدفع بيتم عن طريق الأكاديمية — كلّم المدرس لو محتاج مساعدة.</Notice>
                )}
                {courseLink && <Link className="btn btn-ghost btn-block" href={courseLink}>رجوع</Link>}
              </div>
            ) : (
              <div className="stack-sm">
                <Notice tone="error">العملية دي مش مكتملة. تقدر تعمل طلب جديد.</Notice>
                {courseLink && <Link className="btn btn-primary btn-block" href={courseLink}>رجوع للكورس</Link>}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
