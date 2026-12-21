"use client";

import React from "react";
import Link from "next/link";
import { API_BASE } from "@/lib/api";

export function PublicHeader({
  tenantName,
  tenantSlug,
  links,
  cta,
}: {
  tenantName?: string;
  tenantSlug?: string;
  links?: { href: string; label: string }[];
  cta?: { href: string; label: string };
}) {
  const defaultLinks = links || [
    { href: "/plans", label: "الباقات" },
    { href: `${API_BASE}/directory`, label: "دليل الأكاديميات" },
    { href: "/contests", label: "المسابقات" },
    { href: "/status", label: "الحالة" },
    { href: "/docs", label: "الدليل" },
  ];
  return (
    <header className="pub-header">
      <div className="pub-header-inner">
        <Link href="/" className="row" style={{ gap: ".55rem" }}>
          <span className="logo-mark">م</span>
          <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
            <strong>{tenantName || "منهاج"}</strong>
            <span className="tiny muted">{tenantSlug ? `${tenantSlug}.minhaj.app` : "أكاديمية المدرس"}</span>
          </span>
        </Link>
        <nav className="pub-nav">
          {defaultLinks.map((l) => (
            <Link key={l.href + l.label} href={l.href}>{l.label}</Link>
          ))}
          <Link href={cta?.href || "/auth/"} className="btn btn-primary btn-sm">{cta?.label || "دخول / حساب جديد"}</Link>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer style={{ borderTop: "1px solid var(--line)", padding: "1.2rem", textAlign: "center", color: "var(--muted)", fontSize: ".78rem" }}>
      منهاج — منصّة متعددة المستأجرين للمدرسين والسناتر · <Link href="/docs/">الدليل الكامل</Link> · <a href={`${API_BASE}/directory`}>دليل الأكاديميات</a>
    </footer>
  );
}
