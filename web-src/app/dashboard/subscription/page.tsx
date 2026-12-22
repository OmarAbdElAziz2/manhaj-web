"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, Loading, Notice } from "@/components/ui";

type Any = any;

const STATUS: Record<string, { label: string; tone: any; text: string }> = {
  trial: { label: "من غير باقة", tone: "warn", text: "موقعك مش منشور. فعّل الباقة المجانية (من غير كارت) وكل حاجة تفتح." },
  active: { label: "مفعّلة", tone: "ok", text: "الباقة شغالة، الموقع والكورسات بينشروا عادي." },
  expired: { label: "خلصت", tone: "error", text: "الباقة خلصت، فالموقع اتحول أوفلاين. بياناتك كلها محفوظة." },
  archived: { label: "مؤرشف", tone: "error", text: "الموقع مؤرشف — مش ظاهر للطلاب. بياناتك لسه موجودة وترجعها بتفعيل الباقة." },
};

export default function SubscriptionPage() {
  const { auth, ready } = useRequireAuth(["teacher"]);
  const [sub, setSub] = useState<Any>(null);
  const [freePlan, setFreePlan] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api<Any>("/subscription");
      setSub(res.subscription);
    } catch (e) { setErr(errorMessage(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (ready && auth) load(); }, [ready, auth, load]);
  useEffect(() => {
    if (!ready || !auth) return;
    api<Any>("/plans", { token: null })
      .then((r) => setFreePlan((r.plans || []).find((p: Any) => p.slug === "free") || null))
      .catch(() => {});
  }, [ready, auth]);

  const activate = async () => {
    setBusy("activate"); setErr(""); setMsg("");
    try {
      const res = await api<Any>("/subscription/activate", { method: "POST", body: { plan: "free" } });
      setSub(res.subscription);
      setMsg("الباقة اتفعّلت. تقدر تنشر موقعك وكورساتك دلوقتي.");
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const cancel = async () => {
    if (!window.confirm("تلغي الباقة؟ الموقع هيفضل شغال لآخر المدة، وبعدها يتحول أوفلاين مع الاحتفاظ بكل بياناتك.")) return;
    setBusy("cancel"); setErr(""); setMsg("");
    try {
      const res = await api<Any>("/subscription/cancel", { method: "POST" });
      setSub(res.subscription);
      setMsg("الباقة هتخلص دلوقتي، والموقع هيتحول أوفلاين خلال ١٠ أيام مع الاحتفاظ ببياناتك.");
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || loading) return <Loading />;
  const s = sub;
  const meta = s ? STATUS[s.status] : null;
  const pct = s?.daysLeft != null ? Math.max(0, Math.min(100, Math.round((s.daysLeft / 30) * 100))) : 0;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>الباقة والاشتراك</h1>
          <p>منهاج مجاني بالكامل: مفيش كارت ومفيش تحصيل. الباقة المفعّلة هي اللي بتسمح بنشر الموقع والكورسات.</p>
        </div>
        <Badge tone="brand">{meta?.label || "—"}</Badge>
      </div>

      {err && <Notice tone="error">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      {s && (
        <div className="grid-2">
          <Card>
            <div className="row-between">
              <h2 className="card-title">{s.planName}</h2>
              <Badge tone={meta?.tone}>{meta?.label}</Badge>
            </div>
            <p className="small muted" style={{ marginTop: ".35rem" }}>{meta?.text}</p>
            <div style={{ marginTop: ".9rem" }}>
              <div className="row-between small">
                <span>المتبقي</span>
                <strong>{s.daysLeft != null ? `${s.daysLeft} يوم` : "—"}</strong>
              </div>
              <div style={{ height: 10, background: "var(--surface-2)", borderRadius: 99, marginTop: ".35rem", overflow: "hidden" }}>
                <div style={{ width: `${pct}%`, height: "100%", background: s.status === "active" && !s.warn ? "var(--brand)" : "#c8912f" }} />
              </div>
              {s.endsAt && <div className="tiny muted" style={{ marginTop: ".4rem" }}>بينتهي: {new Date(s.endsAt).toLocaleDateString("ar-EG")}</div>}
            </div>
            {s.status === "expired" && s.archiveInDays != null && (
              <Notice tone="warn">الموقع أوفلاين، وبيتم أرشفته بالكامل بعد {s.archiveInDays} يوم. الأرشفة مش حذف — كل كورساتك وطلابك هيفضلوا موجودين.</Notice>
            )}
            <div className="row" style={{ marginTop: ".9rem" }}>
              <Link href="/plans/" className="btn btn-primary">ترقية الباقة والدفع</Link>
              {s.status !== "active" ? (
                <Button onClick={activate} disabled={busy === "activate"}>{busy === "activate" ? "بنفعّل…" : "فعّل الباقة المجانية"}</Button>
              ) : (
                <>
                  <Link href="/dashboard/site/" className="btn btn-primary">روح لموقعك</Link>
                  <Button variant="ghost" onClick={cancel} disabled={busy === "cancel"}>إلغاء الباقة</Button>
                </>
              )}
            </div>
          </Card>

          <Card>
            <h2 className="card-title">اللي بتحصل عليه</h2>
            <ul className="stack-sm" style={{ marginTop: ".6rem", paddingInlineStart: "1.1rem" }}>
              {(freePlan
                ? [
                    "موقع كامل بتاعك على لينك خاص",
                    freePlan.limits?.courses
                      ? `${Number(freePlan.limits.courses).toLocaleString("ar-EG")} كورس و${Number(freePlan.limits.students).toLocaleString("ar-EG")} طالب`
                      : "كورسات وطلاب بلا حد",
                    "باني الكورسات وكل أنواع الدروس",
                    "امتحانات وواجبات وأسئلة الطلبة",
                    "بوابة ولي الأمر وكود دخول للطلبة",
                  ]
                : s.plans?.[0]?.features || []
              ).map((f: string) => <li key={f} className="small">{f}</li>)}
            </ul>
            <div className="small muted" style={{ marginTop: ".8rem" }}>
              للترقية: صفحة الباقات فيها الأساسية والمحترف والمؤسسية — تختار الباقة والدورة (شهري/سنوي)، بتفتح صفحة دفع بالمبلغ والخصم،
              وبعد تأكيد بوابة الدفع الباقة بتتفعّل والمدة بتتسجّل. الباقة الحالية بتفضل شغالة لحد آخر يوم.
            </div>
            <div className="row" style={{ marginTop: ".7rem" }}>
              <Link href="/plans/" className="btn btn-soft btn-sm">شوف الباقات والترقية</Link>
            </div>
          </Card>
        </div>
      )}

      <Card>
        <h2 className="card-title">إيه اللي بيحصل لو الباقة خلصت؟</h2>
        <div className="grid-3" style={{ marginTop: ".6rem" }}>
          <div className="item-edit"><strong className="small">١. تنبيه قبل ١٠ أيام</strong><span className="tiny muted">بينك في لوحة التحكم وفي صفحة الباقة.</span></div>
          <div className="item-edit"><strong className="small">٢. الموقع يتحول أوفلاين</strong><span className="tiny muted">الطلاب مش هيشوفوا الموقع، لكن الدروس والمرفقات محفوظة.</span></div>
          <div className="item-edit"><strong className="small">٣. أرشفة مش حذف</strong><span className="tiny muted">تفعّل الباقة تاني وكل حاجة ترجع زي ما هي.</span></div>
        </div>
      </Card>
    </div>
  );
}
