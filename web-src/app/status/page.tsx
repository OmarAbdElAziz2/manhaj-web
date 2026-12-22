"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader, Stat } from "@/components/ui";
import { API_BASE, api, errorMessage } from "@/lib/api";
import { arDateTime, num } from "@/lib/format";
import { useT } from "@/lib/i18n/provider";

type Check = { name: string; nameEn: string; state: "ok" | "warn" | "down"; note: string; noteEn: string };

const FEATURES: Check[] = [
  { name: "تسجيل الدخول والجلسات", nameEn: "Sign-in and sessions", state: "ok", note: "scrypt + جلسات في Mongo، وتوقيع من AUTH_SECRET", noteEn: "scrypt + sessions in Mongo, signed with AUTH_SECRET" },
  { name: "عزل المستأجرين", nameEn: "Tenant isolation", state: "ok", note: "AsyncLocalStorage + Mongoose plugin — fail closed", noteEn: "AsyncLocalStorage + Mongoose plugin — fail closed" },
  { name: "الكورسات والدروس", nameEn: "Courses and lessons", state: "ok", note: "CRUD على السيرفر مع فحص الصلاحية", noteEn: "CRUD on the server with permission checks" },
  { name: "الامتحانات والتصحيح", nameEn: "Exams and grading", state: "ok", note: "مؤقت على السيرفر، رصد تبديل التبويب، تصحيح آلي", noteEn: "Server-side timer, tab switching recorded, automatic grading" },
  { name: "المدفوعات", nameEn: "Payments", state: "warn", note: "محاكاة SIM- — مفيش بوابة دفع أو تحصيل حقيقي", noteEn: "SIM- simulation — no payment gateway and no real collection" },
  { name: "تحويلات المدرسين", nameEn: "Teacher payouts", state: "warn", note: "بتتسجل في الدفتر، والتحويل الفعلي يدوي", noteEn: "Recorded in the ledger; the actual transfer is manual" },
  { name: "المساعد الذكي", nameEn: "The AI assistant", state: "warn", note: "free-retrieval بدون مفتاح؛ المزودات المدفوعة محتاجة مفاتيح", noteEn: "Free retrieval with no key; paid providers need keys" },
  { name: "التصحيح من صورة", nameEn: "Grading from a photo", state: "warn", note: "محاكاة لحد ما يتضبط مزود رؤية", noteEn: "Simulated until a vision provider is set up" },
  { name: "التخزين والملفات", nameEn: "Storage and files", state: "warn", note: "مفيش تخزين كائنات مربوط — الملفات وصفية", noteEn: "No object storage connected — files are placeholders" },
  { name: "الإشعارات والواتساب", nameEn: "Notifications and WhatsApp", state: "down", note: "غير موصولة في النسخة الحالية", noteEn: "Not connected in this version" },
];

