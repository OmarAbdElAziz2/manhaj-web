"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n/provider";
import { Badge, Button, Card, Loading, Notice } from "@/components/ui";

type Any = any;

function statusMeta(locale: string) {
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  return {
    trial: {
      label: L("من غير باقة", "No plan"),
      tone: "warn",
      text: L("موقعك مش منشور. فعّل الباقة المجانية (من غير كارت) وكل حاجة تفتح.", "Your site isn't published. Activate the free plan (no card) and everything opens up."),
    },
    active: {
      label: L("مفعّلة", "Active"),
      tone: "ok",
      text: L("الباقة شغالة، الموقع والكورسات بينشروا عادي.", "Your plan is active. Your site and courses publish normally."),
    },
    expired: {
      label: L("خلصت", "Expired"),
      tone: "error",
      text: L("الباقة خلصت، فالموقع اتحول أوفلاين. بياناتك كلها محفوظة.", "Your plan ended, so your site went offline. All your data is saved."),
    },
    archived: {
      label: L("مؤرشف", "Archived"),
      tone: "error",
      text: L("الموقع مؤرشف — مش ظاهر للطلاب. بياناتك لسه موجودة وترجعها بتفعيل الباقة.", "Your site is archived, so students can't see it. Your data is still here and comes back when you activate a plan."),
    },
  } as Record<string, { label: string; tone: any; text: string }>;
}

