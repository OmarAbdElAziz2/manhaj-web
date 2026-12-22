"use client";

import React from "react";
import Link from "next/link";
import { API_BASE } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";

export function PublicHeader({
  tenantName,
  tenantSlug,
  links,
  cta,
}: {
  tenantName?: string;
  tenantSlug?: string;
  links?: { href: string; label: string; labelEn?: string }[];
  cta?: { href: string; label: string; labelEn?: string };
}) {
  const { locale, setLocale, t } = useT();
  const defaultLinks = links || [
    { href: "/plans", label: t("nav.plans") },
    { href: `${API_BASE}/directory`, label: t("nav.directory") },
    { href: "/contests", label: t("nav.contests") },
    { href: "/status", label: t("nav.status") },
    { href: "/docs", label: t("nav.docs") },
  ];
  return (
    <header className="pub-header">
      <div className="pub-header-inner">
        <Link href="/" className="row" style={{ gap: ".55rem" }}>
          <span className="logo-mark">{locale === "ar" ? "م" : "M"}</span>
          <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
            <strong>{tenantName || (locale === "ar" ? "منهاج" : "Manhaj")}</strong>
            <span className="tiny muted">{tenantSlug ? `${tenantSlug}.minhaj.app` : t("pub.academy")}</span>
          </span>
        </Link>
        <nav className="pub-nav">
          {defaultLinks.map((l) => (
            <Link key={l.href + l.label} href={l.href}>{locale === "ar" ? l.label : (l.labelEn || l.label)}</Link>
          ))}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
            aria-label={locale === "ar" ? "Switch to English" : "التبديل للعربية"}
            title={locale === "ar" ? "Switch to English" : "التبديل للعربية"}
          >
            {locale === "ar" ? "English" : "Arabic"}
          </button>
          <Link href={cta?.href || "/auth/"} className="btn btn-primary btn-sm">{cta ? (locale === "ar" ? cta.label : (cta.labelEn || cta.label)) : t("pub.login")}</Link>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  const { t, locale } = useT();
  return (
    <footer style={{ borderTop: "1px solid var(--line)", padding: "1.2rem", textAlign: "center", color: "var(--muted)", fontSize: ".78rem" }}>
      {locale === "ar" ? "منهاج — منصّة متعددة المستأجرين للمدرسين والسناتر" : "Manhaj — a multi-tenant platform for teachers and centres"} · <Link href="/docs/">{t("nav.docs")}</Link> · <a href={`${API_BASE}/directory`}>{t("nav.directory")}</a>
    </footer>
  );
}
