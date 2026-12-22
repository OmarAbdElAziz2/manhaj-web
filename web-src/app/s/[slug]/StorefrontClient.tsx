"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Card, EmptyState, ErrorBox, Loading, Stat } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { SITE_DEFAULT_CONTENT, arDate, currencyLabel, money, num } from "@/lib/format";

export default function StorefrontClient() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || "");
  const { auth, ready } = useAuth();

  const [data, setData] = useState<any>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const [teacher, list] = await Promise.all([
        api<any>("/public/teacher", { query: { tenant: slug }, token: null }),
        api<any>("/public/courses", { query: { tenant: slug }, token: null }),
      ]);
      setData(teacher);
      setCourses(list.courses || []);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const content = useMemo(() => {
    const c = data?.tenant?.site?.content || {};
    return { ...SITE_DEFAULT_CONTENT, ...c };
  }, [data]);

  const brand = data?.tenant?.site?.brandColor || undefined;
  const contests: any[] = data?.contests || [];
  const stats = data?.stats || {};
  const storeHref = `/s/?t=${slug}`;

  if (loading) {
    return (
      <div className="pub-shell">
        <PublicHeader tenantName="منهاج" tenantSlug={slug} links={[]} />
        <main className="pub-main"><Loading text="بجيب موقع الأكاديمية…" /></main>
        <PublicFooter />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="pub-shell">
        <PublicHeader tenantName="منهاج" links={[{ href: "/", label: "الرئيسية" }, { href: "/plans", label: "الباقات" }]} />
        <main className="pub-main">
          <ErrorBox message={error ? errorMessage(error) : "الأكاديمية مش موجودة بالكود ده."} onRetry={load} />
          <div className="row" style={{ marginTop: "1rem" }}>
            <Link href="/" className="btn btn-primary">الرئيسية</Link>
            <Link href="/plans/" className="btn btn-ghost">الباقات</Link>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  return (
    <div
      className="pub-shell"
      style={brand ? ({ "--brand": brand } as React.CSSProperties) : undefined}
    >
      <PublicHeader
        tenantName={data.tenant?.name || "أكاديمية"}
        tenantSlug={slug}
        links={[
          { href: storeHref, label: "الكورسات" },
          { href: "/contests/", label: "المسابقات" },
          { href: "/plans/", label: "الباقات" },
        ]}
        cta={auth ? { href: auth.role === "teacher" ? "/dashboard/" : auth.role === "parent" ? "/parent/" : "/learn/", label: "مساحتي" } : undefined}
      />
      <main className="pub-main">
        <section className="store-hero">
          <span className="eyebrow">{data.tenant?.kind === "centre" ? "سنتر تعليمي" : "أكاديمية مدرس"}</span>
          <h1 style={{ marginTop: ".7rem", fontSize: "2rem" }}>{content.headline || data.tenant?.name}</h1>
          <p className="muted" style={{ marginTop: ".6rem", maxWidth: 720, lineHeight: 1.9 }}>
            {content.subheadline}
          </p>
          <div className="row" style={{ marginTop: "1rem" }}>
            <Link href={courses[0] ? `/course/?id=${courses[0].id}&tenant=${slug}` : "/plans/"} className="btn btn-primary btn-lg">
              {content.ctaText || "ابدأ من أول درس"}
            </Link>
            <Link href="/auth/" className="btn btn-ghost btn-lg">دخول الطلاب</Link>
          </div>
          <div className="feature-grid" style={{ marginTop: "1.4rem" }}>
            <div className="card card-flat" style={{ padding: ".9rem 1rem" }}>
              <div className="bold" style={{ fontSize: "1.35rem", color: "var(--brand)" }}>{num(stats.courses || courses.length)}</div>
              <div className="small muted">كورس منشور</div>
            </div>
            <div className="card card-flat" style={{ padding: ".9rem 1rem" }}>
              <div className="bold" style={{ fontSize: "1.35rem", color: "var(--brand)" }}>{num(stats.students || 0)}</div>
              <div className="small muted">طالب على المنصة</div>
            </div>
            <div className="card card-flat" style={{ padding: ".9rem 1rem" }}>
              <div className="bold" style={{ fontSize: "1.35rem", color: "var(--brand)" }}>{num(stats.contests || contests.length)}</div>
              <div className="small muted">مسابقة</div>
            </div>
            <div className="card card-flat" style={{ padding: ".9rem 1rem" }}>
              <div className="bold" style={{ fontSize: "1.35rem", color: "var(--brand)" }}>١٠٠٪</div>
              <div className="small muted">محتوى على السيرفر</div>
            </div>
          </div>
        </section>

        <section>
          <div className="row-between" style={{ marginBottom: ".8rem" }}>
            <div>
              <h2 className="section-title">{content.coursesTitle || "الكورسات المتاحة"}</h2>
              <p className="small muted">اختار الكورس، شوف المحتوى، واشترك في دقايق.</p>
            </div>
            <Link href="/plans/" className="btn btn-ghost btn-sm">الباقات</Link>
          </div>
          {courses.length === 0 ? (
            <EmptyState title="مفيش كورسات منشورة لسه" action={<Link href="/" className="btn btn-primary btn-sm">الرئيسية</Link>}>
              المدرس لسه بيجهز أول كورس. ارجع قريب.
            </EmptyState>
          ) : (
            <div className="grid-3">
              {courses.map((c) => (
                <Card key={String(c.id)}>
                  <div className="row" style={{ marginBottom: ".4rem" }}>
                    {c.grade && <Badge tone="brand">{c.grade}</Badge>}
                    {c.subject && <Badge>{c.subject}</Badge>}
                  </div>
                  <h3 className="card-title">{c.title}</h3>
                  <p className="small muted" style={{ minHeight: 44 }}>{c.subtitle || "شرح كامل وامتحانات بعد كل درس."}</p>
                  <div className="row-between" style={{ marginTop: ".7rem" }}>
                    <strong style={{ color: "var(--brand)" }}>{money(c.price)} <span className="small">{currencyLabel()}</span></strong>
                    <span className="tiny muted">{num(c.lessons)} درس · {num(c.freeLessons)} مجاني</span>
                  </div>
                  <div className="row" style={{ marginTop: ".8rem" }}>
                    <Link href={`/course/?id=${c.id}&tenant=${slug}`} className="btn btn-primary btn-sm">التفاصيل والاشتراك</Link>
                    <Link href={`/course/?id=${c.id}&t=${slug}`} className="btn btn-ghost btn-sm">صفحة الكورس</Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        {contests.length > 0 && (
          <section style={{ marginTop: "2rem" }}>
            <div className="row-between" style={{ marginBottom: ".8rem" }}>
              <div>
                <h2 className="section-title">مسابقات الأكاديمية</h2>
                <p className="small muted">ادخل، جاوب، وشوف ترتيبك.</p>
              </div>
              <Link href="/contests/" className="btn btn-soft btn-sm">كل المسابقات</Link>
            </div>
            <div className="grid-3">
              {contests.slice(0, 6).map((c) => (
                <Card key={String(c.id)}>
                  <div className="row-between">
                    <strong>{c.title}</strong>
                    {c.prize && <Badge tone="accent">{c.prize}</Badge>}
                  </div>
                  <p className="small muted" style={{ margin: ".45rem 0" }}>{c.description || "مسابقة على مستوى الأكاديمية."}</p>
                  <div className="tiny muted">{num(c.questionsCount)} سؤال · {num(c.durationMin)} دقيقة · {arDate(c.startsAt)}</div>
                </Card>
              ))}
            </div>
          </section>
        )}

        <section className="grid-2" style={{ marginTop: "2rem", alignItems: "start" }}>
          <Card>
            <h2 className="section-title">{content.aboutTitle || "عن المدرس"}</h2>
            <p className="small muted" style={{ marginTop: ".5rem", lineHeight: 1.95 }}>{content.aboutText}</p>
          </Card>
          <Card>
            <h2 className="section-title">{content.contactTitle || "تواصل"}</h2>
            <p className="small muted" style={{ marginTop: ".5rem", lineHeight: 1.95 }}>{content.contactText}</p>
            <div className="row" style={{ marginTop: ".8rem" }}>
              <Link href="/auth/" className="btn btn-primary btn-sm">سجّل وابدأ</Link>
              <Link href="/status/" className="btn btn-ghost btn-sm">حالة المنصة</Link>
            </div>
          </Card>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
