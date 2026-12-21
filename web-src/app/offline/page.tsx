"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Button, Card, Notice } from "@/components/ui";

export default function OfflinePage() {
  const [online, setOnline] = useState(true);
  const [lastCheck, setLastCheck] = useState<Date | null>(null);

  useEffect(() => {
    const sync = () => {
      setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
      setLastCheck(new Date());
    };
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  const retry = () => {
    setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    setLastCheck(new Date());
    if (typeof navigator !== "undefined" && navigator.onLine) window.location.reload();
  };

  return (
    <div className="pub-shell">
      <PublicHeader
        links={[
          { href: "/", label: "الرئيسية" },
          { href: "/plans", label: "الباقات" },
          { href: "/status", label: "الحالة" },
        ]}
        cta={{ href: "/auth/", label: "دخول" }}
      />
      <main className="pub-main" style={{ display: "grid", placeItems: "center", minHeight: "65vh" }}>
        <Card style={{ maxWidth: 520, width: "100%", textAlign: "center" }}>
          <div className="logo-mark" style={{ margin: "0 auto" }}>م</div>
          <div style={{ marginTop: ".8rem" }}>
            <Badge tone={online ? "ok" : "warn"}>{online ? "الاتصال رجع" : "مفيش اتصال"}</Badge>
          </div>
          <h1 style={{ marginTop: ".7rem", fontSize: "1.5rem" }}>
            {online ? "أنت متصل بالإنترنت" : "مقدرناش نوصل بالإنترنت"}
          </h1>
          <p className="muted small" style={{ marginTop: ".5rem", lineHeight: 1.9 }}>
            {online
              ? "جرّب تحديث الصفحة أو ارجع للصفحة اللي كنت فيها. لو السيرفر مش متاح، صفحة الحالة هتقولك."
              : "الصفحات اللي زرتها قبل كده ممكن تكون محفوظة على جهازك. أول ما الاتصال يرجع، حدّث الصفحة وكمّل من نفس المكان."}
          </p>
          {!online && (
            <div style={{ marginTop: ".8rem" }}>
              <Notice tone="warn">محتاج اتصال عشان نجيب الدروس والامتحانات ونتايجك من السيرفر.</Notice>
            </div>
          )}
          <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
            <Button onClick={retry}>{online ? "تحديث الصفحة" : "جرّب تاني"}</Button>
            <Link href="/" className="btn btn-ghost">الرئيسية</Link>
            <Link href="/status/" className="btn btn-ghost">حالة المنصة</Link>
          </div>
          {lastCheck && <div className="tiny muted" style={{ marginTop: ".8rem" }}>آخر فحص: {lastCheck.toLocaleTimeString("ar-EG")}</div>}
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
