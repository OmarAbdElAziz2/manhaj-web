"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader, Stat } from "@/components/ui";
import { API_BASE, api, errorMessage } from "@/lib/api";
import { arDateTime, num } from "@/lib/format";

type Check = { name: string; state: "ok" | "warn" | "down"; note: string };

const FEATURES: Check[] = [
  { name: "تسجيل الدخول والجلسات", state: "ok", note: "scrypt + جلسات في Mongo، وتوقيع من AUTH_SECRET" },
  { name: "عزل المستأجرين", state: "ok", note: "AsyncLocalStorage + Mongoose plugin — fail closed" },
  { name: "الكورسات والدروس", state: "ok", note: "CRUD على السيرفر مع فحص الصلاحية" },
  { name: "الامتحانات والتصحيح", state: "ok", note: "مؤقت على السيرفر، رصد تبديل التبويب، تصحيح آلي" },
  { name: "المدفوعات", state: "warn", note: "محاكاة SIM- — مفيش بوابة دفع أو تحصيل حقيقي" },
  { name: "تحويلات المدرسين", state: "warn", note: "بتتسجل في الدفتر، والتحويل الفعلي يدوي" },
  { name: "المساعد الذكي", state: "warn", note: "free-retrieval بدون مفتاح؛ المزودات المدفوعة محتاجة مفاتيح" },
  { name: "التصحيح من صورة", state: "warn", note: "محاكاة لحد ما يتضبط مزود رؤية" },
  { name: "التخزين والملفات", state: "warn", note: "مفيش تخزين كائنات مربوط — الملفات وصفية" },
  { name: "الإشعارات والواتساب", state: "down", note: "غير موصولة في النسخة الحالية" },
];

export default function StatusPage() {
  const [online, setOnline] = useState<boolean | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  const [selftest, setSelftest] = useState<any>(null);
  const [testBusy, setTestBusy] = useState(false);
  const [testError, setTestError] = useState<any>(null);

  const check = useCallback(async () => {
    setLoading(true);
    setError(null);
    const started = Date.now();
    try {
      const res = await api<any>("/public/teacher", { query: { tenant: "mahmoud" }, token: null });
      setLatency(Date.now() - started);
      setOnline(true);
      setStats(res.stats || null);
      setCheckedAt(new Date());
    } catch (e) {
      setLatency(null);
      setOnline(false);
      setError(e);
      setCheckedAt(new Date());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  const runSelftest = async () => {
    setTestBusy(true);
    setTestError(null);
    setSelftest(null);
    try {
      const res = await api<any>("/selftest/isolation", { method: "GET", token: null });
      setSelftest(res);
    } catch (e: any) {
      setSelftest(e?.data || null);
      setTestError(e);
    } finally {
      setTestBusy(false);
    }
  };

  const toneFor = (s: Check["state"]) => (s === "ok" ? "ok" : s === "warn" ? "warn" : "danger");
  const labelFor = (s: Check["state"]) => (s === "ok" ? "شغال" : s === "warn" ? "محاكاة / محدود" : "غير موصول");

  return (
    <div className="pub-shell">
      <PublicHeader
        links={[
          { href: "/", label: "الرئيسية" },
          { href: "/plans", label: "الباقات" },
          { href: "/contests", label: "المسابقات" },
        ]}
        cta={{ href: "/auth/", label: "دخول" }}
      />
      <main className="pub-main">
        <PageHeader
          title="حالة المنصة"
          subtitle="إيه اللي شغال فعلاً، وإيه اللي محاكاة، وإيه اللي لسه مش موصول."
          actions={<Button variant="ghost" onClick={check} disabled={loading}>إعادة الفحص</Button>}
        />

        {loading ? (
          <Loading text="بفحص اتصال السيرفر…" />
        ) : (
          <div className="stack">
            <div className="stat-grid">
              <Stat
                label="السيرفر"
                value={online ? "متصل" : "مش متاح"}
                hint={online ? `${num(latency || 0)} مللي ثانية` : "مقدرناش نوصل للـ API"}
                accent={!!online}
              />
              <Stat label="الكورسات" value={num(stats?.courses || 0)} hint="على أكاديمية العرض" />
              <Stat label="الطلاب" value={num(stats?.students || 0)} hint="على أكاديمية العرض" />
              <Stat label="آخر فحص" value={checkedAt ? arDateTime(checkedAt) : "—"} hint="من المتصفح" />
            </div>

            {!online && error && (
              <ErrorBox message={`${errorMessage(error)} — الـ API على ${API_BASE}`} onRetry={check} />
            )}
            {online && (
              <Notice tone="ok">
                الـ API رد على الفحص من <span className="code-inline" dir="ltr">{API_BASE}</span>. الأرقام فوق من
                أكاديمية العرض العامة.
              </Notice>
            )}

            <Card>
              <h2 className="section-title" style={{ marginBottom: ".6rem" }}>الوحدات</h2>
              <div className="stack-sm">
                {FEATURES.map((f) => (
                  <div key={f.name} className="row-between card card-flat" style={{ padding: ".65rem .85rem" }}>
                    <div>
                      <strong className="small">{f.name}</strong>
                      <div className="tiny muted">{f.note}</div>
                    </div>
                    <Badge tone={toneFor(f.state)}>{labelFor(f.state)}</Badge>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <div className="row-between" style={{ alignItems: "flex-start" }}>
                <div>
                  <h2 className="section-title">اختبار عزل المستأجرين</h2>
                  <p className="small muted" style={{ marginTop: ".35rem" }}>
                    بيشغّل اختبار حقيقي على السيرفر: ينشئ مستأجرين مؤقتين ويتأكد إن كل واحد مش قادر
                    يقرأ أو يعدّل بيانات التاني، وبعدها ينضّف. ممكن ياخد ثانية أو اتنين.
                  </p>
                </div>
                <Button onClick={runSelftest} disabled={testBusy}>{testBusy ? "بيشتغل…" : "شغّل الاختبار"}</Button>
              </div>

              {testError && !selftest && <div style={{ marginTop: ".8rem" }}><ErrorBox message={errorMessage(testError)} /></div>}
              {selftest && (
                <div style={{ marginTop: ".9rem" }}>
                  <Notice tone={selftest.ok ? "ok" : "error"}>
                    {selftest.ok
                      ? `نجح: ${num(selftest.passed || 0)} فحص، وصفر فشل.`
                      : `فشل: ${num(selftest.failed || 0)} من ${num((selftest.results || []).length)} فحص${selftest.step ? ` — عند ${selftest.step}` : ""}.`}
                  </Notice>
                  {(selftest.results || []).length > 0 && (
                    <div className="stack-sm" style={{ marginTop: ".7rem" }}>
                      {selftest.results.map((r: any, i: number) => (
                        <div key={i} className="row-between small">
                          <span>{r.name}</span>
                          <Badge tone={r.pass ? "ok" : "danger"}>{r.pass ? "نجح" : "فشل"}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Card>

            <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
              <p className="small muted">
                الصفحة دي بتفحص الـ API من المتصفح. مفيش عندها وصول لسجلات Vercel أو حالة Atlas،
                فالحالة النهائية للإنتاج لازم تتأكد من لوحة الاستضافة كمان.
              </p>
              <div className="row" style={{ marginTop: ".6rem" }}>
                <Link href="/" className="btn btn-ghost btn-sm">الرئيسية</Link>
                <Link href="/admin/" className="btn btn-soft btn-sm">مركز التحكم</Link>
              </div>
            </Card>
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
