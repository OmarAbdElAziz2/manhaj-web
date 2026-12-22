"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Card } from "@/components/ui";
import { api, API_BASE } from "@/lib/api";
import { arDate, num } from "@/lib/format";
import { useT } from "@/lib/i18n/provider";

const FEATURES = [
  {
    title: "كورسات ومناهج",
    titleEn: "Courses and curricula",
    desc: "أبواب ووحدات ودروس بترتيب واضح، إتاحة تدريجية، ومعاينة مجانية للدرس الأول.",
    descEn: "Chapters, units and lessons in a clear order, gradual release, and a free preview of the first lesson.",
    tone: "brand",
  },
  {
    title: "امتحانات وتصحيح آلي",
    titleEn: "Exams and auto-grading",
    desc: "امتحانات مؤقتة على السيرفر، رصد تغيير التبويب، وتصحيح فوري مع مراجعة المقالي.",
    descEn: "Timed exams on the server, tab switching is recorded, instant grading with essay review.",
    tone: "accent",
  },
  {
    title: "طلاب وأولياء أمور",
    titleEn: "Students and parents",
    desc: "تقدم كل طالب، نقاط XP ولوحة ترتيب، وتقارير توصل لولي الأمر بكود خاص.",
    descEn: "Each student's progress, XP and a leaderboard, and reports a parent opens with their own code.",
    tone: "ok",
  },
  {
    title: "مدفوعات وفلوس منظمة",
    titleEn: "Payments kept in order",
    desc: "كوبونات، أكواد شحن، تقسيط، ومحفظة مدرس بدفتر حركات — كل عملية idempotent.",
    descEn: "Coupons, top-up codes, instalments and a teacher wallet with a ledger — every operation is idempotent.",
    tone: "warn",
  },
];

const DEMOS = [
  { href: "/s/mahmoud/", badge: "موقع مدرس", badgeEn: "Teacher site", title: "أ. محمود — كورسات وطلاب ومدفوعات", titleEn: "Mr. Mahmoud — courses, students and payments", desc: "متجر أكاديمية كامل بهوية بصرية خاصة.", descEn: "A full academy store with its own look." },
  { href: "/dashboard/", badge: "تحكم", badgeEn: "Dashboard", title: "لوحة المدرس", titleEn: "The teacher dashboard", desc: "كورسات، دروس، امتحانات، طلاب، ومدفوعات.", descEn: "Courses, lessons, exams, students and payments." },
  { href: "/learn/", badge: "طالب", badgeEn: "Student", title: "مساحة الطالب", titleEn: "The student space", desc: "كورساتي، تقدمي، امتحاناتي، وترتيبي.", descEn: "My courses, my progress, my exams and my rank." },
  { href: "/admin/", badge: "أدمن", badgeEn: "Admin", title: "مركز تحكم المنصة", titleEn: "The platform control centre", desc: "المستأجرين، الاستخدام، والإيراد.", descEn: "Academies, usage and revenue." },
];