export default function StatusPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
  const labelFor = (s: Check["state"]) => (s === "ok" ? L("شغال", "Working") : s === "warn" ? L("محاكاة / محدود", "Simulated / limited") : L("غير موصول", "Not connected"));

  return (
    <div className="pub-shell">
      <PublicHeader
        links={[
          { href: "/", label: "الرئيسية", labelEn: "Home" },
          { href: "/plans", label: "الباقات", labelEn: "Plans" },
          { href: "/contests", label: "المسابقات", labelEn: "Contests" },
        ]}
        cta={{ href: "/auth/", label: "دخول", labelEn: "Sign in" }}
      />
      <main className="pub-main">
        <PageHeader
          title={L("حالة المنصة", "Platform status")}
          subtitle={L("إيه اللي شغال فعلاً، وإيه اللي محاكاة، وإيه اللي لسه مش موصول.", "What really works, what is simulated, and what is still not connected.")}
          actions={<Button variant="ghost" onClick={check} disabled={loading}>{L("إعادة الفحص", "Check again")}</Button>}
        />

        {loading ? (
          <Loading text={L("بفحص اتصال السيرفر…", "Checking the server connection…")} />
        ) : (
          <div className="stack">
            <div className="stat-grid">
              <Stat
                label={L("السيرفر", "Server")}
                value={online ? L("متصل", "Connected") : L("مش متاح", "Not reachable")}
                hint={online ? (locale === "ar" ? `${num(latency || 0)} مللي ثانية` : `${num(latency || 0)} ms`) : L("مقدرناش نوصل للـ API", "We could not reach the API")}
                accent={!!online}
              />
              <Stat label={L("الكورسات", "Courses")} value={num(stats?.courses || 0)} hint={L("على أكاديمية العرض", "on the demo academy")} />
              <Stat label={L("الطلاب", "Students")} value={num(stats?.students || 0)} hint={L("على أكاديمية العرض", "on the demo academy")} />
              <Stat label={L("آخر فحص", "Last check")} value={checkedAt ? arDateTime(checkedAt) : "—"} hint={L("من المتصفح", "from the browser")} />
            </div>

            {!online && error && (
              <ErrorBox message={`${errorMessage(error)} — ${L("الـ API على", "the API is at")} ${API_BASE}`} onRetry={check} />
            )}
            {online && (
              <Notice tone="ok">
                {L("الـ API رد على الفحص من", "The API answered the check from")} <span className="code-inline" dir="ltr">{API_BASE}</span>. {L("الأرقام فوق من أكاديمية العرض العامة.", "The numbers above come from the public demo academy.")}
              </Notice>
            )}

            <Card>
              <h2 className="section-title" style={{ marginBottom: ".6rem" }}>{L("الوحدات", "Modules")}</h2>
              <div className="stack-sm">
                {FEATURES.map((f) => (
                  <div key={f.name} className="row-between card card-flat" style={{ padding: ".65rem .85rem" }}>
                    <div>
                      <strong className="small">{L(f.name, f.nameEn)}</strong>
                      <div className="tiny muted">{L(f.note, f.noteEn)}</div>
                    </div>
                    <Badge tone={toneFor(f.state)}>{labelFor(f.state)}</Badge>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <div className="row-between" style={{ alignItems: "flex-start" }}>
                <div>
                  <h2 className="section-title">{L("اختبار عزل المستأجرين", "Tenant isolation test")}</h2>
                  <p className="small muted" style={{ marginTop: ".35rem" }}>
                    {L("بيشغّل اختبار حقيقي على السيرفر: ينشئ مستأجرين مؤقتين ويتأكد إن كل واحد مش قادر يقرأ أو يعدّل بيانات التاني، وبعدها ينضّف. ممكن ياخد ثانية أو اتنين.", "Runs a real test on the server: it creates temporary academies and checks that neither can read or change the other\u2019s data, then cleans up. It can take a second or two.")}
                  </p>
                </div>
                <Button onClick={runSelftest} disabled={testBusy}>{testBusy ? L("بيشتغل…", "Running…") : L("شغّل الاختبار", "Run the test")}</Button>
              </div>

              {testError && !selftest && <div style={{ marginTop: ".8rem" }}><ErrorBox message={errorMessage(testError)} /></div>}
              {selftest && (
                <div style={{ marginTop: ".9rem" }}>
                  <Notice tone={selftest.ok ? "ok" : "error"}>
                    {selftest.ok
                      ? L(`نجح: ${num(selftest.passed || 0)} فحص، وصفر فشل.`, `Passed: ${num(selftest.passed || 0)} checks with zero failures.`)
                      : L(`فشل: ${num(selftest.failed || 0)} من ${num((selftest.results || []).length)} فحص${selftest.step ? ` — عند ${selftest.step}` : ""}.`, `Failed: ${num(selftest.failed || 0)} of ${num((selftest.results || []).length)} checks${selftest.step ? ` — at ${selftest.step}` : ""}.`)}
                  </Notice>
                  {(selftest.results || []).length > 0 && (
                    <div className="stack-sm" style={{ marginTop: ".7rem" }}>
                      {selftest.results.map((r: any, i: number) => (
                        <div key={i} className="row-between small">
                          <span>{r.name}</span>
                          <Badge tone={r.pass ? "ok" : "danger"}>{r.pass ? L("نجح", "passed") : L("فشل", "failed")}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Card>

            <Card className="card-flat" style={{ background: "var(--surface-2)" }}>
              <p className="small muted">
                {L("الصفحة دي بتفحص الـ API من المتصفح. مفيش عندها وصول لسجلات Vercel أو حالة Atlas، فالحالة النهائية للإنتاج لازم تتأكد من لوحة الاستضافة كمان.", "This page checks the API from the browser. It has no access to the Vercel logs or the Atlas state, so the final production status still needs checking in the hosting dashboard.")}
              </p>
              <div className="row" style={{ marginTop: ".6rem" }}>
                <Link href="/" className="btn btn-ghost btn-sm">{L("الرئيسية", "Home")}</Link>
                <Link href="/admin/" className="btn btn-soft btn-sm">{L("مركز التحكم", "Control centre")}</Link>
              </div>
            </Card>
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
