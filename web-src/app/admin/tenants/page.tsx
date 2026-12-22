"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, money, moneyLabel, num, percent } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, ProgressBar, Select, Stat } from "@/components/ui";
import { Guard } from "@/components/Guard";

export default function AdminTenantsPage() {
  const { ready, authed, denied } = useRequireAuth(["platform_admin"]);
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
      setNotice(`اتنسخ رابط المتجر: ${url}`);
    } catch {
      setNotice(`رابط المتجر: ${url}`);
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel="أدمن المنصة">{null}</Guard>;
  }
  if (loading) return <Loading text="بجيب المستأجرين…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  return (
    <div className="stack">
      <PageHeader
        title="المستأجرين"
        subtitle="كل أكاديمية، باقتها، واستخدامها على المنصة."
        actions={<Button variant="ghost" onClick={load}>تحديث</Button>}
      />

      {notice && <Notice tone="ok">{notice}</Notice>}

      <div className="stat-grid">
        <Stat label="أكاديميات" value={num(rows.length)} hint="كل المستأجرين" accent />
        <Stat label="طلاب" value={num(totals.students)} hint="إجمالي على المنصة" />
        <Stat label="كورسات" value={num(totals.courses)} hint="كل الكورسات" />
        <Stat label="إيراد" value={`${moneyLabel(totals.revenue)}`} hint="مسجّل في المدفوعات" />
      </div>

      <Card>
        <div className="form-grid">
          <Field label="ابحث بالاسم أو الدومين">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="مثال: محمود أو mahmoud" />
          </Field>
          <Field label="الباقة">
            <Select value={plan} onChange={(e) => setPlan(e.target.value)}>
              <option value="all">كل الباقات</option>
              {plans.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </Field>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="مفيش نتايج مطابقة" action={<Button size="sm" variant="ghost" onClick={() => { setQuery(""); setPlan("all"); }}>مسح الفلتر</Button>}>
          جرّب اسم أو دومين تاني.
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
                      <h2 className="card-title" style={{ marginBottom: 0 }}>{t.name || "أكاديمية"}</h2>
                      <Badge tone={t.status === "active" ? "ok" : t.status === "trial" ? "warn" : "default"}>
                        {t.status === "active" ? "نشط" : t.status === "trial" ? "تجربة" : t.status || "—"}
                      </Badge>
                      <Badge tone="brand">{t.plan || "trial"}</Badge>
                    </div>
                    <div className="tiny muted" dir="ltr">{t.slug || "—"}</div>
                    <div className="tiny muted">بدأت: {arDate(t.createdAt)}</div>
                  </div>
                  <div className="row">
                    {t.slug && (
                      <>
                        <Link href={`/s/?t=${t.slug}`} className="btn btn-ghost btn-sm">المتجر</Link>
                        <Button size="sm" variant="ghost" onClick={() => copyStore(String(t.slug))}>نسخ الرابط</Button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid-4" style={{ marginTop: ".8rem" }}>
                  <div>
                    <div className="row-between tiny muted"><span>الطلاب</span><span>{num(row.students)} / {num(limits.students)}</span></div>
                    <ProgressBar value={studentPct} />
                  </div>
                  <div>
                    <div className="row-between tiny muted"><span>الكورسات</span><span>{num(row.courses)} / {num(limits.courses)}</span></div>
                    <ProgressBar value={coursePct} />
                  </div>
                  <div>
                    <div className="tiny muted">التخزين</div>
                    <div className="small bold">{num(limits.storageGb)} جيجا</div>
                  </div>
                  <div>
                    <div className="tiny muted">الإيراد</div>
                    <div className="small bold tabular">{moneyLabel(row.revenue)}</div>
                  </div>
                </div>

                <div className="row small muted" style={{ marginTop: ".7rem" }}>
                  <span>النوع: {t.kind === "centre" ? "سنتر" : "مدرس"}</span>
                  <span>·</span>
                  <span>القالب: {t.theme || "noor"}</span>
                  <span>·</span>
                  <span>استخدام الطلاب: {percent(Math.min(100, studentPct))}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
        <p className="small muted">
          تعليق أو تنشيط مستأجر مش مكشوف في الـ API الحالي، ومش هنضيف تعديل مباشر على قاعدة البيانات من
          الواجهة. الحالة والباقة بتتغيّر من مسار المنصة المخصص أو من إعدادات المستأجر نفسه.
        </p>
      </Card>
    </div>
  );
}