export default function HomePage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
          { href: "/plans", label: "الباقات", labelEn: "Plans" },
          { href: `${API_BASE}/directory`, label: "دليل الأكاديميات", labelEn: "Academy directory" },
          { href: "/contests", label: "المسابقات", labelEn: "Contests" },
          { href: "/status", label: "الحالة", labelEn: "Status" },
          { href: "/start", label: "ابدأ مجانًا", labelEn: "Start free" },
          { href: "/docs", label: "الدليل", labelEn: "Guide" },
        ]}
        cta={{ href: "/auth/", label: "دخول", labelEn: "Sign in" }}
      />
      <main className="pub-main">
        <section className="hero">
          <div>
            <span className="eyebrow">{L("نسخة تجريبية تعمل الآن · متصلة بالسيرفر", "A working demo · connected to the server")}</span>
            <h1 style={{ marginTop: "1rem" }}>
              {L("أكاديميتك في دقيقة، على ", "Your academy in a minute, on ")}
              <em>{L("دومينك", "your own domain")}</em>
              {L(" وباسمك.", ", under your name.")}
            </h1>
            <p>
              {L(
                "منهاج منصّة متعددة المستأجرين: المدرس يسجّل، يختار قالب، يرفع دروسه، ويبيع كورساته. كل مدرس معزول تمامًا عن التاني — بيانات، طلاب، ومدفوعات.",
                "Manhaj is a multi-tenant platform: a teacher signs up, picks a template, uploads the lessons and sells the courses. Every teacher is fully isolated from the next — data, students and payments."
              )}
            </p>
            <div className="row">
              <Link href="/start/" className="btn btn-primary btn-lg">{L("أنشئ أكاديميتك في ٥ دقايق", "Create your academy in 5 minutes")}</Link>
              <Link href="/s/mahmoud/" className="btn btn-ghost btn-lg">{L("شوف موقع مدرس جاهز", "See a ready teacher site")}</Link>
            </div>
            <div className="feature-grid" style={{ marginTop: "2rem" }}>
              {[
                { k: L("١٠", "10"), v: L("قوالب جاهزة", "ready templates") },
                { k: L("٤", "4"), v: L("طرق دفع (محاكاة)", "payment methods (simulated)") },
                { k: L("عزل كامل", "Full isolation"), v: L("لكل مستأجر", "per tenant") },
                { k: tenantStat?.stats?.students !== undefined ? num(tenantStat.stats.students) : "—", v: L("طالب على أكاديمية محمود", "students on Mahmoud's academy") },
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
              <strong>{L("اكتب فين بتشتغل؟", "Where does it run?")}</strong>
              <Badge tone="brand">{L("على السيرفر", "On the server")}</Badge>
            </div>
            <div className="stack-sm">
              {DEMOS.map((d) => (
                <Link key={d.href} href={d.href} className="card card-flat" style={{ padding: ".85rem", display: "flex", gap: ".75rem", alignItems: "center" }}>
                  <span className="avatar">{L(d.badge, d.badgeEn).charAt(0)}</span>
                  <span style={{ minWidth: 0 }}>
                    <span className="row" style={{ gap: ".4rem" }}>
                      <strong className="small">{L(d.title, d.titleEn)}</strong>
                      <Badge>{L(d.badge, d.badgeEn)}</Badge>
                    </span>
                    <span className="tiny muted" style={{ display: "block" }}>{L(d.desc, d.descEn)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section style={{ marginTop: "1rem" }}>
          <div className="row-between">
            <div>
              <h2 className="section-title">{L("كل اللي محتاجه عشان تدير أكاديميتك", "Everything you need to run your academy")}</h2>
              <p className="muted small">{L("من أول درس مجاني لحد تسوية أرباح المدرس.", "From the first free lesson to settling the teacher's earnings.")}</p>
            </div>
            <Link href="/status/" className="btn btn-ghost btn-sm">{L("إيه اللي شغال دلوقتي؟", "What works right now?")}</Link>
          </div>
          <div className="feature-grid">
            {FEATURES.map((f) => (
              <Card key={f.title}>
                <Badge tone={f.tone as any}>{L(f.title, f.titleEn)}</Badge>
                <p className="small muted" style={{ marginTop: ".7rem", lineHeight: 1.8 }}>{L(f.desc, f.descEn)}</p>
              </Card>
            ))}
          </div>
        </section>

        <section style={{ marginTop: "2.2rem" }}>
          <div className="row-between" style={{ marginBottom: ".8rem" }}>
            <div>
              <h2 className="section-title">{L("مسابقات مفتوحة على السيرفر", "Contests open on the server")}</h2>
              <p className="muted small">{L("ادخل وشارك — النتيجة والترتيب من قاعدة البيانات.", "Join in — the result and the ranking come from the database.")}</p>
            </div>
            <Link href="/contests/" className="btn btn-soft btn-sm">{L("كل المسابقات", "All contests")}</Link>
          </div>
          {loading ? (
            <div className="empty-box">{L("بجيب المسابقات…", "Loading the contests…")}</div>
          ) : contests.length === 0 ? (
            <div className="empty-box">
              <strong>{L("مفيش مسابقات منشورة حاليًا", "No contests published right now")}</strong>
              <span className="small">{L("ادخل لوحة المدرس وانشئ مسابقة بأسئلة ومدة وجائزة.", "Open the teacher dashboard and create a contest with questions, a duration and a prize.")}</span>
            </div>
          ) : (
            <div className="grid-3">
              {contests.map((c) => (
                <Card key={c.id}>
                  <div className="row-between">
                    <strong>{c.title}</strong>
                    <Badge tone="accent">{c.prize || L("جائزة", "Prize")}</Badge>
                  </div>
                  <p className="small muted" style={{ margin: ".5rem 0" }}>{c.description || L("مسابقة على مستوى الأكاديمية.", "A contest across the academy.")}</p>
                  <div className="row small muted">
                    <span>
                      {locale === "ar"
                        ? `${c.questionsCount} سؤال`
                        : `${num(c.questionsCount)} ${Number(c.questionsCount) === 1 ? "question" : "questions"}`}
                    </span>
                    <span>·</span>
                    <span>
                      {locale === "ar"
                        ? `${c.durationMin} دقيقة`
                        : `${num(c.durationMin)} ${Number(c.durationMin) === 1 ? "minute" : "minutes"}`}
                    </span>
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
              <h2 className="section-title">{L("سجّل بالدور اللي يناسبك", "Sign up in the role that fits you")}</h2>
              <p className="muted small">{L("مدرس يفتح أكاديمية، طالب يتعلم، وولي أمر يتابع ابنه.", "A teacher opens an academy, a student learns, and a parent follows their child.")}</p>
            </div>
            <div className="row">
              <Link href="/auth/" className="btn btn-primary">{L("دخول", "Sign in")}</Link>
              <Link href="/start/" className="btn btn-ghost">{L("تسجيل مدرس جديد", "Register as a teacher")}</Link>
            </div>
          </Card>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
