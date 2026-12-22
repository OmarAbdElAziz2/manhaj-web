"use client";

import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Card } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

export default function NotFound() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  return (
    <div className="pub-shell">
      <PublicHeader
        links={[
          { href: "/", label: L("الرئيسية", "Home") },
          { href: "/plans", label: L("الباقات", "Plans") },
          { href: "/contests", label: L("المسابقات", "Contests") },
          { href: "/status", label: L("الحالة", "Status") },
        ]}
        cta={{ href: "/auth/", label: L("دخول", "Sign in") }}
      />
      <main className="pub-main" style={{ display: "grid", placeItems: "center", minHeight: "68vh" }}>
        <Card style={{ maxWidth: 480, width: "100%", textAlign: "center" }}>
          <div className="logo-mark" style={{ margin: "0 auto" }}>{L("م", "M")}</div>
          <div style={{ marginTop: ".8rem" }}><Badge tone="warn">404</Badge></div>
          <h1 style={{ marginTop: ".6rem", fontSize: "1.6rem" }}>{L("الصفحة مش موجودة", "Page not found")}</h1>
          <p className="muted small" style={{ marginTop: ".5rem", lineHeight: 1.9 }}>
            {L("الصفحة اللي بتدور عليها مش موجودة أو اتنقلت. لو جاي من رابط قديم، جرّب تبدأ من الرئيسية أو من مساحتك.", "The page you're looking for doesn't exist or has moved. If you came from an old link, try starting from the home page or your own space.")}
          </p>
          <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
            <Link href="/" className="btn btn-primary">{L("الرئيسية", "Home")}</Link>
            <Link href="/learn/" className="btn btn-ghost">{L("مساحة الطالب", "Student space")}</Link>
            <Link href="/dashboard/" className="btn btn-ghost">{L("لوحة المدرس", "Teacher dashboard")}</Link>
          </div>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
