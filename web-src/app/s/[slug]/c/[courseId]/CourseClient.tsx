"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Card, EmptyState, ErrorBox, Loading } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { currencyLabel, durationLabel, money, num } from "@/lib/format";

export default function CourseClient() {
  const params = useParams<{ slug: string; courseId: string }>();
  const slug = String(params?.slug || "");
  const courseId = String(params?.courseId || "");
  const { auth, ready } = useAuth();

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
        <PublicHeader tenantName={teacher?.tenant?.name || "منهاج"} tenantSlug={slug} links={[]} />
        <main className="pub-main"><Loading text="بجيب صفحة الكورس…" /></main>
        <PublicFooter />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="pub-shell">
        <PublicHeader tenantName={teacher?.tenant?.name || "منهاج"} tenantSlug={slug} links={[{ href: `/s/?t=${slug}`, label: "المتجر" }]} />
        <main className="pub-main">
          <ErrorBox message={error ? errorMessage(error) : "الكورس مش موجود أو مش منشور."} onRetry={load} />
          <div className="row" style={{ marginTop: "1rem" }}>
            <Link href={`/s/?t=${slug}`} className="btn btn-primary">رجوع للمتجر</Link>
            <Link href="/" className="btn btn-ghost">الرئيسية</Link>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  const teacherName = teacher?.tenant?.name || "أكاديمية";
  const buyHref = `/course/?id=${courseId}&tenant=${slug}`;

  return (
    <div className="pub-shell">
      <PublicHeader
        tenantName={teacherName}
        tenantSlug={slug}
        links={[
          { href: `/s/?t=${slug}`, label: "المتجر" },
          { href: "/contests/", label: "المسابقات" },
          { href: "/plans/", label: "الباقات" },
        ]}
        cta={auth ? { href: auth.role === "teacher" ? "/dashboard/" : auth.role === "parent" ? "/parent/" : "/learn/", label: "مساحتي" } : undefined}
      />
      <main className="pub-main">
        <div className="grid-2" style={{ alignItems: "start", gridTemplateColumns: "minmax(0, 1.35fr) minmax(280px, .8fr)" }}>
          <div className="stack">
            <Card>
              <div className="row" style={{ marginBottom: ".5rem" }}>
                <Badge tone="brand">{course.grade || "كورس"}</Badge>
                {course.subject && <Badge>{course.subject}</Badge>}
                <Badge tone="ok">{num(course.freeLessons || 0)} درس مجاني</Badge>
              </div>
              <h1 style={{ fontSize: "1.8rem" }}>{course.title}</h1>
              <p className="muted" style={{ marginTop: ".5rem" }}>{course.subtitle || "شرح كامل، مذكرات، وامتحانات بعد كل درس."}</p>
              <div className="row small muted" style={{ marginTop: "1rem", gap: ".8rem" }}>
                <span>{num(totalLessons)} درس</span>
                <span>·</span>
                <span>{num(course.exams || 0)} امتحان منشور</span>
                <span>·</span>
                <span>تصحيح آلي ونتيجة فورية</span>
              </div>
            </Card>

            <Card>
              <h2 className="section-title" style={{ marginBottom: ".75rem" }}>محتوى الكورس</h2>
              {(course.chapters || []).length === 0 ? (
                <EmptyState title="المحتوى بيتجهز">المدرس لسه بيضيف الأبواب والدروس.</EmptyState>
              ) : (
                <div className="stack">
                  {course.chapters.map((ch: any, i: number) => (
                    <div key={i}>
                      <div className="row-between" style={{ marginBottom: ".4rem" }}>
                        <strong>{ch.title}</strong>
                        <span className="tiny muted">{num((ch.units || []).length)} وحدة</span>
                      </div>
                      {(ch.units || []).map((u: any, j: number) => (
                        <div key={j} className="card card-flat" style={{ padding: ".75rem", marginBottom: ".5rem", background: "var(--surface-2)" }}>
                          <div className="small bold" style={{ marginBottom: ".35rem" }}>{u.title}</div>
                          {(u.lessons || []).length === 0 ? (
                            <span className="tiny muted">مفيش دروس لسه</span>
                          ) : (
                            u.lessons.map((l: any, k: number) => (
                              <div key={k} className="row-between" style={{ padding: ".3rem 0" }}>
                                <span className="small">{num(k + 1)}. {l.title}</span>
                                <span className="row" style={{ gap: ".35rem" }}>
                                  {l.free && <Badge tone="ok">مجاني</Badge>}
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
                <span className="muted small">سعر الكورس</span>
                <strong style={{ fontSize: "1.7rem", color: "var(--brand)" }}>{money(course.price)} <span className="small">{currencyLabel()}</span></strong>
              </div>
              <hr className="divider" />
              <div className="stack-sm">
                <Link href={buyHref} className="btn btn-primary btn-block">اشترك في الكورس</Link>
                {!auth && (
                  <Link href={`/auth/?next=${encodeURIComponent(buyHref)}`} className="btn btn-ghost btn-block">سجّل دخول الأول</Link>
                )}
                <p className="tiny muted">الدفع محاكاة بالكامل في النسخة الحالية — مفيش تحصيل حقيقي.</p>
              </div>
            </Card>

            <Card>
              <h2 className="card-title">اللي هتاخده</h2>
              <ul className="stack-sm small muted" style={{ marginTop: ".5rem", lineHeight: 1.9 }}>
                <li>✓ وصول كامل لكل دروس الكورس</li>
                <li>✓ امتحان بعد كل درس بتصحيح آلي</li>
                <li>✓ مذكرات وملفات قابلة للتحميل</li>
                <li>✓ متابعة تقدمك أسبوعيًا</li>
                <li>✓ شهادة إتمام بعد الكورس</li>
              </ul>
            </Card>

            <Card>
              <h2 className="card-title">المدرس</h2>
              <p className="small muted" style={{ marginTop: ".4rem" }}>
                {teacher?.tenant?.site?.content?.aboutText || `${teacherName} — أكاديمية على منصة منهاج.`}
              </p>
              <Link href={`/s/?t=${slug}`} className="btn btn-ghost btn-sm btn-block" style={{ marginTop: ".7rem" }}>كل كورسات الأكاديمية</Link>
            </Card>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
