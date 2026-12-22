"use client";

import React from "react";
import Link from "next/link";
import { EmptyState, Loading } from "./ui";
import { useT } from "@/lib/i18n/provider";

/**
 * Shared auth/role gate for client pages. `useRequireAuth` handles redirects;
 * this component renders an explicit Arabic state while that happens so a
 * page never renders blank.
 */
export function Guard({
  ready,
  authed,
  denied,
  roleLabel,
  children,
}: {
  ready: boolean;
  authed: boolean;
  denied: boolean;
  roleLabel?: string;
  children: React.ReactNode;
}) {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  if (!ready) return <Loading text={L("بجيب صلاحيات حسابك…", "Checking your account permissions…")} />;
  if (denied) {
    return (
      <EmptyState
        title={L("مش مسموح لك بالدخول للصفحة دي", "You're not allowed into this page")}
        action={<Link href="/" className="btn btn-primary btn-sm">{L("رجوع للرئيسية", "Back to the home page")}</Link>}
      >
        {roleLabel ? L(`الصفحة دي مخصصة لـ ${roleLabel}.`, `This page is for ${roleLabel} only.`) : L("حسابك الحالي مش له صلاحية على الصفحة دي.", "Your current account doesn't have access to this page.")}
      </EmptyState>
    );
  }
  if (!authed) return <Loading text={L("بنتأكد من حسابك…", "Checking your account…")} />;
  return <>{children}</>;
}
