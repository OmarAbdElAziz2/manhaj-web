"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { PAYMENT_STATUS_LABEL, PAYMENT_STATUS_LABEL_EN, arDate, currencyLabel, money, moneyLabel, num, systemTextLabel } from "@/lib/format";
import { useT } from "@/lib/i18n/provider";

export default function PlansPage() {
  const { t, locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const { auth, ready } = useAuth();
  const [tenant, setTenant] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [notice, setNotice] = useState<string>("");
  const [selected, setSelected] = useState<string>("");
  const [plans, setPlans] = useState<any[]>([]);
  const [allFeatures, setAllFeatures] = useState<any[]>([]);
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const pub = await api<any>("/plans", { token: null }).catch(() => ({ plans: [] }));
      setPlans((pub.plans || []).filter((p: any) => p.available !== false));
      setAllFeatures(pub.allFeatures || []);
      if (auth?.token) {
        const [t, inv] = await Promise.all([
          api<any>("/tenant"),
          api<any>("/invoices").catch(() => ({ invoices: [] })),
        ]);
        setTenant(t.tenant || null);
        setInvoices(inv.invoices || []);
      }
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [auth?.token]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const currentPlanId = useMemo(() => {
    const raw = String(tenant?.plan || "").toLowerCase();
    const byName = plans.find((p) => p.name === tenant?.plan);
    if (byName) return byName.slug;
    return plans.find((p) => p.slug === raw)?.slug || "";
  }, [tenant, plans]);

  const currentPlan = plans.find((p) => p.slug === currentPlanId);

  const subscribe = async (slug: string, name: string) => {
    setSelected(slug);
    setNotice("");
    if (!auth?.token) {
      window.location.href = `${"/manhaj-web"}/auth/?next=${encodeURIComponent("/plans/")}`;
      return;
    }
    setBusy(slug);
    try {
      const key = `plan:${slug}:${cycle}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
      const res = await api<any>("/payments/intent", {
        method: "POST",
        body: { kind: "plan", planId: slug, cycle, idempotencyKey: key },
      });
      const id = res?.intent?._id || res?.intent?.id;
      if (res?.checkoutUrl && /^https?:\/\//.test(String(res.checkoutUrl))) { window.location.href = res.checkoutUrl; return; }
      if (id) { window.location.href = `${"/manhaj-web"}/pay/?i=${id}`; return; }
      setNotice(locale === "ar" ? `اتعمل طلب اشتراك ${name} — كمّله من صفحة الدفع.` : `The ${name} subscription request was created — finish it on the payment page.`);
    } catch (e: any) {
      setNotice(errorMessage(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="pub-shell">
      <PublicHeader
        links={[
          { href: "/", label: L("الرئيسية", "Home") },
          { href: "/contests", label: L("المسابقات", "Contests") },
          { href: "/status", label: L("الحالة", "Status") },
          { href: "/start", label: L("ابدأ مجانًا", "Start free") },
        ]}
        cta={auth ? { href: auth.role === "teacher" ? "/dashboard/" : auth.role === "parent" ? "/parent/" : "/learn/", label: L("لوحة التحكم", "Dashboard") } : undefined}
      />
      <main className="pub-main">
        <div className="page-head">
          <div>
            <h1>{L("الباقات", "Plans")}</h1>
            <p>{L("اختار اللي يناسب حجمك — كل الباقات فيها الموقع والكورسات والامتحانات.", "Pick the size that fits you — every plan includes the site, courses and exams.")}</p>
          </div>
          {ready && auth && (
            <Link href={auth.role === "teacher" ? "/dashboard/" : "/"} className="btn btn-ghost btn-sm">{L("لوحة التحكم", "Dashboard")}</Link>
          )}
        </div>

        {loading ? (
          <Loading text={L("بجيب بيانات باقتك…", "Loading your plan…")} />
        ) : error ? (
          <ErrorBox message={errorMessage(error)} onRetry={load} />
        ) : (
          <>
            {notice && (
              <div style={{ marginBottom: "1rem" }}>
                <Notice tone="warn">{notice}</Notice>
              </div>
            )}

            {!ready ? null : auth && currentPlan ? (
              <Card className="card-flat" style={{ background: "var(--brand-soft)", marginBottom: "1rem" }}>
                <div className="row-between">
                  <div>
                    <div className="small bold">{L("باقتك الحالية", "Your plan")}: {currentPlan.name}</div>
                    <div className="tiny muted">
                      {num(tenant?.limits?.students || currentPlan.limits.students)} {L("طالب", "students")} ·{" "}
                      {num(tenant?.limits?.courses || currentPlan.limits.courses)} {L("كورس", "courses")} ·{" "}
                      {num(tenant?.limits?.storageGb || currentPlan.limits.storageGb)} {L("جيجا تخزين", "GB storage")}
                    </div>
                  </div>
                  <Badge tone="brand">{L("الحالية", "Current")}</Badge>
                </div>
              </Card>
            ) : !auth ? (
              <Card className="card-flat" style={{ marginBottom: "1rem" }}>
                <div className="row-between">
                  <div>
                    <div className="small bold">{L("عايز تعرف باقتك؟", "Want to see your plan?")}</div>
                    <div className="tiny muted">{L("سجّل دخولك كأستاذ عشان تشوف باقتك الحالية وفواتيرك.", "Sign in as a teacher to see your plan and invoices.")}</div>
                  </div>
                  <Link href="/auth/" className="btn btn-primary btn-sm">{L("دخول", "Sign in")}</Link>
                </div>
              </Card>
            ) : null}

            <div className="row" style={{ gap: ".5rem", marginBottom: "1rem", alignItems: "center" }}>
              <span className="small muted">{L("طريقة الدفع:", "Billing:")}</span>
              <Button variant={cycle === "monthly" ? "primary" : "ghost"} size="sm" onClick={() => setCycle("monthly")}>{L("شهري", "Monthly")}</Button>
              <Button variant={cycle === "yearly" ? "primary" : "ghost"} size="sm" onClick={() => setCycle("yearly")}>{L("سنوي (١٠ شهور)", "Yearly (10 months)")}</Button>
            </div>

            <div className="grid-3">
              {plans.map((p) => {
                const isCurrent = p.slug === currentPlanId;
                const isSelected = p.slug === selected;
                const price = cycle === "yearly" ? Number(p.priceYearly || 0) : Number(p.priceMonthly || 0);
                return (
                  <Card
                    key={p.slug}
                    style={{
                      borderColor: isCurrent || isSelected ? "var(--brand)" : "var(--line)",
                      boxShadow: isCurrent ? "0 0 0 2px var(--brand-soft)" : undefined,
                      display: "flex",
                      flexDirection: "column",
                      gap: ".6rem",
                    }}
                  >
                    <div className="row-between">
                      <h2 className="section-title">{L(p.name, p.nameEn || p.name)}</h2>
                      {isCurrent ? <Badge tone="brand">{L("باقتك الحالية", "Your plan")}</Badge> : p.isDefault ? <Badge tone="accent">{L("البداية", "Starter")}</Badge> : null}
                    </div>
                    <div>
                      <strong style={{ fontSize: "1.7rem", color: "var(--brand)" }}>{price === 0 ? L("مجانًا", "Free") : money(price)}</strong>
                      {price > 0 && <span className="small muted"> {currencyLabel()} / {cycle === "yearly" ? L("سنة", "year") : L("شهر", "month")}</span>}
                    </div>
                    <div className="small muted">{L(p.tagline || "", p.taglineEn || p.tagline || "")}</div>
                    <ul className="stack-sm small" style={{ marginTop: ".35rem" }}>
                      <li className="row" style={{ gap: ".4rem" }}>
                        <span style={{ color: "var(--ok)" }}>✓</span>
                        <span>
                          {p.limits?.courses ? `${num(p.limits.courses)} ${L("كورس", Number(p.limits.courses) === 1 ? "course" : "courses")}` : L("كورسات بلا حد", "Unlimited courses")} ·{" "}
                          {p.limits?.students ? `${num(p.limits.students)} ${L("طالب", Number(p.limits.students) === 1 ? "student" : "students")}` : L("طلاب بلا حد", "Unlimited students")}
                        </span>
                      </li>
                      {(allFeatures.length ? allFeatures : (p.features || [])).map((f: any) => {
                        const id = typeof f === "string" ? f : f.id;
                        const has = (p.features || []).some((x: any) => (typeof x === "string" ? x : x.id) === id);
                        return (
                          <li key={id} className="row" style={{ gap: ".4rem", opacity: has ? 1 : 0.45 }}>
                            <span style={{ color: has ? "var(--ok)" : "var(--muted)" }}>{has ? "✓" : "—"}</span>
                            <span>{typeof f === "string" ? f : L(f.name, f.nameEn || f.name)}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <div style={{ marginTop: "auto", paddingTop: ".5rem" }}>
                      <Button
                        variant={isCurrent ? "soft" : "primary"}
                        className="btn-block"
                        disabled={isCurrent || busy === p.slug || (price === 0 && !!currentPlanId)}
                        onClick={() => subscribe(p.slug, L(p.name, p.nameEn || p.name))}
                      >
                        {isCurrent ? L("باقتك الحالية", "Your plan") : busy === p.slug ? L("بيجهّز الدفع…", "Preparing payment…") : price === 0 ? L("ابدأ المجانية", "Start free") : L("اشترك", "Subscribe")}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>

            <div className="grid-2" style={{ marginTop: "1rem", alignItems: "start" }}>
              <Card>
                <h2 className="card-title">{L("فواتيرك", "Your invoices")}</h2>
                {!auth ? (
                  <EmptyState title={L("سجّل دخولك عشان تشوف فواتيرك", "Sign in to see your invoices")} action={<Link href="/auth/" className="btn btn-primary btn-sm">{L("دخول", "Sign in")}</Link>}>
                    {L("الفواتير مرتبطة بحساب الأستاذ والأكاديمية.", "Invoices belong to the teacher account and the academy.")}
                  </EmptyState>
                ) : invoices.length === 0 ? (
                  <EmptyState title={L("مفيش فواتير لسه", "No invoices yet")}>{L("أول ما يبقى فيه اشتراك أو ترقية، الفاتورة هتظهر هنا.", "As soon as there is a subscription or an upgrade, the invoice appears here.")}</EmptyState>
                ) : (
                  <div className="table-wrap">
                    <table className="table" style={{ minWidth: 420 }}>
                      <thead>
                        <tr><th>{L("التاريخ", "Date")}</th><th>{L("البيان", "Description")}</th><th>{L("المبلغ", "Amount")}</th><th>{L("الحالة", "Status")}</th></tr>
                      </thead>
                      <tbody>
                        {invoices.map((inv) => (
                          <tr key={String(inv._id)}>
                            <td className="small muted">{arDate(inv.createdAt || inv.issuedAt)}</td>
                            <td>{systemTextLabel(inv.title, locale) || L("اشتراك", "Subscription")}</td>
                            <td className="tabular bold">{moneyLabel(inv.amount)}</td>
                            <td>
                              <Badge tone={inv.status === "paid" ? "ok" : "warn"}>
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

              <Card>
                <h2 className="card-title">{L("الدفع والترقية", "Payment and upgrade")}</h2>
                <p className="small muted" style={{ marginTop: ".4rem", lineHeight: 1.9 }}>
                  {L("الاشتراك بيدخل صفحة دفع فيها المبلغ والخصم، وبعد تأكيد الدفع الباقة بتتفعّل والمدة بتتسجّل. في وضع التجربة (test) مفيش فلوس بتتحصل، والتحصيل الحقيقي بيتفعّل بمفاتيح التاجر من إعدادات الدفع.",
                  "The subscription opens a payment page with the amount and the discount; once the payment is confirmed the plan is activated and its term is recorded. In test mode no money is collected, and real collection is switched on with the merchant keys in the payment settings.")}
                </p>
                <div className="row" style={{ marginTop: ".8rem" }}>
                  <Link href="/status/" className="btn btn-ghost btn-sm">{L("إيه اللي شغال دلوقتي؟", "What works right now?")}</Link>
                  <Link href="/start/" className="btn btn-soft btn-sm">{L("أنشئ أكاديمية", "Create an academy")}</Link>
                </div>
              </Card>
            </div>
          </>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
