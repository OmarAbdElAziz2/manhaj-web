"use client";

import React from "react";
import Link from "next/link";
import { EmptyState, Loading } from "./ui";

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
  if (!ready) return <Loading text="بجيب صلاحيات حسابك…" />;
  if (denied) {
    return (
      <EmptyState
        title="مش مسموح لك بالدخول للصفحة دي"
        action={<Link href="/" className="btn btn-primary btn-sm">رجوع للرئيسية</Link>}
      >
        {roleLabel ? `الصفحة دي مخصصة لـ ${roleLabel}.` : "حسابك الحالي مش له صلاحية على الصفحة دي."}
      </EmptyState>
    );
  }
  if (!authed) return <Loading text="بنتأكد من حسابك…" />;
  return <>{children}</>;
}
