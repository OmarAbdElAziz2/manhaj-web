"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Card, EmptyState, ErrorBox, Loading } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { currencyLabel, durationLabel, money, num } from "@/lib/format";
import { useT } from "@/lib/i18n/provider";

export default function CourseClient() {
  const params = useParams<{ slug: string; courseId: string }>();
  const slug = String(params?.slug || "");
  const courseId = String(params?.courseId || "");
  const { auth, ready } = useAuth();
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);

  const [course, setCourse] = useState<any>(null);
  const [teacher, setTeacher] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  const load = useCallback(async () => {
    if (!slug || !courseId) return;
    setLoading(true);
    setError(null);
    try {
      const [c, t] = await Promise.all([
        api<any>(`/public/courses/${courseId}`, { query: { tenant: slug }, token: null }),
        api<any>("/public/teacher", { query: { tenant: slug }, token: null }).catch(() => null),
      ]);
      setCourse(c.course);
      setTeacher(t);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [slug, courseId]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const totalLessons = (course?.chapters || []).reduce(
    (n: number, ch: any) => n + (ch.units || []).reduce((m: number, u: any) => m + (u.lessons || []).length, 0),
    0
  );

  if (loading) {
    return (
      <div className="pub-shell">
        <PublicHeader tenantName={teacher?.tenant?.name || L("منهاج", "Manhaj")} tenantSlug={slug} links={[]} />
        <main className="pub-main"><Loading text={L("بجيب صفحة الكورس…", "Loading the course page…")} /></main>
        <PublicFooter />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="pub-shell">
        <PublicHeader tenantName={teacher?.tenant?.name || L("منهاج", "Manhaj")} tenantSlug={slug} links={[{ href: `/s/?t=${slug}`, label: L("المتجر", "Store") }]} />
        <main className="pub-main">
          <ErrorBox message={error ? errorMessage(error) : L("الكورس مش موجود أو مش منشور.", "The course doesn't exist or isn't published.")} onRetry={load} />
          <div className="row" style={{ marginTop: "1rem" }}>
            <Link href={`/s/?t=${slug}`} className="btn btn-primary">{L("رجوع للمتجر", "Back to the store")}</Link>
            <Link href="/" className="btn btn-ghost">{L("الرئيسية", "Home")}</Link>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  const teacherName = teacher?.tenant?.name || L("أكاديمية", "Academy");
  const buyHref = `/course/?id=${courseId}&tenant=${slug}`;

  return (
    <div className="pub-shell">
      <PublicHeader
        tenantName={teacherName}
        tenantSlug={slug}
        links={[
          { href: `/s/?t=${slug}`, label: L("المتجر", "Store") },
          { href: "/contests/", label: L("المسابقات", "Contests") },
          { href: "/plans/", label: L("الباقات", "Plans") },
        ]}
        cta={auth ? { href: auth.role === "teacher" ? "/dashboard/" : auth.role === "parent" ? "/parent/" : "/learn/", label: L("مساحتي", "My space") } : undefined}
      />
      <main className="pub-main">
        <div className="grid-2" style={{ alignItems: "start", gridTemplateColumns: "minmax(0, 1.35fr) minmax(280px, .8fr)" }}>
          <div className="stack">
            <Card>
              <div className="row" style={{ marginBottom: ".5rem" }}>
                <Badge tone="brand">{course.grade || L("كورس", "Course")}</Badge>
                {course.subject && <Badge>{course.subject}</Badge>}
                <Badge tone="ok">{num(course.freeLessons || 0)} {L("درس مجاني", "free lessons")}</Badge>
              </div>
              <h1 style={{ fontSize: "1.8rem" }}>{course.title}</h1>
              <p className="muted" style={{ marginTop: ".5rem" }}>{course.subtitle || L("شرح كامل، مذكرات، وامتحانات بعد كل درس.", "Full explanations, notes, and an exam after every lesson.")}</p>
              <div className="row small muted" style={{ marginTop: "1rem", gap: ".8rem" }}>
                <span>{num(totalLessons)} {L("درس", "lessons")}</span>
                <span>·</span>
                <span>{num(course.exams || 0)} {L("امتحان منشور", "published exams")}</span>
                <span>·</span>
                <span>{L("تصحيح آلي ونتيجة فورية", "Automatic marking and instant results")}</span>
              </div>
            </Card>

            <Card>
              <h2 className="section-title" style={{ marginBottom: ".75rem" }}>{L("محتوى الكورس", "Course content")}</h2>
              {(course.chapters || []).length === 0 ? (
                <EmptyState title={L("المحتوى بيتجهز", "The content is being prepared")}>{L("المدرس لسه بيضيف الأبواب والدروس.", "The teacher is still adding the chapters and lessons.")}</EmptyState>
              ) : (
                <div className="stack">
                  {course.chapters.map((ch: any, i: number) => (
                    <div key={i}>
                      <div className="row-between" style={{ marginBottom: ".4rem" }}>
                        <strong>{ch.title}</strong>
                        <span className="tiny muted">{num((ch.units || []).length)} {L("وحدة", "units")}</span>
                      </div>
                      {(ch.units || []).map((u: any, j: number) => (
                        <div key={j} className="card card-flat" style={{ padding: ".75rem", marginBottom: ".5rem", background: "var(--surface-2)" }}>
                          <div className="small bold" style={{ marginBottom: ".35rem" }}>{u.title}</div>
                          {(u.lessons || []).length === 0 ? (
                            <span className="tiny muted">{L("مفيش دروس لسه", "No lessons yet")}</span>
                          ) : (
                            u.lessons.map((l: any, k: number) => (
                              <div key={k} className="row-between" style={{ padding: ".3rem 0" }}>
                                <span className="small">{num(k + 1)}. {l.title}</span>
                                <span className="row" style={{ gap: ".35rem" }}>
                                  {l.free && <Badge tone="ok">{L("مجاني", "Free")}</Badge>}
                                  <span className="tiny muted">{durationLabel(l.durationSec || 0)}</span>
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="stack">
            <Card>
              <div className="row-between">
                <span className="muted small">{L("سعر الكورس", "Course price")}</span>
                <strong style={{ fontSize: "1.7rem", color: "var(--brand)" }}>{money(course.price)} <span className="small">{currencyLabel()}</span></strong>
              </div>
              <hr className="divider" />
              <div className="stack-sm">
                <Link href={buyHref} className="btn btn-primary btn-block">{L("اشترك في الكورس", "Enrol in the course")}</Link>
                {!auth && (
                  <Link href={`/auth/?next=${encodeURIComponent(buyHref)}`} className="btn btn-ghost btn-block">{L("سجّل دخول الأول", "Sign in first")}</Link>
                )}
                <p className="tiny muted">{L("الدفع محاكاة بالكامل في النسخة الحالية — مفيش تحصيل حقيقي.", "Payment is fully simulated in the current version — nothing is actually charged.")}</p>
              </div>
            </Card>

            <Card>
              <h2 className="card-title">{L("اللي هتاخده", "What you get")}</h2>
              <ul className="stack-sm small muted" style={{ marginTop: ".5rem", lineHeight: 1.9 }}>
                <li>✓ {L("وصول كامل لكل دروس الكورس", "Full access to every lesson in the course")}</li>
                <li>✓ {L("امتحان بعد كل درس بتصحيح آلي", "An auto-marked exam after every lesson")}</li>
                <li>✓ {L("مذكرات وملفات قابلة للتحميل", "Notes and downloadable files")}</li>
                <li>✓ {L("متابعة تقدمك أسبوعيًا", "Weekly progress follow-up")}</li>
                <li>✓ {L("شهادة إتمام بعد الكورس", "A certificate when you finish")}</li>
              </ul>
            </Card>

            <Card>
              <h2 className="card-title">{L("المدرس", "The teacher")}</h2>
              <p className="small muted" style={{ marginTop: ".4rem" }}>
                {teacher?.tenant?.site?.content?.aboutText || L(`${teacherName} — أكاديمية على منصة منهاج.`, `${teacherName} — an academy on the Manhaj platform.`)}
              </p>
              <Link href={`/s/?t=${slug}`} className="btn btn-ghost btn-sm btn-block" style={{ marginTop: ".7rem" }}>{L("كل كورسات الأكاديمية", "All the academy's courses")}</Link>
            </Card>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
