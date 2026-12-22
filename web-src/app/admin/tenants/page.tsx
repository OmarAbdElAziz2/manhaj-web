"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, money, moneyLabel, num, percent } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, ProgressBar, Select, Stat } from "@/components/ui";
import { Guard } from "@/components/Guard";
import { useT } from "@/lib/i18n/provider";

export default function AdminTenantsPage() {
  const { ready, authed, denied } = useRequireAuth(["platform_admin"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [query, setQuery] = useState("");
  const [plan, setPlan] = useState("all");
  const [notice, setNotice] = useState<string>("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<any>("/admin/overview");
      setRows(res.tenants || []);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const plans = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => { if (r.tenant?.plan) set.add(String(r.tenant.plan)); });
    return Array.from(set);
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      const t = r.tenant || {};
      if (plan !== "all" && String(t.plan) !== plan) return false;
      if (!q) return true;
      return `${t.name || ""} ${t.slug || ""}`.toLowerCase().includes(q);
    });
  }, [rows, query, plan]);

  const totals = useMemo(
    () => rows.reduce(
      (acc, r) => ({
        students: acc.students + Number(r.students || 0),
        courses: acc.courses + Number(r.courses || 0),
        revenue: acc.revenue + Number(r.revenue || 0),
      }),
      { students: 0, courses: 0, revenue: 0 }
    ),
    [rows]
  );

  const copyStore = async (slug: string) => {
    const url = `${window.location.origin}/manhaj-web/s/?t=${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice(L(`اتنسخ رابط المتجر: ${url}`, `Store link copied: ${url}`));
    } catch {
      setNotice(L(`رابط المتجر: ${url}`, `Store link: ${url}`));
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("أدمن المنصة", "Platform admin")}>{null}</Guard>;
  }
  if (loading) return <Loading text={L("بجيب المستأجرين…", "Loading the tenants…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  return (
    <div className="stack">
      <PageHeader
        title={L("المستأجرين", "Tenants")}
        subtitle={L("كل أكاديمية، باقتها، واستخدامها على المنصة.", "Every academy, its plan, and how much it uses.")}
        actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>}
      />

      {notice && <Notice tone="ok">{notice}</Notice>}

      <div className="stat-grid">
        <Stat label={L("أكاديميات", "Academies")} value={num(rows.length)} hint={L("كل المستأجرين", "all tenants")} accent />
        <Stat label={L("طلاب", "Students")} value={num(totals.students)} hint={L("إجمالي على المنصة", "total on the platform")} />
        <Stat label={L("كورسات", "Courses")} value={num(totals.courses)} hint={L("كل الكورسات", "all courses")} />
        <Stat label={L("إيراد", "Revenue")} value={`${moneyLabel(totals.revenue)}`} hint={L("مسجّل في المدفوعات", "recorded in payments")} />
      </div>

      <Card>
        <div className="form-grid">
          <Field label={L("ابحث بالاسم أو الدومين", "Search by name or domain")}>
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={L("مثال: محمود أو mahmoud", "e.g. mahmoud")} />
          </Field>
          <Field label={L("الباقة", "Plan")}>
            <Select value={plan} onChange={(e) => setPlan(e.target.value)}>
              <option value="all">{L("كل الباقات", "All plans")}</option>
              {plans.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </Field>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title={L("مفيش نتايج مطابقة", "No matching results")} action={<Button size="sm" variant="ghost" onClick={() => { setQuery(""); setPlan("all"); }}>{L("مسح الفلتر", "Clear the filter")}</Button>}>
          {L("جرّب اسم أو دومين تاني.", "Try another name or domain.")}
        </EmptyState>
      ) : (
        <div className="stack">
          {filtered.map((row) => {
            const t = row.tenant || {};
            const limits = t.limits || {};
            const studentPct = limits.students ? Math.round((Number(row.students || 0) / Number(limits.students)) * 100) : 0;
            const coursePct = limits.courses ? Math.round((Number(row.courses || 0) / Number(limits.courses)) * 100) : 0;
            return (
              <Card key={String(t._id || t.slug)}>
                <div className="row-between" style={{ alignItems: "flex-start" }}>
                  <div>
                    <div className="row" style={{ marginBottom: ".25rem" }}>
                      <h2 className="card-title" style={{ marginBottom: 0 }}>{t.name || L("أكاديمية", "Academy")}</h2>
                      <Badge tone={t.status === "active" ? "ok" : t.status === "trial" ? "warn" : "default"}>
                        {t.status === "active" ? L("نشط", "Active") : t.status === "trial" ? L("تجربة", "Trial") : t.status || "—"}
                      </Badge>
                      <Badge tone="brand">{t.plan || "trial"}</Badge>
                    </div>
                    <div className="tiny muted" dir="ltr">{t.slug || "—"}</div>
                    <div className="tiny muted">{L("بدأت:", "Started:")} {arDate(t.createdAt)}</div>
                  </div>
                  <div className="row">
                    {t.slug && (
                      <>
                        <Link href={`/s/?t=${t.slug}`} className="btn btn-ghost btn-sm">{L("المتجر", "Store")}</Link>
                        <Button size="sm" variant="ghost" onClick={() => copyStore(String(t.slug))}>{L("نسخ الرابط", "Copy the link")}</Button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid-4" style={{ marginTop: ".8rem" }}>
                  <div>
                    <div className="row-between tiny muted"><span>{L("الطلاب", "Students")}</span><span>{num(row.students)} / {num(limits.students)}</span></div>
                    <ProgressBar value={studentPct} />
                  </div>
                  <div>
                    <div className="row-between tiny muted"><span>{L("الكورسات", "Courses")}</span><span>{num(row.courses)} / {num(limits.courses)}</span></div>
                    <ProgressBar value={coursePct} />
                  </div>
                  <div>
                    <div className="tiny muted">{L("التخزين", "Storage")}</div>
                    <div className="small bold">{num(limits.storageGb)} {L("جيجا", "GB")}</div>
                  </div>
                  <div>
                    <div className="tiny muted">{L("الإيراد", "Revenue")}</div>
                    <div className="small bold tabular">{moneyLabel(row.revenue)}</div>
                  </div>
                </div>

                <div className="row small muted" style={{ marginTop: ".7rem" }}>
                  <span>{L("النوع:", "Type:")} {t.kind === "centre" ? L("سنتر", "Centre") : L("مدرس", "Teacher")}</span>
                  <span>·</span>
                  <span>{L("القالب:", "Template:")} {t.theme || "noor"}</span>
                  <span>·</span>
                  <span>{L("استخدام الطلاب:", "Student usage:")} {percent(Math.min(100, studentPct))}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
        <p className="small muted">
          {L("تعليق أو تنشيط مستأجر مش مكشوف في الـ API الحالي، ومش هنضيف تعديل مباشر على قاعدة البيانات من الواجهة. الحالة والباقة بتتغيّر من مسار المنصة المخصص أو من إعدادات المستأجر نفسه.", "Suspending or reactivating a tenant isn't exposed in the current API, and we won't edit the database directly from the interface. Status and plan change from the platform's own route or from the tenant's settings.")}
        </p>
      </Card>
    </div>
  );
}
