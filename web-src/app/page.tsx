"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Card } from "@/components/ui";
import { api, API_BASE } from "@/lib/api";
import { arDate, num } from "@/lib/format";

const FEATURES = [
  { title: "كورسات ومناهج", desc: "أبواب ووحدات ودروس بترتيب واضح، إتاحة تدريجية، ومعاينة مجانية للدرس الأول.", tone: "brand" },
  { title: "امتحانات وتصحيح آلي", desc: "امتحانات مؤقتة على السيرفر، رصد تغيير التبويب، وتصحيح فوري مع مراجعة المقالي.", tone: "accent" },
  { title: "طلاب وأولياء أمور", desc: "تقدم كل طالب، نقاط XP ولوحة ترتيب، وتقارير توصل لولي الأمر بكود خاص.", tone: "ok" },
  { title: "مدفوعات وفلوس منظمة", desc: "كوبونات، أكواد شحن، تقسيط، ومحفظة مدرس بدفتر حركات — كل عملية idempotent.", tone: "warn" },
];

const DEMOS = [
  { href: "/s/mahmoud/", badge: "موقع مدرس", title: "أ. محمود — كورسات وطلاب ومدفوعات", desc: "متجر أكاديمية كامل بهوية بصرية خاصة." },
  { href: "/dashboard/", badge: "تحكم", title: "لوحة المدرس", desc: "كورسات، دروس، امتحانات، طلاب، ومدفوعات." },
  { href: "/learn/", badge: "طالب", title: "مساحة الطالب", desc: "كورساتي، تقدمي، امتحاناتي، وترتيبي." },
  { href: "/admin/", badge: "أدمن", title: "مركز تحكم المنصة", desc: "المستأجرين، الاستخدام، والإيراد." },
];

