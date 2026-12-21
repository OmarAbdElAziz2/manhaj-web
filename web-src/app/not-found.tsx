"use client";

import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Card } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="pub-shell">
      <PublicHeader
        links={[
          { href: "/", label: "الرئيسية" },
          { href: "/plans", label: "الباقات" },
          { href: "/contests", label: "المسابقات" },
          { href: "/status", label: "الحالة" },
        ]}
        cta={{ href: "/auth/", label: "دخول" }}
      />
      <main className="pub-main" style={{ display: "grid", placeItems: "center", minHeight: "68vh" }}>
        <Card style={{ maxWidth: 480, width: "100%", textAlign: "center" }}>
          <div className="logo-mark" style={{ margin: "0 auto" }}>م</div>
          <div style={{ marginTop: ".8rem" }}><Badge tone="warn">404</Badge></div>
          <h1 style={{ marginTop: ".6rem", fontSize: "1.6rem" }}>الصفحة مش موجودة</h1>
          <p className="muted small" style={{ marginTop: ".5rem", lineHeight: 1.9 }}>
            الصفحة اللي بتدور عليها مش موجودة أو اتنقلت. لو جاي من رابط قديم، جرّب تبدأ من الرئيسية
            أو من مساحتك.
          </p>
          <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
            <Link href="/" className="btn btn-primary">الرئيسية</Link>
            <Link href="/learn/" className="btn btn-ghost">مساحة الطالب</Link>
            <Link href="/dashboard/" className="btn btn-ghost">لوحة المدرس</Link>
          </div>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