export default function SubscriptionPage() {
  const { auth, ready } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const STATUS = statusMeta(locale);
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
      setMsg(L("الباقة اتفعّلت. تقدر تنشر موقعك وكورساتك دلوقتي.", "Your plan is active. You can publish your site and courses now."));
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const cancel = async () => {
    if (!window.confirm(L("تلغي الباقة؟ الموقع هيفضل شغال لآخر المدة، وبعدها يتحول أوفلاين مع الاحتفاظ بكل بياناتك.", "Cancel your plan? Your site keeps running until the end of the period, then goes offline with all your data kept."))) return;
    setBusy("cancel"); setErr(""); setMsg("");
    try {
      const res = await api<Any>("/subscription/cancel", { method: "POST" });
      setSub(res.subscription);
      setMsg(L("الباقة هتخلص دلوقتي، والموقع هيتحول أوفلاين خلال ١٠ أيام مع الاحتفاظ ببياناتك.", "Your plan ends now. The site goes offline within 10 days, with your data kept."));
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || loading) return <Loading />;
  const s = sub;
  const meta = s ? STATUS[s.status] : null;
  const pct = s?.daysLeft != null ? Math.max(0, Math.min(100, Math.round((s.daysLeft / 30) * 100))) : 0;
  const nf = (v: any) => Number(v).toLocaleString(locale === "ar" ? "ar-EG" : "en-US");

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{L("الباقة والاشتراك", "Plan and subscription")}</h1>
          <p>{L("منهاج مجاني بالكامل: مفيش كارت ومفيش تحصيل. الباقة المفعّلة هي اللي بتسمح بنشر الموقع والكورسات.", "Manhaj is completely free: no card, no charges. An active plan is what lets you publish your site and courses.")}</p>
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
                <span>{L("المتبقي", "Remaining")}</span>
                <strong>{s.daysLeft != null ? L(`${s.daysLeft} يوم`, `${s.daysLeft} days`) : "—"}</strong>
              </div>
              <div style={{ height: 10, background: "var(--surface-2)", borderRadius: 99, marginTop: ".35rem", overflow: "hidden" }}>
                <div style={{ width: `${pct}%`, height: "100%", background: s.status === "active" && !s.warn ? "var(--brand)" : "#c8912f" }} />
              </div>
              {s.endsAt && <div className="tiny muted" style={{ marginTop: ".4rem" }}>{L("بينتهي:", "Ends:")} {new Date(s.endsAt).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US")}</div>}
            </div>
            {s.status === "expired" && s.archiveInDays != null && (
              <Notice tone="warn">{L(`الموقع أوفلاين، وبيتم أرشفته بالكامل بعد ${s.archiveInDays} يوم. الأرشفة مش حذف — كل كورساتك وطلابك هيفضلوا موجودين.`, `Your site is offline and will be archived in full in ${s.archiveInDays} days. Archiving isn't deleting: all your courses and students stay.`)}</Notice>
            )}
            <div className="row" style={{ marginTop: ".9rem" }}>
              <Link href="/plans/" className="btn btn-primary">{L("ترقية الباقة والدفع", "Upgrade and pay")}</Link>
              {s.status !== "active" ? (
                <Button onClick={activate} disabled={busy === "activate"}>{busy === "activate" ? L("بنفعّل…", "Activating…") : L("فعّل الباقة المجانية", "Activate the free plan")}</Button>
              ) : (
                <>
                  <Link href="/dashboard/site/" className="btn btn-primary">{L("روح لموقعك", "Go to your site")}</Link>
                  <Button variant="ghost" onClick={cancel} disabled={busy === "cancel"}>{L("إلغاء الباقة", "Cancel plan")}</Button>
                </>
              )}
            </div>
          </Card>

          <Card>
            <h2 className="card-title">{L("اللي بتحصل عليه", "What you get")}</h2>
            <ul className="stack-sm" style={{ marginTop: ".6rem", paddingInlineStart: "1.1rem" }}>
              {(freePlan
                ? [
                    L("موقع كامل بتاعك على لينك خاص", "Your own full site on its own link"),
                    freePlan.limits?.courses
                      ? L(`${nf(freePlan.limits.courses)} كورس و${nf(freePlan.limits.students)} طالب`, `${nf(freePlan.limits.courses)} courses and ${nf(freePlan.limits.students)} students`)
                      : L("كورسات وطلاب بلا حد", "Unlimited courses and students"),
                    L("باني الكورسات وكل أنواع الدروس", "The course builder and every lesson type"),
                    L("امتحانات وواجبات وأسئلة الطلبة", "Exams, assignments and student questions"),
                    L("بوابة ولي الأمر وكود دخول للطلبة", "Parent portal and student access codes"),
                  ]
                : s.plans?.[0]?.features || []
              ).map((f: string) => <li key={f} className="small">{f}</li>)}
            </ul>
            <div className="small muted" style={{ marginTop: ".8rem" }}>
              {L("للترقية: صفحة الباقات فيها الأساسية والمحترف والمؤسسية — تختار الباقة والدورة (شهري/سنوي)، بتفتح صفحة دفع بالمبلغ والخصم، وبعد تأكيد بوابة الدفع الباقة بتتفعّل والمدة بتتسجّل. الباقة الحالية بتفضل شغالة لحد آخر يوم.", "To upgrade, the plans page has Basic, Pro and Enterprise: pick the plan and the term (monthly/yearly), a checkout page opens with the amount and any discount, and once the payment gateway confirms, the plan activates and the term is recorded. Your current plan keeps running until its last day.")}
            </div>
            <div className="row" style={{ marginTop: ".7rem" }}>
              <Link href="/plans/" className="btn btn-soft btn-sm">{L("شوف الباقات والترقية", "See plans and upgrade")}</Link>
            </div>
          </Card>
        </div>
      )}

      <Card>
        <h2 className="card-title">{L("إيه اللي بيحصل لو الباقة خلصت؟", "What happens if the plan ends?")}</h2>
        <div className="grid-3" style={{ marginTop: ".6rem" }}>
          <div className="item-edit"><strong className="small">{L("١. تنبيه قبل ١٠ أيام", "1. A warning 10 days ahead")}</strong><span className="tiny muted">{L("بينك في لوحة التحكم وفي صفحة الباقة.", "Shown in your dashboard and on this page.")}</span></div>
          <div className="item-edit"><strong className="small">{L("٢. الموقع يتحول أوفلاين", "2. The site goes offline")}</strong><span className="tiny muted">{L("الطلاب مش هيشوفوا الموقع، لكن الدروس والمرفقات محفوظة.", "Students can't see the site, but lessons and attachments are kept.")}</span></div>
          <div className="item-edit"><strong className="small">{L("٣. أرشفة مش حذف", "3. Archived, not deleted")}</strong><span className="tiny muted">{L("تفعّل الباقة تاني وكل حاجة ترجع زي ما هي.", "Activate a plan again and everything comes back as it was.")}</span></div>
        </div>
      </Card>
    </div>
  );
}