export default function HomePage() {
  const [contests, setContests] = useState<any[]>([]);
  const [tenantStat, setTenantStat] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      api<any>("/public/contests", { query: { tenant: "mahmoud" }, token: null }),
      api<any>("/public/teacher", { query: { tenant: "mahmoud" }, token: null }),
    ]).then(([c, t]) => {
      if (!alive) return;
      if (c.status === "fulfilled") setContests(c.value.contests || []);
      if (t.status === "fulfilled") setTenantStat(t.value);
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  return (
    <div className="pub-shell">
      <PublicHeader
        links={[
          { href: "/plans", label: "الباقات" },
          { href: `${API_BASE}/directory`, label: "دليل الأكاديميات" },
          { href: "/contests", label: "المسابقات" },
          { href: "/status", label: "الحالة" },
          { href: "/start", label: "ابدأ مجانًا" },
          { href: "/docs", label: "الدليل" },
        ]}
        cta={{ href: "/auth/", label: "دخول" }}
      />
      <main className="pub-main">
        <section className="hero">
          <div>
            <span className="eyebrow">نسخة تجريبية تعمل الآن · متصلة بالسيرفر</span>
            <h1 style={{ marginTop: "1rem" }}>
              أكاديميتك في دقيقة، على <em>دومينك</em> وباسمك.
            </h1>
            <p>
              منهاج منصّة متعددة المستأجرين: المدرس يسجّل، يختار قالب، يرفع دروسه، ويبيع كورساته.
              كل مدرس معزول تمامًا عن التاني — بيانات، طلاب، ومدفوعات.
            </p>
            <div className="row">
              <Link href="/start/" className="btn btn-primary btn-lg">أنشئ أكاديميتك في ٥ دقايق</Link>
              <Link href="/s/mahmoud/" className="btn btn-ghost btn-lg">شوف موقع مدرس جاهز</Link>
            </div>
            <div className="feature-grid" style={{ marginTop: "2rem" }}>
              {[
                { k: "١٠", v: "قوالب جاهزة" },
                { k: "٤", v: "طرق دفع (محاكاة)" },
                { k: "عزل كامل", v: "لكل مستأجر" },
                { k: tenantStat?.stats?.students !== undefined ? num(tenantStat.stats.students) : "—", v: "طالب على أكاديمية محمود" },
              ].map((x) => (
                <div key={x.v} className="card" style={{ padding: ".9rem 1rem" }}>
                  <div className="bold" style={{ fontSize: "1.2rem", color: "var(--brand)" }}>{x.k}</div>
                  <div className="small muted">{x.v}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="hero-card">
            <div className="row-between" style={{ marginBottom: ".8rem" }}>
              <strong>اكتب فين بتشتغل؟</strong>
              <Badge tone="brand">على السيرفر</Badge>
            </div>
            <div className="stack-sm">
              {DEMOS.map((d) => (
                <Link key={d.href} href={d.href} className="card card-flat" style={{ padding: ".85rem", display: "flex", gap: ".75rem", alignItems: "center" }}>
                  <span className="avatar">{d.badge.charAt(0)}</span>
                  <span style={{ minWidth: 0 }}>
                    <span className="row" style={{ gap: ".4rem" }}>
                      <strong className="small">{d.title}</strong>
                      <Badge>{d.badge}</Badge>
                    </span>
                    <span className="tiny muted" style={{ display: "block" }}>{d.desc}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section style={{ marginTop: "1rem" }}>
          <div className="row-between">
            <div>
              <h2 className="section-title">كل اللي محتاجه عشان تدير أكاديميتك</h2>
              <p className="muted small">من أول درس مجاني لحد تسوية أرباح المدرس.</p>
            </div>
            <Link href="/status/" className="btn btn-ghost btn-sm">إيه اللي شغال دلوقتي؟</Link>
          </div>
          <div className="feature-grid">
            {FEATURES.map((f) => (
              <Card key={f.title}>
                <Badge tone={f.tone as any}>{f.title}</Badge>
                <p className="small muted" style={{ marginTop: ".7rem", lineHeight: 1.8 }}>{f.desc}</p>
              </Card>
            ))}
          </div>
        </section>

        <section style={{ marginTop: "2.2rem" }}>
          <div className="row-between" style={{ marginBottom: ".8rem" }}>
            <div>
              <h2 className="section-title">مسابقات مفتوحة على السيرفر</h2>
              <p className="muted small">ادخل وشارك — النتيجة والترتيب من قاعدة البيانات.</p>
            </div>
            <Link href="/contests/" className="btn btn-soft btn-sm">كل المسابقات</Link>
          </div>
          {loading ? (
            <div className="empty-box">بجيب المسابقات…</div>
          ) : contests.length === 0 ? (
            <div className="empty-box">
              <strong>مفيش مسابقات منشورة حاليًا</strong>
              <span className="small">ادخل لوحة المدرس وانشئ مسابقة بأسئلة ومدة وجائزة.</span>
            </div>
          ) : (
            <div className="grid-3">
              {contests.map((c) => (
                <Card key={c.id}>
                  <div className="row-between">
                    <strong>{c.title}</strong>
                    <Badge tone="accent">{c.prize || "جائزة"}</Badge>
                  </div>
                  <p className="small muted" style={{ margin: ".5rem 0" }}>{c.description || "مسابقة على مستوى الأكاديمية."}</p>
                  <div className="row small muted">
                    <span>{c.questionsCount} سؤال</span>
                    <span>·</span>
                    <span>{c.durationMin} دقيقة</span>
                    <span>·</span>
                    <span>{arDate(c.startsAt)}</span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section style={{ marginTop: "2.2rem" }}>
          <Card className="row-between">
            <div>
              <h2 className="section-title">سجّل بالدور اللي يناسبك</h2>
              <p className="muted small">مدرس يفتح أكاديمية، طالب يتعلم، وولي أمر يتابع ابنه.</p>
            </div>
            <div className="row">
              <Link href="/auth/" className="btn btn-primary">دخول</Link>
              <Link href="/start/" className="btn btn-ghost">تسجيل مدرس جديد</Link>
            </div>
          </Card>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
