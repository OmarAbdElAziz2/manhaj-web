"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Button, Card, Notice } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

export default function OfflinePage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
          { href: "/", label: L("الرئيسية", "Home") },
          { href: "/plans", label: L("الباقات", "Plans") },
          { href: "/status", label: L("الحالة", "Status") },
        ]}
        cta={{ href: "/auth/", label: L("دخول", "Sign in") }}
      />
      <main className="pub-main" style={{ display: "grid", placeItems: "center", minHeight: "65vh" }}>
        <Card style={{ maxWidth: 520, width: "100%", textAlign: "center" }}>
          <div className="logo-mark" style={{ margin: "0 auto" }}>{L("م", "M")}</div>
          <div style={{ marginTop: ".8rem" }}>
            <Badge tone={online ? "ok" : "warn"}>{online ? L("الاتصال رجع", "You're back online") : L("مفيش اتصال", "No connection")}</Badge>
          </div>
          <h1 style={{ marginTop: ".7rem", fontSize: "1.5rem" }}>
            {online ? L("أنت متصل بالإنترنت", "You're connected to the internet") : L("مقدرناش نوصل بالإنترنت", "We couldn't reach the internet")}
          </h1>
          <p className="muted small" style={{ marginTop: ".5rem", lineHeight: 1.9 }}>
            {online
              ? L("جرّب تحديث الصفحة أو ارجع للصفحة اللي كنت فيها. لو السيرفر مش متاح، صفحة الحالة هتقولك.", "Try refreshing the page or go back to the page you were on. If the server is unavailable, the status page will tell you.")
              : L("الصفحات اللي زرتها قبل كده ممكن تكون محفوظة على جهازك. أول ما الاتصال يرجع، حدّث الصفحة وكمّل من نفس المكان.", "Pages you visited before may be saved on your device. As soon as the connection returns, refresh and carry on where you were.")}
          </p>
          {!online && (
            <div style={{ marginTop: ".8rem" }}>
              <Notice tone="warn">{L("محتاج اتصال عشان نجيب الدروس والامتحانات ونتايجك من السيرفر.", "A connection is needed to fetch lessons, exams and your results from the server.")}</Notice>
            </div>
          )}
          <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
            <Button onClick={retry}>{online ? L("تحديث الصفحة", "Refresh the page") : L("جرّب تاني", "Try again")}</Button>
            <Link href="/" className="btn btn-ghost">{L("الرئيسية", "Home")}</Link>
            <Link href="/status/" className="btn btn-ghost">{L("حالة المنصة", "Platform status")}</Link>
          </div>
          {lastCheck && <div className="tiny muted" style={{ marginTop: ".8rem" }}>{L("آخر فحص:", "Last check:")} {lastCheck.toLocaleTimeString(locale === "ar" ? "ar-EG" : "en-GB")}</div>}
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
